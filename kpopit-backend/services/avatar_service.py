import logging

from repositories.user_repository import UserRepository
from utils.r2 import R2Client

logger = logging.getLogger(__name__)


class AvatarService:
    """Changes a profile's photo and keeps the avatars bucket in step with it. Both changes lock the
    profile row first, so an upload and a switch to an idol photo can never cross."""

    def __init__(self, db):
        self.db = db
        self.user_repo = UserRepository(db)

    def save_upload(self, cursor, user_id: int, image: bytes) -> str:
        """Store an uploaded photo. It overwrites the photo the profile already shows, if that was an
        upload too, and never deletes a file."""
        current = self.user_repo.lock_avatar(cursor, user_id)
        key = current if current in R2Client.avatar_keys(user_id, current) else R2Client.new_avatar_key()
        R2Client().upload_file(key, image)
        self.user_repo.update_avatar(cursor, user_id, key)
        self.db.commit()
        return key

    def use_idol_photo(self, cursor, user_id: int, image_path: str) -> None:
        """Show an idol's photo, then delete the caller's uploaded one: an address somebody kept
        must stop working."""
        replaced = self.user_repo.lock_avatar(cursor, user_id)
        self.user_repo.update_avatar(cursor, user_id, image_path)
        keys = [key for key in R2Client.avatar_keys(user_id, replaced)
                if not self.user_repo.is_avatar_in_use(cursor, key)]
        # Saved first: a failed save must leave the photo the profile still shows.
        self.db.commit()
        self._delete_files(user_id, keys)

    @staticmethod
    def _delete_files(user_id: int, keys: list[str]) -> None:
        """Best effort: the profile is already saved, so a bucket failure is only logged."""
        if not keys or not R2Client.avatars_configured():
            return
        try:
            R2Client().delete_files(keys)
        except Exception as error:
            logger.error("Could not delete the old avatar of user %s (%s)", user_id, type(error).__name__)
