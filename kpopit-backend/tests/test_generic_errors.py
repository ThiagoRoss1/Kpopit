"""500 responses carry a generic message; the exception text only reaches the logs."""

import logging
import re

import pytest

from routes.games import blurry, classic
from routes.idols_page import idols_page
from routes import users
from utils.dates import get_today_date_str

SECRET = "relation secret_table does not exist at host db.internal"


class Boom:
    def __getattr__(self, _name):
        def _raise(*_a, **_k):
            raise RuntimeError(SECRET)
        return _raise


def assert_generic(res, caplog):
    assert res.status_code == 500
    assert SECRET not in res.get_data(as_text=True)
    assert "details" not in res.get_json()
    assert SECRET in caplog.text


@pytest.mark.parametrize(("module", "mode", "gm"), [(classic, "classic", 1), (blurry, "blurry", 2)])
def test_guess_route_hides_exception_text(client, make_user, monkeypatch, caplog, module, mode, gm):
    _, token = make_user()
    monkeypatch.setattr(module, "get_idol_repo", lambda: Boom())
    # The answer comes from today's pick; pin it so the request reaches the failing repository.
    monkeypatch.setattr("services.game_service.GameService.resolve_answer_id", lambda self, cursor, gamemode_id: 1)
    with caplog.at_level(logging.ERROR):
        res = client.post(
            f"/api/game/{mode}/guess?gamemode_id={gm}",
            json={"guessed_idol_id": 1, "answer_id": 1, "current_attempt": 1, "game_date": get_today_date_str()},
            headers={"Authorization": token},
        )
    assert_generic(res, caplog)
    assert res.get_json() == {"error": "Could not process the guess"}


def test_idols_page_hides_exception_text(client, monkeypatch, caplog):
    class BadConn:
        def cursor(self):
            return BadCursor()

    # Every query fails; closing the cursor (the route's finally) works.
    class BadCursor(Boom):
        def close(self):
            pass

    monkeypatch.setattr(idols_page, "get_db", lambda: BadConn())
    with caplog.at_level(logging.ERROR):
        res = client.get("/api/idols-page")
    assert_generic(res, caplog)


def test_user_init_failure_has_no_details(client, monkeypatch, caplog):
    def no_db():
        raise RuntimeError(SECRET)

    monkeypatch.setattr(users, "get_db", no_db)
    with caplog.at_level(logging.ERROR):
        res = client.post("/api/user/init")
    assert_generic(res, caplog)


@pytest.mark.parametrize("body", ["[1]", '"text"', "null", "{broken", "3"])
@pytest.mark.parametrize("url", ["/api/transfer-data", "/api/game/classic/guess", "/api/auth/login"])
def test_a_non_object_json_body_is_a_json_400(client, url, body):
    res = client.post(url, data=body, content_type="application/json")
    assert (res.status_code, res.get_json()) == (400, {"error": "Request body must be a JSON object"})


def test_no_route_leaks_the_error_when_the_database_fails(app, monkeypatch, make_user, make_access_jwt):
    """Every /api route, signed in, with a database that refuses each connection."""
    from services import get_db as database
    from utils.rate_limiter import limiter

    headers = {"Authorization": f"Bearer {make_access_jwt(*make_user())}"}

    def refuse():
        raise RuntimeError(SECRET)

    monkeypatch.setattr(database.pool, "getconn", refuse)
    monkeypatch.setattr(limiter, "enabled", False)
    # As in production: an error no route catches becomes a response instead of reaching the test.
    monkeypatch.setitem(app.config, "PROPAGATE_EXCEPTIONS", False)

    failed = []
    for rule in app.url_map.iter_rules():
        if not rule.rule.startswith("/api"):
            continue
        url = re.sub(r"<(?:\w+:)?\w+>", "1", rule.rule)
        for method in (rule.methods or set()) - {"HEAD", "OPTIONS"}:
            res = app.test_client().open(url, method=method, headers=headers, json={} if method != "GET" else None)
            text = res.get_data(as_text=True)
            assert "secret_table" not in text and "Traceback" not in text, f"{method} {url}"
            if res.status_code >= 500:
                failed.append(url)

    # Enough routes really reached the broken database for the check to mean something.
    assert len(failed) >= 20
