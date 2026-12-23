import os
from datetime import date
from utils.env import load_local_env
from services.album_service import AlbumService
from services.game_service import GameService
from services.idol_guess_service import IdolGuessService
from services.inkit_mode import INKIT_GAMEMODE_ID, INKIT_MODE
from services.inkit_service import InkItError, InkItService, answer_check
from services.restore_service import RestoreService
from services.xp_service import game_xp
from utils.dates import get_current_timestamp, get_today_date

load_local_env()

# Off by default: without the flag the /api/calendar routes aren't registered and "yesterday's
# answer" stays visible to everyone (there is no calendar to play it in).
CALENDAR_ENABLED = os.getenv("CALENDAR_ENABLED", "false").lower() == "true"

MODES = {"classic": 1, "blurry": 2, "pixelated": 3, **INKIT_MODE}

# Timeline statuses. No mode has a lost state: a game is unfinished until it is won.
NOT_PLAYED, IN_PROGRESS, WON_LIVE, WON_CALENDAR = "not_played", "in_progress", "won_live", "won_calendar"


class CalendarError(Exception):
    """A request the route answers with this message and status."""

    def __init__(self, message: str, status: int = 400):
        super().__init__(message)
        self.status = status


def day_status(row: dict | None) -> str:
    if not row:
        return NOT_PLAYED
    if row["won"]:
        return WON_CALENDAR if row["is_calendar"] else WON_LIVE
    # guesses_count covers games from before guessed_ids existed.
    return IN_PROGRESS if row.get("guessed_ids") or row.get("guesses_count") else NOT_PLAYED


