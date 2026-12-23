import logging
from flask import Blueprint, g, jsonify, request
from services.calendar_service import MODES, CalendarError, CalendarService
from services.get_db import get_db, get_idol_repo
from services.inkit_service import MAX_GUESS_BODY_BYTES
from utils.analytics import get_analytics_data, get_country_name
from utils.auth_decorators import optional_auth
from utils.rate_limiter import CALENDAR_READ_LIMIT, GUESS_LIMIT, INKIT_DRAFT_LIMIT, INKIT_DRAFT_SCOPE, limiter

calendar_bp = Blueprint("calendar", __name__)

logger = logging.getLogger(__name__)


def _caller_id(cursor):
    """(user_id, None) for a logged-in or anonymous caller, else (None, error response)."""
    auth = g.auth
    if auth["source"] == "jwt":
        return auth["user_id"], None
    if auth["source"] != "anonymous":
        return None, (jsonify({"error": "Missing user token"}), 400)
    cursor.execute("SELECT id FROM users WHERE token = %s", (auth["token"],))
    row = cursor.fetchone()
    if not row:
        return None, (jsonify({"error": "Invalid user token"}), 400)
    return row["id"], None


@calendar_bp.route("/calendar/timeline", methods=["GET"])
@limiter.limit(CALENDAR_READ_LIMIT)
@optional_auth
def calendar_timeline():
    """Every challenge day per mode with the caller's status (for the calendar page)."""
    connect = get_db()
    cursor = connect.cursor()
    try:
        user_id, error = _caller_id(cursor)
        if error:
            return error
        return jsonify(CalendarService(connect, get_idol_repo()).timeline(cursor, user_id)), 200
    finally:
        cursor.close()


@calendar_bp.route("/calendar/<mode>/<day>", methods=["GET"])
@limiter.limit(CALENDAR_READ_LIMIT)
@optional_auth
def calendar_day(mode, day):
    """A past (or today's) challenge: puzzle, the caller's game, and the answer once finished."""
    if mode not in MODES:
        return jsonify({"error": "Not found"}), 404
    connect = get_db()
    cursor = connect.cursor()
    try:
        user_id, error = _caller_id(cursor)
        if error:
            return error
        result = CalendarService(connect, get_idol_repo()).day(cursor, user_id, mode, day)
        connect.commit()
        return jsonify(result), 200
    except CalendarError as err:
        return jsonify({"error": str(err)}), err.status
    finally:
        cursor.close()


@calendar_bp.route("/calendar/<mode>/<day>/guess", methods=["POST"])
@limiter.limit(GUESS_LIMIT)
# Only an InkIt guess carries a drawing; it shares the live InkIt draft bucket.
@limiter.shared_limit(INKIT_DRAFT_LIMIT, scope=INKIT_DRAFT_SCOPE, exempt_when=lambda: (request.view_args or {}).get("mode") != "inkit")
@optional_auth
def calendar_guess(mode, day):
    """A guess on a challenge day; same response as the mode's live guess route."""
    if mode not in MODES:
        return jsonify({"error": "Not found"}), 404
    # The largest body is an InkIt guess: its largest drawing (base64) plus small fields.
    if (request.content_length or 0) > MAX_GUESS_BODY_BYTES:
        return jsonify({"error": "Invalid request"}), 400
    data = request.get_json() or {}
    guessed_id = data.get("guessed_album_id" if mode == "pixelated" else "guessed_idol_id")
    analytics_data = get_analytics_data() or {}
    country_name, flag = get_country_name(analytics_data.get("country"))
    analytics_data["country"] = f"{country_name} {flag}"

    connect = get_db()
    cursor = connect.cursor()
    try:
        user_id, error = _caller_id(cursor)
        if error:
            return error
        result = CalendarService(connect, get_idol_repo()).guess(
            cursor, user_id, mode, day, guessed_id, analytics_data, draft=data.get("draft"),
        )
        return jsonify(result), 200
    except CalendarError as err:
        connect.rollback()
        return jsonify({"error": str(err)}), err.status
    except Exception:
        connect.rollback()
        logger.exception("Error processing a calendar guess")
        return jsonify({"error": "Could not process the guess"}), 500
    finally:
        cursor.close()
