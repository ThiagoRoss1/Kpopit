"""Issue reset tokens transactionally; delivery happens after the checkout is released."""

from datetime import timedelta
import hashlib
import secrets

from repositories.user_repository import UserRepository
from utils.dates import utc_now


# Per account, on top of the per-network route limit: one email per cooldown and a daily cap,
# so nobody can flood an inbox or drain the sending quota by rotating addresses.
RESET_COOLDOWN = timedelta(minutes=2)
RESET_DAILY_CAP = 5
# The daily cap counts rows created in this window; the daily cleanup keeps every row this young.
RESET_CAP_WINDOW = "1 day"


class PasswordResetService:
    def __init__(self, connect):
        self.connect = connect

    def issue_token(self, cursor, email: str) -> dict | None:
        try:
            user = UserRepository(self.connect).find_by_email(cursor, email)
            if not user:
                self.connect.rollback()
                return None
            # The row lock serializes concurrent requests for one account, so the count below holds.
            cursor.execute("SELECT id FROM users WHERE id = %s FOR UPDATE", (user["id"],))
            cursor.execute(
                "SELECT MAX(created_at) AS last_sent, "
                f"COUNT(*) FILTER (WHERE created_at > NOW() - INTERVAL '{RESET_CAP_WINDOW}') AS sent_today "
                "FROM email_tokens WHERE user_id = %s AND token_type = 'password_reset'",
                (user["id"],),
            )
            sent = cursor.fetchone()
            if sent["sent_today"] >= RESET_DAILY_CAP or (
                sent["last_sent"] and sent["last_sent"] > utc_now() - RESET_COOLDOWN
            ):
                # Skipped: no email and no new token, so the link already sent stays valid.
                self.connect.rollback()
                return None
            raw_token = secrets.token_urlsafe(32)
            token_hash = hashlib.sha256(raw_token.encode()).hexdigest()
            # Expired rather than deleted: the rows are what the cooldown and the daily cap count.
            cursor.execute(
                "UPDATE email_tokens SET expires_at = NOW() WHERE user_id = %s "
                "AND token_type = 'password_reset' AND used_at IS NULL AND expires_at > NOW()",
                (user["id"],),
            )
            cursor.execute(
                "INSERT INTO email_tokens (user_id, token_hash, token_type, expires_at) "
                "VALUES (%s, %s, 'password_reset', %s)",
                (user["id"], token_hash, utc_now() + timedelta(hours=1)),
            )
            self.connect.commit()
            return {"email": user["email"], "username": user["username"], "token": raw_token}
        except Exception:
            self.connect.rollback()
            raise
