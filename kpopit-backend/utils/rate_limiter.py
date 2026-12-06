import ipaddress

from flask_limiter import Limiter
from flask_limiter.util import get_remote_address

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
