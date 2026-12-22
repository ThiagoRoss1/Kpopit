import os
import secrets
import uuid
from datetime import timedelta, timezone
import bcrypt
import jwt
from utils.env import load_local_env
from repositories.user_repository import UserRepository
from services.account_deletion_service import DELETION_GRACE, deletion_clock
from utils.dates import utc_now

load_local_env()

JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY")
JWT_ACCESS_EXPIRES_SECONDS  = int(os.getenv("JWT_ACCESS_TOKEN_EXPIRES",  "3600"))
JWT_REFRESH_EXPIRES_SECONDS = int(os.getenv("JWT_REFRESH_TOKEN_EXPIRES", "2592000"))
FLASK_ENV = os.getenv("FLASK_ENV", "production").lower()
IS_PRODUCTION = FLASK_ENV != "development"

_DUMMY_HASH = bcrypt.hashpw(b"dummy_timing_guard", bcrypt.gensalt(rounds=12))

class AuthService:
    def __init__(self, db):
        self.db = db
        self.user_repo = UserRepository(db)

    # Password helpers
    def hash_password(self, password: str) -> str:
        return bcrypt.hashpw(password.encode(), bcrypt.gensalt(rounds=12)).decode()

    def verify_password(self, plain: str, hashed: str) -> bool:
        # A non-string or lone-surrogate password must fail like a wrong one (same 401, same
        # bcrypt cost), or the 500/400 it used to raise told callers the account existed.
        try:
            plain_bytes = plain.encode()
        except (AttributeError, UnicodeEncodeError):
            self._dummy_password_check()
            return False
        return bcrypt.checkpw(plain_bytes, hashed.encode())

    def _dummy_password_check(self) -> None:
        bcrypt.checkpw(b"irrelevant", _DUMMY_HASH)

    # JWT helpers
    def generate_access_token(self, user: dict, session_id: int | None = None) -> str:
        """`sid` names the refresh session the token came from, so a password change can keep it."""
        now = utc_now()
        payload = {
            "sub": user["token"],
            "user_id": user["id"],
            "username": user.get("username"),
            "is_admin": bool(user.get("is_admin", False)),
            "is_authenticated": True,
            "type": "access",
            "iat": now,
            "exp": now + timedelta(seconds=JWT_ACCESS_EXPIRES_SECONDS),
        }
        if session_id is not None:
            payload["sid"] = session_id
        return jwt.encode(payload, JWT_SECRET_KEY, algorithm="HS256")

    def generate_refresh_token(self, user: dict) -> str:
        now = utc_now()
        payload = {
            "sub":  user["token"],
            "type": "refresh",
            # Without a random id, two logins of one user in the same second got the same
            # token: one refresh_tokens row, so logging out one device logged out both.
            "jti":  secrets.token_urlsafe(16),
            "iat":  now,
            "exp":  now + timedelta(seconds=JWT_REFRESH_EXPIRES_SECONDS),
        }
        return jwt.encode(payload, JWT_SECRET_KEY, algorithm="HS256")

    def _store_refresh_token(self, cursor, user_id: int, raw_refresh: str, remember_me: bool) -> int | None:
        token_hash = UserRepository.hash_token_for_storage(raw_refresh)
        expires_at = utc_now() + timedelta(seconds=JWT_REFRESH_EXPIRES_SECONDS)
        return self.user_repo.store_refresh_token(cursor, user_id, token_hash, expires_at, remember_me)

    def _build_token_pair(self, cursor, user: dict, remember_me: bool) -> dict:
        refresh = self.generate_refresh_token(user)
        session_id = self._store_refresh_token(cursor, user["id"], refresh, remember_me)
        access = self.generate_access_token(user, session_id)

        return {"access_token": access, "refresh_token": refresh}

    # Register
    def register(self, cursor, username: str, password: str, email: str | None) -> dict:
        # Hash first: every outcome pays the bcrypt cost, so a duplicate email isn't faster.
        password_hash = self.hash_password(password)

        if self.user_repo.check_username_exists(cursor, username):
            raise ValueError("username_taken")
        
        if email and self.user_repo.find_by_email(cursor, email):
            raise ValueError("email_taken")

        token = str(uuid.uuid4())
        user = self.user_repo.create_with_credentials(cursor, token, username, password_hash, email)

        # Create an initial profile record for the new user
        avatar = self.user_repo.get_random_avatar(cursor)
        self.user_repo.upsert_profile(cursor, user["id"], username, avatar)

        tokens = self._build_token_pair(cursor, user, remember_me=True)
        self.db.commit()

        return {
            **tokens,
            "user": {
                "user_id": user["id"],
                "username": user["username"],
                "email": user.get("email"),
                "is_admin": bool(user.get("is_admin", False)),
                "is_authenticated": True,
                "user_token": user["token"]
            }
        }

    # Login
    def login(self, cursor, identifier: str, password: str, remember_me: bool) -> dict:
        if "@" in identifier:
            user = self.user_repo.find_by_email(cursor, identifier)
        else:
            user = self.user_repo.find_by_username(cursor, identifier)

        if not user:
            self._dummy_password_check()
            raise ValueError("invalid_credentials")

        if not user.get("password_hash"):
            self._dummy_password_check()
            raise ValueError("invalid_credentials")

        if not self.verify_password(password, user["password_hash"]):
            raise ValueError("invalid_credentials")

        deletion_cancelled = False
        if user.get("deletion_requested_at"):
            # Past the grace period the account is only waiting for the daily purge.
            if deletion_clock() - user["deletion_requested_at"] >= DELETION_GRACE:
                raise ValueError("invalid_credentials")
            self.user_repo.cancel_deletion(cursor, user["id"])
            deletion_cancelled = True

        self.user_repo.update_last_login(cursor, user["id"])
        tokens = self._build_token_pair(cursor, user, remember_me)
        self.db.commit()

        return {
            **tokens,
            "remember_me": remember_me,
            "user": {
                "user_id": user["id"],
                "username": user["username"],
                "email": user.get("email"),
                "is_admin": bool(user.get("is_admin", False)),
                "is_authenticated": True,
                "user_token": user["token"],
                "deletion_cancelled": deletion_cancelled,
            }
        }

    # Claim (anonymous → authenticated)
    def claim_anonymous(self, cursor, anon_token: str, username: str, password: str, email: str | None) -> dict:
        user = self.user_repo.find_by_token(cursor, anon_token)
        if not user:
            raise ValueError("user_not_found")
        
        if user.get("is_authenticated"):
            raise ValueError("already_claimed")

        # Hash first: every outcome pays the bcrypt cost, so a duplicate email isn't faster.
        password_hash = self.hash_password(password)

        if self.user_repo.check_username_exists(cursor, username, exclude_user_id=user["id"]):
            raise ValueError("username_taken")
        
        if email:
            conflict = self.user_repo.find_by_email(cursor, email)

            if conflict and conflict["id"] != user["id"]:
                raise ValueError("email_taken")
        updated_user = self.user_repo.upgrade_to_authenticated(cursor, anon_token, username, password_hash, email)

        # Create an initial profile record for the new user
        avatar = self.user_repo.get_random_avatar(cursor)
        self.user_repo.upsert_profile(cursor, updated_user["id"], username, avatar)

        tokens = self._build_token_pair(cursor, updated_user, remember_me=True)
        self.db.commit()

        return {
            **tokens,
            "user": {
                "user_id": updated_user["id"],
                "username": updated_user["username"],
                "email": updated_user.get("email"),
                "is_admin": bool(updated_user.get("is_admin", False)),
                "is_authenticated": True,
            }
        }

    # Refresh
    def refresh_access_token(self, cursor, raw_refresh_token: str) -> dict:
        from utils.auth_helpers import decode_jwt

        payload = decode_jwt(raw_refresh_token, expected_type="refresh")
        if not payload:
            raise ValueError("invalid_refresh_token")

        token_hash = UserRepository.hash_token_for_storage(raw_refresh_token)
        db_record  = self.user_repo.find_refresh_token(cursor, token_hash)

        if not db_record:
            raise ValueError("invalid_refresh_token")
        
        if db_record["revoked"]:
            raise ValueError("token_revoked")

        now = utc_now()
        exp = db_record["expires_at"]

        if hasattr(exp, "tzinfo") and exp.tzinfo is None:
            exp = exp.replace(tzinfo=timezone.utc)

        if now > exp:
            raise ValueError("token_expired")

        user = self.user_repo.find_by_id(cursor, db_record["user_id"])
        if not user:
            raise ValueError("user_not_found")

        remember_me = bool(db_record.get("remember_me", False))
        
        remaining_seconds = (exp - now).total_seconds()
        should_rotate = remaining_seconds < (JWT_REFRESH_EXPIRES_SECONDS / 2)

        if IS_PRODUCTION and should_rotate:
            self.user_repo.revoke_refresh_token(cursor, token_hash)

            new_raw_refresh = self.generate_refresh_token(user)
            new_hash = UserRepository.hash_token_for_storage(new_raw_refresh)
            expires_at = utc_now() + timedelta(seconds=JWT_REFRESH_EXPIRES_SECONDS)

            new_session_id = self.user_repo.store_refresh_token(cursor, user["id"], new_hash, expires_at, remember_me)

            self.db.commit()

            return {
                "access_token": self.generate_access_token(user, new_session_id),
                "new_refresh_token": new_raw_refresh,
                "remember_me": remember_me,
            }

        self.db.commit()

        return {
            "access_token": self.generate_access_token(user, db_record["id"]),
            "remember_me": remember_me,
        }

    # Logout
    def logout(self, cursor, raw_refresh_token: str) -> None:
        token_hash = UserRepository.hash_token_for_storage(raw_refresh_token)
        self.user_repo.revoke_refresh_token(cursor, token_hash)
        self.db.commit()
