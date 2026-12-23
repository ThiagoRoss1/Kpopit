"""Email-change, revert and reset links: an old link can't undo a later change, and every
password or email change drops the user's pending links."""

from urllib.parse import parse_qs, urlsplit

PASSWORD = "password123"


def _link_token(outbox, address, path, timeout=5.0) -> str:
    """Token of the newest `path` link mailed to `address` (polls: resets are sent off-thread)."""
    import time

    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        links = [m["link"] for m in outbox.all() if m["to"] == address and path in (m.get("link") or "")]
        if links:
            return parse_qs(urlsplit(links[-1]).query)["token"][0]
        time.sleep(0.05)
    raise AssertionError(f"no {path} link for {address}")


def _register_and_login(app, username, email):
    client = app.test_client()
    res = client.post("/api/auth/register", json={"username": username, "password": PASSWORD, "email": email})
    assert res.status_code == 201, res.get_json()
    return client, {"Authorization": f"Bearer {res.get_json()['access_token']}"}


def _change_email(client, headers, outbox, old_email, new_email) -> str:
    """Request + confirm an email change; return the revert token mailed to the old address."""
    res = client.patch("/api/auth/email/request-email-change",
                       json={"new_email": new_email, "current_password": PASSWORD}, headers=headers)
    assert res.status_code == 200, res.get_json()
    confirm = _link_token(outbox, new_email, "confirm-email-change")
    assert client.post("/api/auth/email/confirm-email-change", json={"token": confirm}).status_code == 200
    return _link_token(outbox, old_email, "revert-email-change")


def _email_of(db_conn, username):
    return db_conn.execute("SELECT email FROM users WHERE username = %s", (username,)).fetchone()["email"]


def test_revert_still_restores_the_old_email(app, db_conn, email_outbox):
    client, headers = _register_and_login(app, "owner1", "v@example.com")
    revert = _change_email(client, headers, email_outbox, "v@example.com", "a1@example.com")

    res = client.post("/api/auth/email/revert-email-change", json={"token": revert})
    assert res.status_code == 200
    assert _email_of(db_conn, "owner1") == "v@example.com"


def test_revert_refuses_when_the_email_changed_since(app, db_conn, email_outbox):
    client, headers = _register_and_login(app, "owner2", "v2@example.com")
    revert = _change_email(client, headers, email_outbox, "v2@example.com", "a1@example.com")
    # A later change that left the link behind (or one made before links were purged).
    db_conn.execute("UPDATE users SET email = 'later@example.com' WHERE username = 'owner2'")
    db_conn.commit()

    res = client.post("/api/auth/email/revert-email-change", json={"token": revert})
    assert res.status_code == 400
    assert _email_of(db_conn, "owner2") == "later@example.com"


def test_a_second_email_change_drops_the_first_revert_link(app, db_conn, email_outbox):
    client, headers = _register_and_login(app, "owner3", "v3@example.com")
    first_revert = _change_email(client, headers, email_outbox, "v3@example.com", "a1@example.com")
    second_revert = _change_email(client, headers, email_outbox, "a1@example.com", "a2@example.com")

    assert client.post("/api/auth/email/revert-email-change", json={"token": first_revert}).status_code == 400
    assert _email_of(db_conn, "owner3") == "a2@example.com"
    assert client.post("/api/auth/email/revert-email-change", json={"token": second_revert}).status_code == 200
    assert _email_of(db_conn, "owner3") == "a1@example.com"


def test_password_reset_drops_pending_revert_and_change_links(app, db_conn, email_outbox):
    client, headers = _register_and_login(app, "owner4", "v4@example.com")
    revert = _change_email(client, headers, email_outbox, "v4@example.com", "a4@example.com")
    client.patch("/api/auth/email/request-email-change",
                 json={"new_email": "pending@example.com", "current_password": PASSWORD}, headers=headers)
    pending_change = _link_token(email_outbox, "pending@example.com", "confirm-email-change")

    assert client.post("/api/auth/email/forgot-password", json={"email": "a4@example.com"}).status_code == 200
    reset = _link_token(email_outbox, "a4@example.com", "reset-password")
    res = client.post("/api/auth/email/reset-password", json={"token": reset, "password": "brand-new-pass1"})
    assert res.status_code == 200

    assert client.post("/api/auth/email/revert-email-change", json={"token": revert}).status_code == 400
    assert client.post("/api/auth/email/confirm-email-change", json={"token": pending_change}).status_code == 400
    assert _email_of(db_conn, "owner4") == "a4@example.com"


def test_password_change_drops_pending_links(app, db_conn, email_outbox):
    client, headers = _register_and_login(app, "owner5", "v5@example.com")
    revert = _change_email(client, headers, email_outbox, "v5@example.com", "a5@example.com")

    res = client.patch("/api/user/change-password", headers=headers, json={
        "current_password": PASSWORD, "new_password": "brand-new-pass1", "confirm_password": "brand-new-pass1"})
    assert res.status_code == 200

    assert client.post("/api/auth/email/revert-email-change", json={"token": revert}).status_code == 400
    assert _email_of(db_conn, "owner5") == "a5@example.com"


def test_revert_to_an_address_taken_since_is_a_clear_409(app, db_conn, email_outbox):
    client, headers = _register_and_login(app, "owner6", "v6@example.com")
    revert = _change_email(client, headers, email_outbox, "v6@example.com", "a6@example.com")
    _register_and_login(app, "squatter", "v6@example.com")

    res = client.post("/api/auth/email/revert-email-change", json={"token": revert})
    assert res.status_code == 409
    assert "another account" in res.get_json()["error"]
    assert _email_of(db_conn, "owner6") == "a6@example.com"
