import logging

from repositories.user_repository import UserRepository
from utils.r2 import R2Client

logger = logging.getLogger(__name__)


class AvatarService:
    """Changes a profile's photo and keeps the avatars bucket in step with it. Every step locks the
    profile row first, so an upload and a switch to an idol photo can never cross."""

    def __init__(self, db):
        self.db = db
        self.user_repo = UserRepository(db)

    def save_upload(self, cursor, user_id: int, image: bytes) -> str:
        """Store an uploaded photo over the user's previous one. Never deletes a file."""
        self.user_repo.lock_avatar(cursor, user_id)
        key = R2Client.avatar_key(user_id)
        R2Client().upload_file(key, image)
        self.user_repo.update_avatar(cursor, user_id, key)
        self.db.commit()
        return key

    def use_idol_photo(self, cursor, user_id: int, image_path: str) -> None:
        """Show an idol's photo, then delete the caller's uploaded one: its address must stop working."""
        self.user_repo.lock_avatar(cursor, user_id)
        self.user_repo.update_avatar(cursor, user_id, image_path)
        # Saved first: a failed save must leave the photo the profile still shows.
        self.db.commit()
        self._delete_unused_upload(cursor, user_id)

    def _delete_unused_upload(self, cursor, user_id: int) -> None:
        """Best effort: the profile is already saved, so a failure is only logged."""
        if not R2Client.avatars_configured():
            return
        key = R2Client.avatar_key(user_id)
        try:
            # Locked and read again: an upload since the save has put a new photo in this same file.
            self.user_repo.lock_avatar(cursor, user_id)
            if not self.user_repo.is_avatar_in_use(cursor, key):
                R2Client().delete_files([key])
            # Nothing to save: this only releases the lock.
            self.db.rollback()
        except Exception as error:
            logger.error("Could not delete the old avatar of user %s (%s)", user_id, type(error).__name__)
