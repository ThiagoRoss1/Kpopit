import os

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
    def avatar_key(user_id: int) -> str:
        """The one file an uploaded photo can be in. Built from the id alone, never from a stored
        address, so a delete can't reach an idol photo or another user's file."""
        return f"{os.getenv('R2_AVATARS_PREFIX')}/{user_id}.webp"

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
