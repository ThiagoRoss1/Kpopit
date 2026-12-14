import ipaddress

from flask import request
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address

from utils.auth_helpers import detect_user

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
    key_func=get_remote_address,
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


def client_network_key() -> str:
    """IPv4 address as is; an IPv6 client counts as its /64, since one host usually holds the
    whole /64 and could otherwise rotate addresses to get a fresh bucket on every request."""
    address = get_remote_address()
    try:
        ip = ipaddress.ip_address(address)
    except ValueError:
        return address
    if ip.version == 6:
        if ip.ipv4_mapped:
            return str(ip.ipv4_mapped)
        return str(ipaddress.ip_network(f"{ip}/64", strict=False))
    return address


def account_key() -> str:
    """The signed-in account; the client address when the request has no valid access token."""
    auth = detect_user(request)
    if auth["source"] == "jwt" and auth.get("user_id") is not None:
        return f"user:{auth['user_id']}"
    return get_remote_address()


def current_password_limit():
    """Decorator for a route that verifies the current password; counts only its 403 answers."""
    return limiter.shared_limit(
        CURRENT_PASSWORD_LIMIT,
        scope=CURRENT_PASSWORD_SCOPE,
        key_func=account_key,
        deduct_when=lambda response: response.status_code == 403,
    )
