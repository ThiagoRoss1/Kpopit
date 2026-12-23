"""Forgot-password per account: a 2-minute cooldown and 5 emails a day. A skipped request sends
nothing, keeps the previous link valid and answers exactly like a send or an unknown email."""

from urllib.parse import parse_qs, urlsplit

PASSWORD = "password123"
EMAIL = "resetme@example.com"


def _register(client):
    res = client.post("/api/auth/register", json={"username": "resetme", "password": PASSWORD, "email": EMAIL})
    assert res.status_code == 201, res.get_json()


def _reset_mails(outbox):
    return [m for m in outbox.all() if m["to"] == EMAIL and "reset-password" in (m.get("link") or "")]


def _token(mail):
    return parse_qs(urlsplit(mail["link"]).query)["token"][0]


def _issue():
    """The background job forgot-password queues, run inline so each call is finished."""
    from routes.email import _issue_password_reset

    _issue_password_reset(EMAIL)


def _reset_rows(db_conn):
    return db_conn.execute(
        "SELECT COUNT(*) AS n FROM email_tokens WHERE token_type = 'password_reset'").fetchone()["n"]


def test_a_second_request_within_the_cooldown_sends_nothing(client, db_conn, email_outbox):
    _register(client)
    _issue()
    _issue()
    assert len(_reset_mails(email_outbox)) == 1
    assert _reset_rows(db_conn) == 1


def test_the_previous_link_still_works_after_a_skip(client, email_outbox):
    _register(client)
    _issue()
    first = _token(_reset_mails(email_outbox)[0])
    _issue()
    res = client.post("/api/auth/email/reset-password", json={"token": first, "password": "brand-new-pass1"})
    assert res.status_code == 200


def test_after_the_cooldown_a_new_link_replaces_the_old_one(client, db_conn, email_outbox):
    _register(client)
    _issue()
    first = _token(_reset_mails(email_outbox)[0])
    db_conn.execute("UPDATE email_tokens SET created_at = created_at - INTERVAL '3 minutes'")
    db_conn.commit()
    _issue()
    mails = _reset_mails(email_outbox)
    assert len(mails) == 2
    old = client.post("/api/auth/email/reset-password", json={"token": first, "password": "brand-new-pass1"})
    assert old.status_code == 400
    new = client.post("/api/auth/email/reset-password", json={"token": _token(mails[1]), "password": "brand-new-pass1"})
    assert new.status_code == 200


def test_the_daily_cap_stops_the_sixth_email(client, db_conn, email_outbox):
    _register(client)
    for _ in range(5):
        _issue()
        db_conn.execute("UPDATE email_tokens SET created_at = created_at - INTERVAL '3 minutes'")
        db_conn.commit()
    assert len(_reset_mails(email_outbox)) == 5
    _issue()
    assert len(_reset_mails(email_outbox)) == 5
    # Rows older than a day no longer count.
    db_conn.execute("UPDATE email_tokens SET created_at = created_at - INTERVAL '1 day'")
    db_conn.commit()
    _issue()
    assert len(_reset_mails(email_outbox)) == 6


def test_send_skip_and_unknown_email_answer_the_same(client, email_outbox):
    import time

    _register(client)
    answers = []
    for i, email in enumerate((EMAIL, EMAIL, "nobody-here@example.com")):
        started = time.monotonic()
        res = client.post("/api/auth/email/forgot-password", json={"email": email},
                          headers={"X-Forwarded-For": f"203.0.113.{60 + i}"})
        answers.append((res.status_code, res.get_json(), time.monotonic() - started < 0.5))
        if i == 0:
            assert email_outbox.wait_for(EMAIL)
    assert answers[0] == answers[1] == answers[2]
    assert answers[0][0] == 200 and answers[0][2]
