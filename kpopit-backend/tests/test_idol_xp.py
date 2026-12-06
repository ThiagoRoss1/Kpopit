"""T53: idol XP and the potion, computed from completed games and the selection history."""

from datetime import date, datetime, timedelta, timezone

import pytest

from services import xp_service
from services.xp_service import POTION_CAP, XpService, add_xp, game_xp, level_for

PASSWORD = "password123"
T0 = datetime(2026, 1, 1, 12, 0, tzinfo=timezone.utc)


def at(hours: float) -> datetime:
    return T0 + timedelta(hours=hours)


def register(client, username):
    res = client.post("/api/auth/register", json={"username": username, "password": PASSWORD})
    assert res.status_code == 201, res.get_json()
    body = res.get_json()
    return body["user"]["user_id"], {"Authorization": f"Bearer {body['access_token']}"}


@pytest.fixture
def game(db_conn):
    """Insert a game for a user; each call uses its own day."""
    counter = {"n": 0}

    def _make(user_id, *, won=True, attempts=4, calendar=False, origin="live", hours=0, gamemode_id=1):
        counter["n"] += 1
        with db_conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO daily_user_history (user_id, date, gamemode_id, guesses_count, won, one_shot_win, won_at,
                                                is_calendar, guesses_origin, guessed_ids)
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, '{}')
                """,
                (user_id, date(2025, 1, 1) + timedelta(days=counter["n"]), gamemode_id, attempts, won,
                 won and attempts == 1, at(hours) if won else None, calendar, origin),
            )
        db_conn.commit()

    return _make


@pytest.fixture
def selected(db_conn):
    """Record a selection window directly (start/end in hours after T0; end None = current)."""

    def _make(user_id, idol_id, start, end=None):
        with db_conn.cursor() as cur:
            cur.execute("INSERT INTO idol_selections (user_id, idol_id, selected_from, selected_to) VALUES (%s, %s, %s, %s)",
                        (user_id, idol_id, at(start), at(end) if end is not None else None))
        db_conn.commit()

    return _make


def compute(db_conn, user_id):
    with db_conn.cursor() as cur:
        return XpService(db_conn).compute(cur, user_id)


@pytest.mark.parametrize(("attempts", "calendar", "won", "xp"), [
    (4, False, True, 10), (3, False, True, 11), (2, False, True, 11), (1, False, True, 14),
    (1, True, True, 5), (7, True, True, 5), (5, False, False, 0), (1, True, False, 0),
])
def test_xp_per_game_type_and_bonuses(attempts, calendar, won, xp):
    row = {"won": won, "is_calendar": calendar, "one_shot_win": won and attempts == 1, "guesses_count": attempts}
    assert game_xp(row) == xp


def test_levels_follow_3_n_squared():
    assert [level_for(xp) for xp in (0, 2, 3, 11, 12, 299, 300, 10_000)] == [0, 0, 1, 1, 2, 9, 10, 10]


def test_xp_goes_to_the_idol_selected_at_completion(db_conn, make_user, make_idol, game, selected):
    user_id, _ = make_user()
    karina, winter = make_idol("Karina"), make_idol("Winter")
    selected(user_id, karina, 0, 10)
    selected(user_id, winter, 10)
    game(user_id, hours=1)  # Karina: 10
    game(user_id, hours=5, attempts=1)  # Karina: +14
    game(user_id, hours=11)  # Winter: 10
    game(user_id, hours=12, calendar=True)  # Winter: +5
    idol_xp, potion = compute(db_conn, user_id)
    assert idol_xp == {karina: 24, winter: 15}
    assert potion == 0


def test_switching_keeps_xp_with_the_old_idol(client, db_conn, make_idol):
    user_id, auth = register(client, "switcher")
    karina, winter = make_idol("Karina"), make_idol("Winter")
    assert client.post("/api/idol-xp/select", json={"idol_id": karina}, headers=auth).status_code == 200
    with db_conn.cursor() as cur:
        cur.execute("INSERT INTO daily_user_history (user_id, date, gamemode_id, guesses_count, won, won_at) "
                    "VALUES (%s, '2025-06-01', 1, 5, TRUE, NOW())", (user_id,))
    db_conn.commit()
    assert client.post("/api/idol-xp/select", json={"idol_id": winter}, headers=auth).get_json()["idol_id"] == winter
    state = client.get("/api/idol-xp/state", headers=auth).get_json()
    assert state["current"]["idol_id"] == winter
    assert [(i["idol_id"], i["xp"], i["level"]) for i in state["idols"]] == [(karina, 10, 1)]


def test_max_level_receives_40_percent(db_conn, make_user, make_idol, game, selected):
    assert add_xp(295, 10) == pytest.approx(300 + 5 * 0.4)
    assert add_xp(300, 10) == pytest.approx(304)
    user_id, _ = make_user()
    idol = make_idol("Veteran Bias")
    selected(user_id, idol, 0)
    for n in range(31):  # 30 games reach 300, the 31st adds 40% of 10
        game(user_id, hours=n + 1)
    idol_xp, _ = compute(db_conn, user_id)
    assert idol_xp[idol] == pytest.approx(304)
    assert level_for(idol_xp[idol]) == 10


def test_unfinished_games_give_nothing(db_conn, make_user, make_idol, game, selected):
    user_id, _ = make_user()
    idol = make_idol("Bias")
    selected(user_id, idol, 0)
    game(user_id, won=False, hours=1)
    assert compute(db_conn, user_id) == ({}, 0)


def test_backfill_games_fill_the_potion_only(db_conn, make_user, make_idol, game, selected):
    user_id, _ = make_user()
    idol = make_idol("Bias")
    selected(user_id, idol, 0)
    game(user_id, hours=1, origin="backfill")
    game(user_id, hours=2)
    idol_xp, potion = compute(db_conn, user_id)
    assert idol_xp == {idol: 10}
    assert potion == 10


def test_potion_fills_without_a_selection_and_caps_at_150(db_conn, make_user, game):
    user_id, _ = make_user()
    for n in range(20):  # 200 XP of history: a veteran starts with a full potion
        game(user_id, hours=n, origin="backfill" if n % 2 else "live")
    assert compute(db_conn, user_id) == ({}, POTION_CAP)


def test_anonymous_players_cannot_select_and_only_see_the_potion(client, make_user, make_idol, game):
    user_id, token = make_user()
    game(user_id, hours=1)
    assert client.post("/api/idol-xp/select", json={"idol_id": make_idol("X")},
                       headers={"Authorization": token}).status_code == 401
    assert client.get("/api/idol-xp/state", headers={"Authorization": token}).get_json() == {
        "potion": {"xp": 10, "cap": POTION_CAP}}
    assert client.get("/api/idol-xp/state").status_code == 400


def test_claim_keeps_the_potion(client, make_user, game):
    user_id, token = make_user()
    game(user_id, hours=1, attempts=1)
    res = client.post("/api/auth/claim", json={"username": "claimer", "password": PASSWORD},
                      headers={"Authorization": token})
    auth = {"Authorization": f"Bearer {res.get_json()['access_token']}"}
    state = client.get("/api/idol-xp/state", headers=auth).get_json()
    assert state["potion"]["xp"] == 14 and state["idols"] == [] and state["current"] is None


def test_one_current_selection_is_enforced(client, db_conn, make_idol, make_user):
    user_id, auth = register(client, "loyal")
    karina, winter = make_idol("Karina"), make_idol("Winter")
    client.post("/api/idol-xp/select", json={"idol_id": karina}, headers=auth)
    db_conn.execute("INSERT INTO daily_user_history (user_id, date, gamemode_id, guesses_count, won, won_at) "
                    "VALUES (%s, '2025-06-01', 1, 5, TRUE, NOW())", (user_id,))
    db_conn.commit()  # a win since the pick, so the switch opens a new row
    client.post("/api/idol-xp/select", json={"idol_id": winter}, headers=auth)
    client.post("/api/idol-xp/select", json={"idol_id": winter}, headers=auth)
    with db_conn.cursor() as cur:
        cur.execute("SELECT idol_id, selected_to IS NULL AS current FROM idol_selections WHERE user_id = %s ORDER BY id",
                    (user_id,))
        assert cur.fetchall() == [{"idol_id": karina, "current": False}, {"idol_id": winter, "current": True}]
        import psycopg
        with pytest.raises(psycopg.errors.UniqueViolation):
            cur.execute("INSERT INTO idol_selections (user_id, idol_id) VALUES (%s, %s)", (user_id, karina))
    db_conn.rollback()


@pytest.mark.parametrize("idol_id", [None, "1", 999999])
def test_only_published_idols_can_be_selected(client, db_conn, make_idol, idol_id):
    _, auth = register(client, "picky")
    hidden = make_idol("Hidden", is_published=False)
    for value in (idol_id, hidden):
        assert client.post("/api/idol-xp/select", json={"idol_id": value}, headers=auth).get_json() == {"error": "Unknown idol"}


def test_live_win_through_the_guess_route_goes_to_the_selected_idol(client, db_conn, make_idol):
    from utils import dates

    user_id, auth = register(client, "player")
    bias, answer = make_idol("Bias"), make_idol("Answer")
    with db_conn.cursor() as cur:
        cur.execute("UPDATE idols SET position = 'Vocalist'")
        cur.execute("INSERT INTO daily_picks (pick_date, idol_id, gamemode_id) VALUES (%s, %s, 1)",
                    (dates.get_today_date(), answer))
    db_conn.commit()
    client.post("/api/idol-xp/select", json={"idol_id": bias}, headers=auth)
    res = client.post("/api/game/classic/guess?gamemode_id=1",
                      json={"guessed_idol_id": answer, "game_date": dates.get_today_date_str()}, headers=auth)
    assert res.get_json()["guess_correct"] is True
    state = client.get("/api/idol-xp/state", headers=auth).get_json()
    assert [(i["idol_id"], i["xp"]) for i in state["idols"]] == [(bias, 14)]


def test_constants_drive_the_formula(monkeypatch):
    monkeypatch.setattr(xp_service, "LIVE_GAME_XP", 20)
    assert game_xp({"won": True, "is_calendar": False, "one_shot_win": False, "guesses_count": 9}) == 20


def pour(client, auth, idol_id):
    return client.post("/api/idol-xp/pour", json={"idol_id": idol_id}, headers=auth)


def test_pour_moves_the_whole_potion_when_the_idol_has_room(client, db_conn, make_idol, game):
    user_id, auth = register(client, "pourer")
    idol = make_idol("Bias")
    for n in range(3):
        game(user_id, hours=n)  # 30 XP in the potion
    res = pour(client, auth, idol)
    assert res.status_code == 200
    body = res.get_json()
    assert body["poured"] == {"idol_id": idol, "amount": 30}
    assert body["potion"]["xp"] == 0
    assert [(i["idol_id"], i["xp"], i["level"]) for i in body["idols"]] == [(idol, 30, 3)]
    assert client.get("/api/idol-xp/state", headers=auth).get_json()["potion"]["xp"] == 0


def test_pour_stops_at_max_level_and_keeps_the_rest(client, db_conn, make_idol, game, selected):
    user_id, auth = register(client, "nearmax")
    idol = make_idol("Veteran")
    selected(user_id, idol, 0, 100)
    for n in range(29):  # 290 XP on the idol
        game(user_id, hours=n + 1)
    for n in range(3):  # 30 XP in the potion after the selection ended
        game(user_id, hours=200 + n)
    body = pour(client, auth, idol).get_json()
    assert body["poured"]["amount"] == 10
    assert body["potion"]["xp"] == 20
    assert body["idols"][0]["xp"] == 300 and body["idols"][0]["level"] == 10
    assert pour(client, auth, idol).get_json() == {"error": "Idol is already at max level"}


def test_pour_with_an_empty_potion_is_refused(client, make_idol):
    _, auth = register(client, "broke")
    res = pour(client, auth, make_idol("Bias"))
    assert res.status_code == 409 and res.get_json() == {"error": "Potion is empty"}


def test_balance_never_goes_negative_and_refills_after_a_pour(client, db_conn, make_idol, game):
    user_id, auth = register(client, "refill")
    karina, winter = make_idol("Karina"), make_idol("Winter")
    for n in range(20):  # potion capped at 150
        game(user_id, hours=n)
    assert pour(client, auth, karina).get_json()["poured"]["amount"] == 150
    with db_conn.cursor() as cur:  # a later game fills the emptied potion again
        cur.execute("INSERT INTO daily_user_history (user_id, date, gamemode_id, guesses_count, won, won_at) "
                    "VALUES (%s, '2030-01-01', 1, 5, TRUE, NOW())", (user_id,))
    db_conn.commit()
    state = client.get("/api/idol-xp/state", headers=auth).get_json()
    assert state["potion"]["xp"] == 10
    assert pour(client, auth, winter).get_json()["potion"]["xp"] == 0
    assert pour(client, auth, winter).status_code == 409
    with db_conn.cursor() as cur:
        cur.execute("SELECT SUM(amount) AS total FROM potion_pours WHERE user_id = %s", (user_id,))
        assert cur.fetchone()["total"] == 160


def test_concurrent_double_pour_spends_once(app, client, db_conn, make_idol, game):
    import threading

    user_id, auth = register(client, "clicker")
    idol = make_idol("Bias")
    for n in range(4):
        game(user_id, hours=n)
    results = []
    barrier = threading.Barrier(2)

    def worker():
        with app.test_client() as own_client:
            barrier.wait()
            res = pour(own_client, auth, idol)
            results.append((res.status_code, res.get_json()))

    threads = [threading.Thread(target=worker) for _ in range(2)]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join(10)
    assert sorted(status for status, _ in results) == [200, 409]
    with db_conn.cursor() as cur:
        cur.execute("SELECT amount FROM potion_pours WHERE user_id = %s", (user_id,))
        assert [row["amount"] for row in cur.fetchall()] == [40]


def test_anonymous_players_cannot_pour(client, make_user, make_idol, game):
    user_id, token = make_user()
    game(user_id, hours=1)
    assert pour(client, {"Authorization": token}, make_idol("Bias")).status_code == 401
    assert client.post("/api/idol-xp/pour", json={"idol_id": 1}).status_code == 401


@pytest.mark.parametrize("idol_id", [None, "1", 999999])
def test_pour_needs_a_published_idol(client, make_idol, game, idol_id):
    user_id, auth = register(client, "aimless")
    game(user_id, hours=1)
    hidden = make_idol("Hidden", is_published=False)
    for value in (idol_id, hidden):
        assert pour(client, auth, value).get_json() == {"error": "Unknown idol"}


def test_idol_xp_routes_404_when_the_flag_is_off():
    """Blueprints register at import, so a fresh interpreter checks the flag-off app."""
    import os
    import subprocess
    import sys

    script = ("import app; c = app.app.test_client(); "
              "print(c.post('/api/idol-xp/pour', json={'idol_id': 1}).status_code, c.get('/api/idol-xp/state').status_code)")
    env = {**os.environ, "IDOL_XP_ENABLED": "false"}
    result = subprocess.run([sys.executable, "-c", script], env=env, capture_output=True, text=True, timeout=60,
                            cwd=os.path.dirname(os.path.dirname(__file__)))
    assert result.stdout.split()[-2:] == ["404", "404"], result.stderr[-2000:]


# --- Switching: rows grow with games and pours, not with clicks; XP unchanged ----

def _reference_compute(games, selections, pours):
    """The XP replay as it was before the one-pass walk: a full scan of the selections per game."""
    from operator import itemgetter

    def selected_at(when):
        return next((s["idol_id"] for s in selections
                     if s["selected_from"] <= when and (s["selected_to"] is None or when < s["selected_to"])), None)

    events = [((g["won_at"] is not None, g["won_at"]), 0, g) for g in games]
    events += [((True, p["poured_at"]), 1, p) for p in pours]
    events.sort(key=itemgetter(0, 1))
    idol_xp, potion = {}, 0.0
    for _, is_pour, event in events:
        if is_pour:
            potion = max(potion - event["amount"], 0.0)
            idol_xp[event["idol_id"]] = add_xp(idol_xp.get(event["idol_id"], 0.0), event["amount"])
            continue
        idol = selected_at(event["won_at"]) if event["won_at"] is not None and event["guesses_origin"] != "backfill" else None
        if idol is None:
            potion = min(potion + game_xp(event), POTION_CAP)
        else:
            idol_xp[idol] = add_xp(idol_xp.get(idol, 0.0), game_xp(event))
    return idol_xp, potion


def _old_select(db_conn, user_id, idol_id, when):
    """The selection as it was stored before: close the current row, open a new one, every time."""
    with db_conn.cursor() as cur:
        cur.execute("UPDATE idol_selections SET selected_to = %s WHERE user_id = %s AND selected_to IS NULL",
                    (when, user_id))
        cur.execute("INSERT INTO idol_selections (user_id, idol_id, selected_from) VALUES (%s, %s, %s)",
                    (user_id, idol_id, when))
    db_conn.commit()


def test_many_switches_keep_the_same_xp_with_bounded_rows(db_conn, make_user, make_idol, game, monkeypatch):
    karina, winter = make_idol("Karina"), make_idol("Winter")
    merged, _ = make_user()   # stores selections the new way
    legacy, _ = make_user()   # the same clicks stored the old way
    clock = {"now": at(0)}
    monkeypatch.setattr(xp_service, "utc_now", lambda: clock["now"])

    def switch(hours, idol_id):
        clock["now"] = at(hours)
        with db_conn.cursor() as cur:
            XpService(db_conn).select(cur, merged, idol_id)
        db_conn.commit()
        _old_select(db_conn, legacy, idol_id, at(hours))

    def both(**kwargs):
        game(merged, **kwargs)
        game(legacy, **kwargs)

    def pour_both(hours, idol_id, amount):
        with db_conn.cursor() as cur:
            for user_id in (merged, legacy):
                cur.execute("INSERT INTO potion_pours (user_id, idol_id, amount, poured_at) VALUES (%s, %s, %s, %s)",
                            (user_id, idol_id, amount, at(hours)))
        db_conn.commit()

    both(hours=-1)                                 # before any selection: potion
    switch(0, karina)
    for step in range(40):                         # forty clicks, nothing credited
        switch(0.5 + step / 100, winter if step % 2 == 0 else karina)
    both(hours=1)                                  # credited to the idol picked last (karina)
    for step, idol_id in enumerate((winter, karina, winter)):
        switch(2 + step / 10, idol_id)
    both(won=True, attempts=1, hours=3)            # one-shot win for winter
    game(merged, hours=3.5, origin="backfill")     # never credited to an idol
    game(legacy, hours=3.5, origin="backfill")
    with db_conn.cursor() as cur:                  # a win with no won_at (old backfill)
        for user_id in (merged, legacy):
            cur.execute("INSERT INTO daily_user_history (user_id, date, gamemode_id, guesses_count, won, guessed_ids) "
                        "VALUES (%s, '2024-12-01', 1, 3, TRUE, '{}')", (user_id,))
    db_conn.commit()
    switch(4, karina)
    switch(4.1, winter)
    pour_both(5, karina, 7)                        # a pour blocks the next merge
    switch(5.5, karina)
    switch(5.6, winter)
    both(hours=6, calendar=True)
    for step in range(30):
        switch(7 + step / 100, karina if step % 2 == 0 else winter)
    both(hours=8)

    with db_conn.cursor() as cur:
        rows = {}
        for user_id in (merged, legacy):
            cur.execute("SELECT idol_id, selected_from, selected_to FROM idol_selections WHERE user_id = %s "
                        "ORDER BY selected_from", (user_id,))
            rows[user_id] = cur.fetchall()
        cur.execute("SELECT won, is_calendar, one_shot_win, guesses_count, guesses_origin, won_at FROM daily_user_history "
                    "WHERE user_id = %s AND won ORDER BY won_at NULLS FIRST, id", (legacy,))
        legacy_games = cur.fetchall()
        cur.execute("SELECT idol_id, amount, poured_at FROM potion_pours WHERE user_id = %s ORDER BY poured_at, id", (legacy,))
        legacy_pours = cur.fetchall()

    before = _reference_compute(legacy_games, rows[legacy], legacy_pours)
    assert compute(db_conn, legacy) == before
    assert compute(db_conn, merged) == before
    assert before[0][karina] > 0 and before[0][winter] > 0 and before[1] > 0

    # One row per credited stretch: 4 credited events (3 wins after a selection + 1 pour) + the current.
    assert len(rows[legacy]) == 1 + 40 + 3 + 2 + 2 + 30
    assert len(rows[merged]) <= 5
    assert rows[merged][-1]["selected_to"] is None and rows[merged][-1]["idol_id"] == rows[legacy][-1]["idol_id"]


def test_switch_without_a_new_win_renames_the_current_row(client, db_conn, make_idol):
    user_id, auth = register(client, "clicker")
    karina, winter = make_idol("Karina"), make_idol("Winter")
    for idol_id in (karina, winter, karina, winter):
        assert client.post("/api/idol-xp/select", json={"idol_id": idol_id}, headers=auth).status_code == 200
    count = "SELECT COUNT(*) AS n FROM idol_selections WHERE user_id = %s"
    assert db_conn.execute(count, (user_id,)).fetchone()["n"] == 1

    db_conn.execute("INSERT INTO daily_user_history (user_id, date, gamemode_id, guesses_count, won, won_at) "
                    "VALUES (%s, '2025-06-01', 1, 5, TRUE, NOW())", (user_id,))
    db_conn.commit()
    assert client.post("/api/idol-xp/select", json={"idol_id": karina}, headers=auth).status_code == 200
    assert db_conn.execute(count, (user_id,)).fetchone()["n"] == 2
    state = client.get("/api/idol-xp/state", headers=auth).get_json()
    assert [(i["idol_id"], i["xp"]) for i in state["idols"]] == [(winter, 10)]


def test_xp_state_is_rate_limited(client):
    _, auth = register(client, "reader")
    for _ in range(60):
        assert client.get("/api/idol-xp/state", headers=auth).status_code == 200
    assert client.get("/api/idol-xp/state", headers=auth).status_code == 429
