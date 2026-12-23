"""Anonymous user creation: every call writes a users row, so it is rate limited per client."""

from routes import users


def test_user_init_is_rate_limited(client, monkeypatch):
    # No rows needed to count calls: the stub hands out a token like the real service.
    monkeypatch.setattr(users.UserService, "create_anonymous_user", lambda self, cursor, timestamp: "token")

    statuses = [client.post("/api/user/init").status_code for _ in range(61)]

    assert statuses == [200] * 60 + [429]
