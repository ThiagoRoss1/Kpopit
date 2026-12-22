import ipaddress

from flask import request
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address

from utils.auth_helpers import detect_user


def client_ip() -> str:
    """The player's IP, from the X-Real-IP that Railway's edge sets over whatever the client sent. The last
    X-Forwarded-For address (get_remote_address) may be a proxy shared by many players, so it only
    counts when X-Real-IP isn't one valid IP, as in local runs."""
    try:
        return str(ipaddress.ip_address(request.headers.get("X-Real-IP", "").strip()))
    except ValueError:
        return get_remote_address()


# Shared Flask-Limiter instance. Initialized with init_app(app) in app.py.
#
# Storage is in-memory: counters reset on process restart and are NOT shared
# across gunicorn workers. For a production deployment with multiple workers
# or replicas, set storage_uri to a Redis URL so limits are enforced globally.
limiter = Limiter(
    key_func=client_ip,
    storage_uri="memory://",
    strategy="fixed-window",
)

# Guess routes (calendar included) and the game-state / restore routes. A player guesses a few
# times a minute and the client saves its screen state once per guess; restore runs about once
# per mode page per day, so these leave several tabs and fast calendar runs far below the cap.
GUESS_LIMIT = "30 per minute; 600 per hour"
GAME_STATE_LIMIT = "30 per minute; 600 per hour"

# Calendar reads (timeline + one challenge day). Measured: ten quick day clicks make about ten reads
# and a played day one per guess; this is about 10x a fast session, only to stop scripts.
CALENDAR_READ_LIMIT = "100 per minute; 1000 per hour"

# Every InkIt request that writes a drawing row (live guess, calendar guess, ink hint), one shared
# bucket. A game saves once per guess (drawing itself sends nothing) plus one hint: about 10-15
# writes. Per minute it matches GUESS_LIMIT (no guess lost); the hour cap stops scripts and the day
# cap is 24x the hour, so a player on many calendar days never hits it before the hour cap.
INKIT_DRAFT_LIMIT = "30 per minute; 200 per hour; 4800 per day"
INKIT_DRAFT_SCOPE = "inkit-draft"

# Wrong current-password answers (403) on the routes that check it, one bucket per signed-in
# account from any network; the routes keep their per-network limits on top.
CURRENT_PASSWORD_LIMIT = "5 per 15 minutes"
CURRENT_PASSWORD_SCOPE = "current-password"


def account_key() -> str:
    """The signed-in account; the client IP when the request has no valid access token."""
    auth = detect_user(request)
    if auth["source"] == "jwt" and auth.get("user_id") is not None:
        return f"user:{auth['user_id']}"
    return client_ip()


def current_password_limit():
    """Decorator for a route that verifies the current password; counts only its 403 answers."""
    return limiter.shared_limit(
        CURRENT_PASSWORD_LIMIT,
        scope=CURRENT_PASSWORD_SCOPE,
        key_func=account_key,
        deduct_when=lambda response: response.status_code == 403,
    )
