import os
from operator import itemgetter
from utils.env import load_local_env
from utils.dates import utc_now

load_local_env()

# Off by default: without the flag the /api/idol-xp routes aren't registered.
IDOL_XP_ENABLED = os.getenv("IDOL_XP_ENABLED", "false").lower() == "true"

# The formula lives here so it can change freely: XP is computed from history, never stored.
LIVE_GAME_XP = 10
ONE_SHOT_BONUS = 3
FAST_WIN_BONUS = 1
FAST_WIN_MAX_ATTEMPTS = 3
CALENDAR_GAME_XP = 5
MAX_LEVEL = 10
MAX_LEVEL_SHARE = 0.4  # an idol at max level still receives this part of new XP (no cap yet)
POTION_CAP = 150


def level_threshold(level: int) -> int:
    """Total XP needed to reach `level`."""
    return 3 * level * level


def level_for(xp: float) -> int:
    return max((n for n in range(MAX_LEVEL + 1) if xp >= level_threshold(n)), default=0)


def game_xp(row: dict) -> int:
    """XP of one completed game. Unfinished games give nothing; streaks don't matter. A one-shot win is
    also a win in <= 3 attempts, so it gets both bonuses."""
    if not row["won"]:
        return 0
    if row["is_calendar"]:
        return CALENDAR_GAME_XP
    attempts = row["guesses_count"] or 0
    xp = LIVE_GAME_XP
    if row["one_shot_win"]:
        xp += ONE_SHOT_BONUS
    if 0 < attempts <= FAST_WIN_MAX_ATTEMPTS:
        xp += FAST_WIN_BONUS
    return xp


def add_xp(current: float, gained: float) -> float:
    """Full XP up to max level, MAX_LEVEL_SHARE of whatever lands past it."""
    room = max(level_threshold(MAX_LEVEL) - current, 0)
    full = min(gained, room)
    return current + full + (gained - full) * MAX_LEVEL_SHARE


class _SelectionCursor:
    """The idol selected at a given time, for times asked in increasing order. Selections are sorted
    and back to back (each one closes when the next opens), so one forward walk serves every game
    instead of a scan of the whole history per game. A selection covers [selected_from, selected_to)."""

    def __init__(self, selections: list[dict]):
        self.selections = selections
        self.index = 0

    def idol_at(self, when) -> int | None:
        if not self.selections:
            return None
        while self.index + 1 < len(self.selections) and self.selections[self.index + 1]["selected_from"] <= when:
            self.index += 1
        selection = self.selections[self.index]
        if selection["selected_from"] <= when and (selection["selected_to"] is None or when < selection["selected_to"]):
            return selection["idol_id"]
        return None


class XpError(Exception):
    """A request the route answers with this message and status."""

    def __init__(self, message: str, status: int = 400):
        super().__init__(message)
        self.status = status