class CalendarService:
    """Past challenge days: any day from a mode's first pick up to today. Answers come from that
    day's daily_picks, guesses are recorded like live games and a past day finished here is a
    calendar game: win stats and the Album 1 card, never the streak or ranking."""

    def __init__(self, db, repository):
        self.db = db
        self.repository = repository

    def first_day(self, cursor, gamemode_id: int) -> date | None:
        cursor.execute("SELECT MIN(pick_date) AS first_day FROM daily_picks WHERE gamemode_id = %s", (gamemode_id,))
        row = cursor.fetchone()
        return row["first_day"] if row else None

    def day_number(self, cursor, gamemode_id: int, day: date) -> int | None:
        """Day N of a mode: the mode's first challenge day is Day 1."""
        first = self.first_day(cursor, gamemode_id)
        return (day - first).days + 1 if first and day >= first else None

    def challenge_day(self, cursor, gamemode_id: int, raw: str) -> str:
        """The validated YYYY-MM-DD day; raises CalendarError for a malformed, future or too early day."""
        try:
            day = date.fromisoformat(raw)
        except (TypeError, ValueError):
            raise CalendarError("Invalid challenge date") from None
        first = self.first_day(cursor, gamemode_id)
        if first is None or day < first or day > get_today_date():
            raise CalendarError("Invalid challenge date")
        return day.isoformat()

    def _row(self, cursor, user_id: int, gamemode_id: int, day: str) -> dict | None:
        cursor.execute(
            """
                SELECT guessed_ids, guesses_count, won, is_calendar, one_shot_win FROM daily_user_history
                WHERE user_id = %s AND date = %s AND gamemode_id = %s
            """, (user_id, day, gamemode_id),
        )
        return cursor.fetchone()

    def timeline(self, cursor, user_id: int) -> dict:
        """Per mode, every challenge day up to today, oldest first, with its status. Only days that have
        a pick: a day nobody opened (no draw) has no challenge to play."""
        today = get_today_date()
        result = {}
        for name, gamemode_id in MODES.items():
            cursor.execute(
                """
                    SELECT dp.pick_date, h.guessed_ids, h.guesses_count, h.won, h.is_calendar, h.one_shot_win,
                        COALESCE(al.cover_path, i.image_path) AS answer_image,
                        COALESCE(al.name, i.artist_name) AS answer_name
                    FROM daily_picks dp
                    LEFT JOIN daily_user_history h
                        ON h.date = dp.pick_date AND h.gamemode_id = dp.gamemode_id AND h.user_id = %s
                    LEFT JOIN idols i ON i.id = dp.idol_id
                    LEFT JOIN albums al ON al.id = dp.album_id
                    WHERE dp.gamemode_id = %s AND dp.pick_date <= %s
                    ORDER BY dp.pick_date
                """, (user_id, gamemode_id, today),
            )
            result[name] = []
            for row in cursor.fetchall():
                status = day_status(row if row["won"] is not None else None)
                # The answer (picture, name) and the game's XP only for days the caller finished.
                finished = status in (WON_LIVE, WON_CALENDAR)
                result[name].append({
                    "date": row["pick_date"].isoformat(),
                    "status": status,
                    "image_path": row["answer_image"] if finished else None,
                    "answer_name": row["answer_name"] if finished else None,
                    "guesses": len(row["guessed_ids"] or []) or row["guesses_count"] or 0,
                    "xp": game_xp(row) if finished else None,
                })
        return result

    def day(self, cursor, user_id: int, mode: str, raw_day: str) -> dict:
        """Return play data and the caller's game. Named results require a finished day."""
        gamemode_id = MODES[mode]
        day = self.challenge_day(cursor, gamemode_id, raw_day)
        answer_id = GameService(self.db, self.repository).resolve_answer_id(cursor, gamemode_id, day)
        if answer_id is None:
            raise CalendarError("Invalid challenge date")
        row = self._row(cursor, user_id, gamemode_id, day)
        status = day_status(row)
        finished = row if status in (WON_LIVE, WON_CALENDAR) else None
        puzzle, answer = self._puzzle(cursor, gamemode_id, answer_id, row)
        is_today = day == get_today_date().isoformat()
        if not is_today and not finished:
            # Classic compares attributes from the catalogue. The other modes only need equality.
            if mode == "classic":
                puzzle["answer_id"] = answer_id
            elif mode in ("blurry", "pixelated"):
                puzzle["answer_check"] = answer_check(answer_id)

        return {
            "challenge_date": day,
            "is_today": is_today,
            "day_number": self.day_number(cursor, gamemode_id, date.fromisoformat(day)),
            "mode": mode,
            "status": status,
            "puzzle": puzzle,
            "game": RestoreService(self.db, self.repository).build_mode(cursor, user_id, day, gamemode_id),
            # Same rule as live games: the answer, the guesses (named) and the XP only after the
            # player finished the day.
            "answer": answer if finished else None,
            "guesses": self._named_guesses(cursor, gamemode_id, finished["guessed_ids"] or [], answer_id) if finished else None,
            "xp": game_xp(finished) if finished else None,
        }

    def _named_guesses(self, cursor, gamemode_id: int, guessed_ids: list[int], answer_id: int) -> list[dict]:
        """The guesses in order, each with its name and image (idols, or album covers in Pixelated)."""
        if not guessed_ids:
            return []
        if gamemode_id == 3:
            cursor.execute("SELECT id, name, cover_path AS image_path FROM albums WHERE id = ANY(%s)", (guessed_ids,))
        else:
            cursor.execute("SELECT id, artist_name AS name, image_path FROM idols WHERE id = ANY(%s)", (guessed_ids,))
        by_id = {r["id"]: r for r in cursor.fetchall()}
        return [
            {"id": gid, "name": by_id[gid]["name"], "image_path": by_id[gid]["image_path"], "correct": gid == answer_id}
            for gid in guessed_ids if gid in by_id
        ]

    def _puzzle(self, cursor, gamemode_id: int, answer_id: int, row: dict | None = None) -> tuple[dict, dict]:
        """(what the player needs to play, what would reveal the answer). `row` is the caller's game
        of that day, which decides the InkIt files its round unlocks."""
        if gamemode_id == 3:
            album = AlbumService(self.db).get_album_by_id(cursor, answer_id) or {}
            cursor.execute("SELECT name FROM albums WHERE id = %s", (answer_id,))
            name = cursor.fetchone()
            puzzle = {key: album.get(key) for key in ("cover_path", "palette", "type", "release_year", "group_name")}
            return puzzle, {"album_id": answer_id, "album_name": name["name"] if name else None}

        idol = dict(self.repository.fetch_full_idol_data(answer_id) or {})
        answer = {key: idol.get(key) for key in ("idol_id", "artist_name", "image_path", "image_version")}
        if gamemode_id == INKIT_GAMEMODE_ID:
            # Only the files the caller's round unlocks; the group hint comes with the game likewise.
            inkit = InkItService(self.db, self.repository)
            files = inkit.unlocked_files(cursor, answer_id, *inkit.round_of(row))
            # A past pick no longer in the mode (no active InkIt row) has nothing to draw on.
            if files is None:
                raise CalendarError("This day can't be played", 404)
            return {"files": files, "answer_check": answer_check(answer_id)}, answer
        if gamemode_id == 2:
            blurry = self.repository.fetch_blurry_idol_data(answer_id) or {}
            career = self.repository.fetch_full_idol_career(answer_id)
            groups = [entry["group_name"] for entry in career if entry.get("is_active")]
            if not groups and idol.get("is_former_group"):
                groups = [idol.get("group_name")]
            puzzle = {key: blurry.get(key) for key in ("blur_image_path", "blur_image_version")}
            puzzle["groups"] = groups
            return puzzle, answer

        career = self.repository.fetch_full_idol_career(answer_id)
        groups = [c["group_name"] for c in career if c.get("is_active")]
        if not groups and idol.get("is_former_group"):
            groups = [idol.get("group_name")]
        puzzle = {
            "categories": ["Artist Name", "Gender", "Group", "Companies", "Nationality",
                           "Debut Year", "Birth Date", "Height", "Position"],
            "member_count": idol.get("member_count"),
            "groups": groups,
            "is_former_group": idol.get("is_former_group", False),
        }
        return puzzle, answer

    def guess(self, cursor, user_id: int, mode: str, raw_day: str, guessed_id, analytics_data: dict,
              draft=None) -> dict:
        """Record a guess on a challenge day. A finished day is view-only; finishing a past day here
        (even one started live) makes it a calendar game. `draft` is the InkIt drawing of the guess."""
        gamemode_id = MODES[mode]
        day = self.challenge_day(cursor, gamemode_id, raw_day)
        if not isinstance(guessed_id, int) or isinstance(guessed_id, bool) or guessed_id <= 0:
            raise CalendarError("Missing guess")
        if day_status(self._row(cursor, user_id, gamemode_id, day)) in (WON_LIVE, WON_CALENDAR):
            raise CalendarError("This day is already finished", 409)
        is_calendar = day != get_today_date().isoformat()

        if gamemode_id == 3:
            result = AlbumService(self.db).process_guess(
                cursor, self.db, user_id, guessed_id, analytics_data, gamemode_id=3, day=day, is_calendar=is_calendar,
            )
            if "error" in result:
                raise CalendarError(result["error"])
            return result

        if gamemode_id == INKIT_GAMEMODE_ID:
            try:
                return InkItService(self.db, self.repository).process_guess(
                    cursor, user_id, guessed_id, day, draft, analytics_data, is_calendar=is_calendar,
                )
            except InkItError as err:
                raise CalendarError(str(err), err.status) from None

        game_service = GameService(self.db, self.repository)
        answer_id = game_service.resolve_answer_id(cursor, gamemode_id, day)
        if answer_id is None:
            raise CalendarError("Invalid challenge date")
        guess_service = IdolGuessService(self.repository)
        build = guess_service.classic_result if gamemode_id == 1 else guess_service.blurry_result
        result = build(guessed_id, answer_id)
        if not result:
            raise CalendarError("Idol not found", 404)
        is_correct, card_granted = game_service.save_user_history(
            self.db, cursor, user_id, gamemode_id, guessed_id, {}, answer_id,
            day, get_current_timestamp(), analytics_data, is_calendar=is_calendar,
        )
        return {**result, "guess_correct": is_correct, "card_granted": card_granted}
