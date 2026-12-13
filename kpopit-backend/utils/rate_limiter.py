import ipaddress
import logging
import os

from flask import g, request
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address

from utils.auth_helpers import detect_user

logger = logging.getLogger(__name__)

# Temporary check of the key behind the hosting proxy: logs route, raw IP and key once per request.
# Never in production: only with FLASK_ENV=development or a Railway environment not named "production".
RATE_LIMIT_DEBUG_KEYS = (
    os.getenv("RATE_LIMIT_DEBUG_KEYS", "") == "1"
    and (
        os.getenv("FLASK_ENV", "production").lower() == "development"
        or os.getenv("RAILWAY_ENVIRONMENT_NAME", "production").lower() != "production"
    )
)


def client_network_key() -> str:
    """IPv4 address as is; an IPv6 client counts as its /64, since one host usually holds the
    whole /64 and could otherwise rotate addresses to get a fresh bucket on every request."""
    address = get_remote_address()
    key = address
    try:
        ip = ipaddress.ip_address(address)
    except ValueError:
        ip = None
    if ip is not None and ip.version == 6:
        key = str(ip.ipv4_mapped) if ip.ipv4_mapped else str(ipaddress.ip_network(f"{ip}/64", strict=False))

    if RATE_LIMIT_DEBUG_KEYS and not g.get("_rate_limit_key_logged"):
        g._rate_limit_key_logged = True
        logger.info("rate-limit key: route=%s raw_ip=%s key=%s", request.path, address, key)
    return key


# Shared Flask-Limiter instance. Initialized with init_app(app) in app.py.
#
# Storage is in-memory: counters reset on process restart and are NOT shared
# across gunicorn workers. For a production deployment with multiple workers
# or replicas, set storage_uri to a Redis URL so limits are enforced globally.
#
# Requires ProxyFix on app.wsgi_app so get_remote_address returns the real
# client IP (X-Forwarded-For) rather than the platform proxy's address —
# otherwise every request behind the proxy shares one bucket.
limiter = Limiter(
    key_func=client_network_key,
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
# writes. Per minute it matches GUESS_LIMIT (no guess lost); the hour and day caps stop scripts.
INKIT_DRAFT_LIMIT = "30 per minute; 200 per hour; 500 per day"
INKIT_DRAFT_SCOPE = "inkit-draft"

# Wrong current-password answers (403) on the routes that check it, one bucket per signed-in
# account from any network; the routes keep their per-network limits on top.
CURRENT_PASSWORD_LIMIT = "5 per 15 minutes"
CURRENT_PASSWORD_SCOPE = "current-password"


def account_key() -> str:
    """The signed-in account; the network key when the request has no valid access token."""
    auth = detect_user(request)
    if auth["source"] == "jwt" and auth.get("user_id") is not None:
        return f"user:{auth['user_id']}"
    return client_network_key()


def current_password_limit():
    """Decorator for a route that verifies the current password; counts only its 403 answers."""
    return limiter.shared_limit(
        CURRENT_PASSWORD_LIMIT,
        scope=CURRENT_PASSWORD_SCOPE,
        key_func=account_key,
        deduct_when=lambda response: response.status_code == 403,
    )