class XpService:
    """Idol XP and the potion, computed from completed games (live + calendar), the selection history
    and pours: a game's XP goes to the idol selected when it was completed, or to the potion (capped)
    when none was; a pour moves potion XP into an idol. Backfilled games never give idol XP, only
    potion. Classic/Blurry/Pixelated all count the same."""

    def __init__(self, db):
        self.db = db

    def current_selection(self, cursor, user_id: int) -> dict | None:
        cursor.execute(
            """
                SELECT s.idol_id, s.selected_from, i.artist_name, i.image_path
                FROM idol_selections s JOIN idols i ON i.id = s.idol_id
                WHERE s.user_id = %s AND s.selected_to IS NULL
            """, (user_id,),
        )
        row = cursor.fetchone()
        return {**row, "selected_from": row["selected_from"].isoformat()} if row else None

    def _require_published_idol(self, cursor, idol_id) -> None:
        if not isinstance(idol_id, int) or isinstance(idol_id, bool):
            raise XpError("Unknown idol")
        cursor.execute("SELECT 1 FROM idols WHERE id = %s AND is_published = TRUE", (idol_id,))
        if not cursor.fetchone():
            raise XpError("Unknown idol")

    def _credited_since(self, cursor, user_id: int, since) -> bool:
        """True when a won game or a pour landed at or after `since`. Wins without won_at never go to
        an idol (they fill the potion), so they can't depend on a selection."""
        cursor.execute(
            """
                SELECT EXISTS (SELECT 1 FROM daily_user_history
                               WHERE user_id = %s AND won = TRUE AND won_at >= %s)
                    OR EXISTS (SELECT 1 FROM potion_pours WHERE user_id = %s AND poured_at >= %s) AS credited
            """, (user_id, since, user_id, since),
        )
        return cursor.fetchone()["credited"]

    def select(self, cursor, user_id: int, idol_id) -> dict | None:
        """Make `idol_id` the current idol: the current selection closes, a new one opens. XP already
        earned stays with the idol that earned it. When nothing was credited since the current
        selection opened, it is renamed instead, so rows grow with games and pours, not with clicks
        (the same XP: no game falls inside it). The caller commits."""
        self._require_published_idol(cursor, idol_id)
        # Locks the user's row so two selections at once can't both open a current one.
        cursor.execute("SELECT id FROM users WHERE id = %s FOR UPDATE", (user_id,))
        current = self.current_selection(cursor, user_id)
        if current and current["idol_id"] == idol_id:
            return current
        if current:
            cursor.execute(
                "SELECT selected_from FROM idol_selections WHERE user_id = %s AND selected_to IS NULL",
                (user_id,),
            )
            opened = cursor.fetchone()["selected_from"]
            if not self._credited_since(cursor, user_id, opened):
                cursor.execute(
                    "UPDATE idol_selections SET idol_id = %s WHERE user_id = %s AND selected_to IS NULL",
                    (idol_id, user_id),
                )
                return self.current_selection(cursor, user_id)
        now = utc_now()
        cursor.execute("UPDATE idol_selections SET selected_to = %s WHERE user_id = %s AND selected_to IS NULL",
                       (now, user_id))
        cursor.execute("INSERT INTO idol_selections (user_id, idol_id, selected_from) VALUES (%s, %s, %s)",
                       (user_id, idol_id, now))
        return self.current_selection(cursor, user_id)

    def _completed_games(self, cursor, user_id: int) -> list[dict]:
        cursor.execute(
            """
                SELECT won, is_calendar, one_shot_win, guesses_count, guesses_origin, won_at
                FROM daily_user_history
                WHERE user_id = %s AND won = TRUE
                ORDER BY won_at NULLS FIRST, id
            """, (user_id,),
        )
        return cursor.fetchall()

    def _selections(self, cursor, user_id: int) -> list[dict]:
        cursor.execute(
            "SELECT idol_id, selected_from, selected_to FROM idol_selections WHERE user_id = %s ORDER BY selected_from",
            (user_id,),
        )
        return cursor.fetchall()

    def _pours(self, cursor, user_id: int) -> list[dict]:
        cursor.execute(
            "SELECT idol_id, amount, poured_at FROM potion_pours WHERE user_id = %s ORDER BY poured_at, id",
            (user_id,),
        )
        return cursor.fetchall()

    def compute(self, cursor, user_id: int) -> tuple[dict[int, float], float]:
        """({idol_id: xp}, potion) for the user, replaying games and pours in time order. Games without
        won_at come first; a pour empties part of the potion, so later games can fill it again."""
        selections = _SelectionCursor(self._selections(cursor, user_id))
        events = [((game["won_at"] is not None, game["won_at"]), 0, game) for game in self._completed_games(cursor, user_id)]
        events += [((True, pour["poured_at"]), 1, pour) for pour in self._pours(cursor, user_id)]
        events.sort(key=itemgetter(0, 1))
        idol_xp: dict[int, float] = {}
        potion = 0.0
        for _, is_pour, event in events:
            if is_pour:
                potion = max(potion - event["amount"], 0.0)
                idol_xp[event["idol_id"]] = add_xp(idol_xp.get(event["idol_id"], 0.0), event["amount"])
                continue
            xp = game_xp(event)
            idol = None
            if event["won_at"] is not None and event["guesses_origin"] != "backfill":
                idol = selections.idol_at(event["won_at"])
            if idol is None:
                potion = min(potion + xp, POTION_CAP)
            else:
                idol_xp[idol] = add_xp(idol_xp.get(idol, 0.0), xp)
        return idol_xp, potion

    def pour(self, cursor, user_id: int, idol_id) -> dict:
        """Pour the potion into `idol_id`, up to what the idol needs to reach max level. The user's row
        lock serializes pours, so a double click spends the potion once. The caller commits."""
        self._require_published_idol(cursor, idol_id)
        cursor.execute("SELECT id FROM users WHERE id = %s FOR UPDATE", (user_id,))
        idol_xp, potion = self.compute(cursor, user_id)
        room = max(0, level_threshold(MAX_LEVEL) - idol_xp.get(idol_id, 0.0))
        amount = int(min(potion, room))
        if amount <= 0:
            raise XpError("Idol is already at max level" if potion >= 1 else "Potion is empty", 409)
        cursor.execute("INSERT INTO potion_pours (user_id, idol_id, amount, poured_at) VALUES (%s, %s, %s, %s)",
                       (user_id, idol_id, amount, utc_now()))
        return {**self.state(cursor, user_id), "poured": {"idol_id": idol_id, "amount": amount}}

    def potion(self, cursor, user_id: int) -> int:
        return int(self.compute(cursor, user_id)[1])

    def state(self, cursor, user_id: int) -> dict:
        idol_xp, potion = self.compute(cursor, user_id)
        names = {}
        if idol_xp:
            cursor.execute("SELECT id, artist_name, image_path FROM idols WHERE id = ANY(%s)", (list(idol_xp),))
            names = {row["id"]: row for row in cursor.fetchall()}
        idols = []
        for idol_id, xp in sorted(idol_xp.items(), key=itemgetter(1), reverse=True):
            level = level_for(xp)
            idols.append({
                "idol_id": idol_id,
                "artist_name": names.get(idol_id, {}).get("artist_name"),
                "image_path": names.get(idol_id, {}).get("image_path"),
                "xp": round(xp, 1),
                "level": level,
                "next_level_xp": level_threshold(level + 1) if level < MAX_LEVEL else None,
            })
        return {
            "current": self.current_selection(cursor, user_id),
            "idols": idols,
            "potion": {"xp": int(potion), "cap": POTION_CAP},
        }
