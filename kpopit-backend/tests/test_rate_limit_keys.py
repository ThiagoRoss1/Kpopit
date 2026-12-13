"""The limiter's default key: IPv4 as is, IPv6 grouped by /64, IPv4-mapped IPv6 as its IPv4."""

import pytest


def _key_for(app, address):
    from utils.rate_limiter import client_network_key

    with app.test_request_context("/", environ_base={"REMOTE_ADDR": address}):
        return client_network_key()


@pytest.mark.parametrize("address, expected", [
    ("203.0.113.7", "203.0.113.7"),
    ("2001:db8:1:2:aaaa:bbbb:cccc:dddd", "2001:db8:1:2::/64"),
    ("::ffff:198.51.100.4", "198.51.100.4"),
])
def test_key_per_address_family(app, address, expected):
    assert _key_for(app, address) == expected


def test_an_unparseable_address_is_kept_as_is(app):
    assert _key_for(app, "not-an-ip") == "not-an-ip"


def test_two_addresses_in_one_64_share_a_key(app):
    assert _key_for(app, "2001:db8:1:2::1") == _key_for(app, "2001:db8:1:2:ffff:ffff:ffff:fffe")


def test_different_64s_get_different_keys(app):
    assert _key_for(app, "2001:db8:1:2::1") != _key_for(app, "2001:db8:1:3::1")


def test_the_limiter_uses_the_network_key_by_default():
    from utils.rate_limiter import client_network_key, limiter

    assert limiter._key_func is client_network_key


def _forgot_from(client, address):
    return client.post("/api/auth/email/forgot-password", json={"email": "nobody@example.com"},
                       headers={"X-Forwarded-For": address})


def test_a_route_without_its_own_key_counts_an_ipv6_64_as_one_client(client):
    # forgot-password allows 3 per hour and sets no key of its own.
    for i in range(3):
        assert _forgot_from(client, f"2001:db8:5:6::{i + 1:x}").status_code == 200
    assert _forgot_from(client, "2001:db8:5:6:abcd::1").status_code == 429
    assert _forgot_from(client, "2001:db8:5:7::1").status_code == 200


def test_debug_log_names_route_ip_and_key_once_per_request(client, monkeypatch, caplog):
    import utils.rate_limiter as rate_limiter

    monkeypatch.setattr(rate_limiter, "RATE_LIMIT_DEBUG_KEYS", True)
    with caplog.at_level("INFO", logger="utils.rate_limiter"):
        _forgot_from(client, "2001:db8:9:9::5")
    lines = [r.getMessage() for r in caplog.records if r.name == "utils.rate_limiter"]
    assert lines == ["rate-limit key: route=/api/auth/email/forgot-password raw_ip=2001:db8:9:9::5 key=2001:db8:9:9::/64"]


def test_debug_log_is_off_by_default(client, caplog):
    with caplog.at_level("INFO", logger="utils.rate_limiter"):
        _forgot_from(client, "203.0.113.50")
    assert not [r for r in caplog.records if r.name == "utils.rate_limiter"]
