import json
from datetime import date
from services.album_service import AlbumService
from services.game_service import GameService
from services.idol_guess_service import IdolGuessService
from services.inkit_mode import INKIT_GAMEMODE_ID, INKIT_MODE
from services.inkit_service import InkItService

# game_state keeps only screen state (hints, animations); guesses come from guessed_ids.
HINT_FLAG_KEYS = ("hints_revealed", "show_hints", "colorize_hints")
HINT_NAMES = ("hint1", "hint2")
MAX_ANIMATED_IDOLS = 1000

# The client still sends its full guess list with each save (the server drops it): the largest
# real body, every idol guessed in Classic, measured about 283 KB, so 1 MB leaves room to grow.
GAME_STATE_MAX_BYTES = 1024 * 1024

MODE_KEYS = {1: "classic", 2: "blurry", 3: "pixelated", **{gamemode_id: name for name, gamemode_id in INKIT_MODE.items()}}


def _hint_flags(value) -> dict | None:
    if not isinstance(value, dict):
        return None
    return {name: value[name] for name in HINT_NAMES if isinstance(value.get(name), bool)}


def _animated_idols(value) -> list | None:
    if not isinstance(value, list):
        return None
    ids = [item for item in value if isinstance(item, int) and not isinstance(item, bool)]
    return ids[:MAX_ANIMATED_IDOLS]


def _game_date(value) -> str | None:
    if value == "":
        return value
    if not isinstance(value, str) or len(value) != 10:
        return None
    try:
        return date.fromisoformat(value).isoformat()
    except ValueError:
        return None


def screen_state_only(state) -> dict:
    """The screen-state subset of a client game_state payload: known keys with the types the
    client writes (hint flags, idol ids, an ISO date); anything else, or a wrong type, is dropped."""
    if not isinstance(state, dict):
        return {}
    clean = {}
    for key in HINT_FLAG_KEYS:
        flags = _hint_flags(state.get(key))
        if flags is not None:
            clean[key] = flags
    animated = _animated_idols(state.get("animated_idols"))
    if animated is not None:
        clean["animated_idols"] = animated
    game_date = _game_date(state.get("game_date"))
    if game_date is not None:
        clean["game_date"] = game_date
    return clean


def _parse_state(raw) -> dict:
    if isinstance(raw, dict):
        return raw
    try:
        state = json.loads(raw) if raw else {}
    except (TypeError, ValueError):
        return {}
    return state if isinstance(state, dict) else {}


class RestoreService:
    """Rebuilds a user's game of the day per mode from daily_user_history (guess order from
    guessed_ids, feedback recomputed now); legacy rows without guessed_ids fall back to game_state."""

    def __init__(self, db, repository):
        self.db = db
        self.repository = repository

    def build(self, cursor, user_id: int, today: str) -> dict:
        result = {"server_date": today}
        for gamemode_id, key in MODE_KEYS.items():
            result[key] = self.build_mode(cursor, user_id, today, gamemode_id)
        return result

    def build_mode(self, cursor, user_id: int, today: str, gamemode_id: int) -> dict | None:
        if gamemode_id == INKIT_GAMEMODE_ID:
            return InkItService(self.db, self.repository).game_state(cursor, user_id, today)

        cursor.execute(
            """
                SELECT guessed_ids, won, game_state FROM daily_user_history
                WHERE user_id = %s AND date = %s AND gamemode_id = %s
            """,
            (user_id, today, gamemode_id),
        )
        row = cursor.fetchone()
        if not row:
            return None

        state = _parse_state(row.get("game_state"))
        guessed_ids = row.get("guessed_ids") or []
        if not guessed_ids:
            return state or None

        answer_id = GameService(self.db, self.repository).resolve_answer_id(cursor, gamemode_id, today)
        won = bool(row.get("won"))
        screen = screen_state_only(state)

        if gamemode_id == 3:
            details = AlbumService(self.db).guess_details(cursor, guessed_ids, answer_id)
            return {**screen, "pixelated_guesses_details": details,
                    "guessed_albums": [d["album_name"] for d in details],
                    "game_complete": won, "game_won": won, "game_date": today}

        guess_service = IdolGuessService(self.repository)
        build = guess_service.classic_result if gamemode_id == 1 else guess_service.blurry_result
        details = [detail for detail in (build(idol_id, answer_id) for idol_id in guessed_ids) if detail]
        names = [d["guessed_idol_data"]["artist_name"] for d in details]
        if gamemode_id == 1:
            # Already-shown rows must not replay their reveal animation after a restore.
            return {"animated_idols": list(guessed_ids), **screen, "today_guesses_details": details, "guessed_idols": names,
                    "game_complete": won, "game_won": won, "game_date": today}
        return {**screen, "blurry_guesses_details": details, "guessed_idols": names,
                "game_complete": won, "game_won": won, "game_date": today}
