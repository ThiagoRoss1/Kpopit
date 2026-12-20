import os
import re
import secrets

import boto3
from botocore.config import Config

from utils.env import load_local_env

load_local_env()

AVATAR_SETTINGS = ("R2_ENDPOINT_URL", "R2_AVATARS_ACCESS_KEY_ID", "R2_AVATARS_SECRET_ACCESS_KEY",
                   "R2_AVATARS_BUCKET_NAME", "R2_AVATARS_PREFIX")


class R2Client:
    @staticmethod
    def avatars_configured() -> bool:
        """True when every avatar-bucket setting is present (never locally without R2)."""
        return all(os.getenv(name) for name in AVATAR_SETTINGS)

    @staticmethod
    def avatar_keys(user_id: int, avatar_url: str | None) -> list[str]:
        """The only files that can be this user's upload: `<user_id>.webp`, the name uploads had until
        2026-12, and the stored one if new_avatar_key made it. Anything else, such as an idol photo or
        another user's `<id>.webp`, is never included."""
        prefix = os.getenv("R2_AVATARS_PREFIX")
        if not prefix:
            return []
        keys = [f"{prefix}/{user_id}.webp"]
        if avatar_url and re.fullmatch(re.escape(prefix) + r"/[0-9a-f]{32}\.webp", avatar_url):
            keys.append(avatar_url)
        return keys

    @staticmethod
    def new_avatar_key() -> str:
        """A random name: an id in it would let anyone open the photo of a private profile."""
        return f"{os.getenv('R2_AVATARS_PREFIX')}/{secrets.token_hex(16)}.webp"

    def __init__(self):
        # Without every setting boto3 would fall back to AWS's default endpoint: storage stays off.
        if not self.avatars_configured():
            raise RuntimeError("Avatar storage is not configured")
        self._setup_s3_client()

    def _setup_s3_client(self):
        self.s3 = boto3.client(
            service_name='s3',
            endpoint_url=os.getenv('R2_ENDPOINT_URL'),
            aws_access_key_id=os.getenv('R2_AVATARS_ACCESS_KEY_ID'),
            aws_secret_access_key=os.getenv('R2_AVATARS_SECRET_ACCESS_KEY'),
            region_name="auto",
            # An upload holds a database transaction: give up before the pool's 20 s idle limit.
            config=Config(connect_timeout=3, read_timeout=5, retries={"total_max_attempts": 2}),
        )

    def upload_file(self, key: str, file_bytes: bytes) -> None:
        """Write an avatar to the bucket, replacing the file that has that key."""
        try:
            self.s3.put_object(
                Bucket=os.getenv('R2_AVATARS_BUCKET_NAME'),
                Key=key,
                Body=file_bytes,
                ContentType='image/webp',
                CacheControl='no-cache',
            )

        except Exception:
            raise RuntimeError("Failed to upload file to R2.")

    def delete_files(self, keys: list[str]) -> None:
        """Delete objects from the avatars bucket (a missing key is not an error)."""
        if not keys:
            return
        result = self.s3.delete_objects(
            Bucket=os.getenv('R2_AVATARS_BUCKET_NAME'),
            Delete={"Objects": [{"Key": key} for key in keys], "Quiet": True},
        )
        # S3 answers 200 even when it refused a file: the refusals come in the body.
        if result.get("Errors"):
            raise RuntimeError(f"R2 refused to delete {len(result['Errors'])} file(s)")
