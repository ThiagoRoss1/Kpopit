"""Wrong current-password answers are limited per account (5 per 15 minutes, any network),
shared by change password, username change, email change and account deletion."""

PASSWORD = "password123"
WRONG = {"current_password": "not-the-password"}


def _register(client, username):
    res = client.post("/api/auth/register", json={"username": username, "password": PASSWORD,
                                                  "email": f"{username}@example.com"},
                      headers={"X-Forwarded-For": f"198.51.100.{len(username)}"})
    assert res.status_code == 201, res.get_json()
    return {"Authorization": f"Bearer {res.get_json()['access_token']}"}


def _wrong_try(client, headers, route, address):
    headers = {**headers, "X-Forwarded-For": address}
    if route == "password":
        return client.patch("/api/user/change-password", headers=headers,
                            json={**WRONG, "new_password": "brand-new-pass1", "confirm_password": "brand-new-pass1"})
    if route == "username":
        return client.patch("/api/user/profile", headers=headers, json={**WRONG, "username": "newname"})
    if route == "email":
        return client.patch("/api/auth/email/request-email-change", headers=headers,
                            json={**WRONG, "new_email": "elsewhere@example.com"})
    return client.post("/api/user/delete-account", headers=headers, json=WRONG)


def test_the_sixth_wrong_try_is_429_from_any_network(client):
    headers = _register(client, "victim")
    routes = ("password", "username", "email", "delete", "password")
    for i, route in enumerate(routes):
        assert _wrong_try(client, headers, route, f"203.0.113.{100 + i}").status_code == 403
    for i, route in enumerate(("password", "username", "email", "delete")):
        assert _wrong_try(client, headers, route, f"2001:db8:{i + 1}::1").status_code == 429


def test_another_account_is_not_affected(client):
    victim = _register(client, "victim")
    other = _register(client, "bystander")
    for i in range(5):
        assert _wrong_try(client, victim, "password", f"203.0.113.{120 + i}").status_code == 403
    assert _wrong_try(client, victim, "password", "203.0.113.130").status_code == 429
    assert _wrong_try(client, other, "password", "203.0.113.131").status_code == 403


def test_a_missing_password_does_not_count(client):
    headers = _register(client, "careful")
    for i in range(6):
        # A missing password is a 400, not a check of the password.
        res = client.patch("/api/user/change-password", headers={**headers, "X-Forwarded-For": f"203.0.113.{140 + i}"},
                           json={"new_password": "brand-new-pass1", "confirm_password": "brand-new-pass1"})
        assert res.status_code == 400
    assert _wrong_try(client, headers, "delete", "203.0.113.150").status_code == 403
