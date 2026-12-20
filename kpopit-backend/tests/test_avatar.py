"""Avatar uploads: allowed formats only, the size read from the header before decoding, a 5 MB
body cap, and normal avatars converted exactly as before."""

import io
import threading

import pytest
from PIL import Image, ImageFile

from utils.convert_to_webp import AvatarImageError, convert_to_webp_bytes

PASSWORD = "password123"


def _image_bytes(mode, size, fmt, color=0):
    out = io.BytesIO()
    Image.new(mode, size, color).save(out, fmt)
    return out.getvalue()


@pytest.fixture
def no_decoding(monkeypatch):
    def refuse(self):
        raise AssertionError("pixels were decoded")

    monkeypatch.setattr(ImageFile.ImageFile, "load", refuse)


def test_oversized_image_is_refused_from_its_header(no_decoding):
    with pytest.raises(AvatarImageError):
        convert_to_webp_bytes(_image_bytes("P", (4097, 8), "PNG"))


@pytest.mark.parametrize("fmt", ["BMP", "TIFF", "PPM"])
def test_other_formats_are_refused(fmt):
    with pytest.raises(AvatarImageError):
        convert_to_webp_bytes(_image_bytes("RGB", (64, 64), fmt))


@pytest.mark.parametrize(("mode", "fmt"), [("RGBA", "PNG"), ("RGB", "JPEG"), ("P", "GIF"), ("RGB", "WEBP"), ("L", "PNG")])
def test_normal_avatars_still_convert(mode, fmt):
    webp = convert_to_webp_bytes(_image_bytes(mode, (512, 400), fmt))
    with Image.open(io.BytesIO(webp)) as out:
        assert (out.format, out.size) == ("WEBP", (500, 391))


def test_a_4096_square_still_converts():
    webp = convert_to_webp_bytes(_image_bytes("RGB", (4096, 4096), "PNG"))
    with Image.open(io.BytesIO(webp)) as out:
        assert out.size == (500, 500)


# --- the route -----------------------------------------------------------------

@pytest.fixture
def signed_in(client):
    res = client.post("/api/auth/register", json={"username": "avatarer", "password": PASSWORD})
    assert res.status_code == 201
    return {"Authorization": f"Bearer {res.get_json()['access_token']}"}


@pytest.fixture
def uploads(monkeypatch):
    from utils import r2

    stored = []
    monkeypatch.setenv("R2_AVATARS_PREFIX", "avatars")
    monkeypatch.setattr(r2.R2Client, "__init__", lambda self: None)
    monkeypatch.setattr(r2.R2Client, "upload_file", lambda self, key, data: stored.append(data))
    return stored


def _upload(client, headers, data, name="avatar.png"):
    return client.post("/api/user/avatar", headers=headers, content_type="multipart/form-data",
                       data={"avatar": (io.BytesIO(data), name)})


def test_upload_of_a_cropped_avatar_works(client, signed_in, uploads):
    res = _upload(client, signed_in, _image_bytes("RGBA", (512, 512), "PNG"))
    assert res.status_code == 200
    assert len(uploads) == 1


def test_upload_over_5_mb_is_413(client, signed_in, uploads):
    res = _upload(client, signed_in, b"\x89PNG" + b"x" * (5 * 1024 * 1024))
    assert res.status_code == 413
    assert uploads == []


def test_upload_of_a_huge_or_unsupported_image_is_400(client, signed_in, uploads):
    assert _upload(client, signed_in, _image_bytes("P", (5000, 8), "PNG")).status_code == 400
    assert _upload(client, signed_in, _image_bytes("RGB", (64, 64), "BMP"), "a.bmp").status_code == 400
    assert uploads == []


# --- PATCH: an idol photo as the avatar ----------------------------------------

def _pick(client, headers, path):
    return client.patch("/api/user/avatar", headers=headers, json={"avatar_url": path})


def test_idol_avatar_needs_a_published_idol(client, signed_in, make_idol):
    make_idol("Shown", image_path="/images/idols/shown.webp")
    make_idol("Hidden", is_published=False, image_path="/images/idols/hidden.webp")

    assert _pick(client, signed_in, "/images/idols/shown.webp").status_code == 200
    assert _pick(client, signed_in, "/images/idols/hidden.webp").status_code == 400
    assert _pick(client, signed_in, "/images/idols/nobody.webp").status_code == 400


def test_idol_avatar_is_rate_limited_like_the_upload(client, signed_in, make_idol):
    make_idol("Shown", image_path="/images/idols/shown.webp")
    for _ in range(3):
        assert _pick(client, signed_in, "/images/idols/shown.webp").status_code == 200
    assert _pick(client, signed_in, "/images/idols/shown.webp").status_code == 429


# --- the files in the bucket ---------------------------------------------------

IDOL = "/images/idols/shown.webp"


class FakeBucket:
    """The avatars bucket as the S3 client sees it: {key: bytes}."""

    def __init__(self):
        self.files = {}
        self.delete_error = None
        self.delete_errors = []

    def put_object(self, Bucket, Key, Body, **_headers):
        assert Bucket == "avatars-test"
        self.files[Key] = Body

    def delete_objects(self, Bucket, Delete):
        assert Bucket == "avatars-test"
        if self.delete_error:
            raise self.delete_error
        for item in Delete["Objects"]:
            self.files.pop(item["Key"], None)
        return {"Errors": self.delete_errors}


@pytest.fixture
def bucket(monkeypatch, make_idol):
    from utils import r2

    for name in r2.AVATAR_SETTINGS:
        monkeypatch.setenv(name, "test")
    monkeypatch.setenv("R2_AVATARS_BUCKET_NAME", "avatars-test")
    monkeypatch.setenv("R2_AVATARS_PREFIX", "avatars")
    fake = FakeBucket()
    monkeypatch.setattr(r2.boto3, "client", lambda **_kwargs: fake)
    make_idol("Shown", image_path=IDOL)
    return fake


@pytest.fixture
def member(client, db_conn):
    """Registers an account: (user id, headers)."""
    def _member(username):
        body = client.post("/api/auth/register", json={"username": username, "password": PASSWORD}).get_json()
        headers = {"Authorization": f"Bearer {body['access_token']}"}
        with db_conn.cursor() as cur:
            cur.execute("SELECT id FROM users WHERE username = %s", (username,))
            user_id = cur.fetchone()["id"]
        db_conn.commit()
        return user_id, headers
    return _member


def _photo(client, headers, color=0):
    res = _upload(client, headers, _image_bytes("RGB", (64, 64), "PNG", color))
    assert res.status_code == 200
    return res.get_json()["avatar_url"]


def _store_avatar(db_conn, user_id, avatar_url):
    with db_conn.cursor() as cur:
        cur.execute("UPDATE user_profiles SET avatar_url = %s WHERE user_id = %s", (avatar_url, user_id))
    db_conn.commit()


def _avatar_of(db_conn, user_id):
    with db_conn.cursor() as cur:
        cur.execute("SELECT avatar_url FROM user_profiles WHERE user_id = %s", (user_id,))
        avatar_url = cur.fetchone()["avatar_url"]
    db_conn.commit()
    return avatar_url


def test_each_user_has_one_file_named_by_their_id(client, member, bucket):
    user_id, headers = member("photoone")
    other_id, other_headers = member("phototwo")

    assert _photo(client, headers) == f"avatars/{user_id}.webp"
    assert _photo(client, other_headers) == f"avatars/{other_id}.webp"
    assert set(bucket.files) == {f"avatars/{user_id}.webp", f"avatars/{other_id}.webp"}


def test_a_new_upload_replaces_the_same_file_and_deletes_nothing(client, member, bucket):
    bucket.delete_error = AssertionError("an upload must never delete")
    _, headers = member("replacer")
    key = _photo(client, headers, "red")
    first = bucket.files[key]

    assert _photo(client, headers, "blue") == key
    assert list(bucket.files) == [key]
    assert bucket.files[key] != first


def test_an_upload_replaces_a_file_left_from_before(client, db_conn, member, bucket):
    """Switching to an idol photo used to leave the file: the next upload takes its place."""
    user_id, headers = member("leftover")
    _store_avatar(db_conn, user_id, IDOL)
    bucket.files[f"avatars/{user_id}.webp"] = b"old"

    key = _photo(client, headers)
    assert list(bucket.files) == [key]
    assert bucket.files[key] != b"old"


def test_picking_an_idol_photo_deletes_only_your_own_photo(client, db_conn, member, bucket):
    user_id, headers = member("switcher")
    other_id, other_headers = member("bystander")
    own_key, other_key = _photo(client, headers), _photo(client, other_headers)
    bucket.files |= {f"avatars/{user_id}0.webp": b"", f"avatars/1{user_id}.webp": b"", "images/idols/shown.webp": b""}
    kept = set(bucket.files) - {own_key}

    assert _pick(client, headers, IDOL).status_code == 200
    assert set(bucket.files) == kept
    assert _avatar_of(db_conn, user_id) == IDOL
    assert _avatar_of(db_conn, other_id) == other_key


@pytest.mark.parametrize("stored", [None, IDOL, "images/private.webp", "avatars-dev/1.webp", "avatars/../images/a.webp"])
def test_an_avatar_that_is_not_an_upload_is_never_deleted(client, db_conn, member, bucket, stored):
    user_id, headers = member("neverup")
    _store_avatar(db_conn, user_id, stored)
    bucket.files = {(stored or "x").lstrip("/"): b"", "images/a.webp": b"", "avatars/999.webp": b""}
    before = dict(bucket.files)

    assert _pick(client, headers, IDOL).status_code == 200
    assert bucket.files == before


def test_a_file_another_profile_uses_is_never_deleted(client, db_conn, member, bucket):
    user_id, headers = member("sharerone")
    other_id, _ = member("sharertwo")
    key = _photo(client, headers)
    _store_avatar(db_conn, other_id, key)

    assert _pick(client, headers, IDOL).status_code == 200
    assert key in bucket.files


def test_a_refused_or_failed_change_deletes_nothing(client, db_conn, member, bucket, monkeypatch):
    from repositories.user_repository import UserRepository

    user_id, headers = member("refused")
    key = _photo(client, headers)
    assert _pick(client, headers, "/images/idols/nobody.webp").status_code == 400

    def broken(*_args):
        raise RuntimeError("database down")

    monkeypatch.setattr(UserRepository, "update_avatar", broken)
    assert _pick(client, headers, IDOL).status_code == 500
    assert list(bucket.files) == [key]
    assert _avatar_of(db_conn, user_id) == key


@pytest.mark.parametrize("problem", ["unreachable", "refused"])
def test_the_idol_photo_is_saved_even_if_the_bucket_fails(client, db_conn, member, bucket, caplog, problem):
    user_id, headers = member("bucketout")
    key = _photo(client, headers)
    if problem == "unreachable":
        bucket.delete_error = ConnectionError("bucket down")
    else:
        bucket.delete_errors = [{"Key": key, "Code": "AccessDenied"}]

    assert _pick(client, headers, IDOL).status_code == 200
    assert _avatar_of(db_conn, user_id) == IDOL
    assert f"Could not delete the old avatar of user {user_id}" in caplog.text
    assert key not in caplog.text


def test_switching_to_an_idol_waits_for_an_upload_in_progress(app, client, db_conn, member, bucket):
    user_id, headers = member("crossing")
    _photo(client, headers)
    switch = threading.Thread(target=lambda: _pick(app.test_client(), headers, IDOL))
    save = bucket.put_object

    def slow_put(**file):
        switch.start()
        switch.join(0.5)
        assert switch.is_alive(), "the switch went ahead of the upload"
        save(**file)

    bucket.put_object = slow_put
    _photo(client, headers)
    switch.join(5)

    # The idol photo, chosen last, wins and no file is left behind.
    assert _avatar_of(db_conn, user_id) == IDOL
    assert bucket.files == {}


def test_a_photo_uploaded_right_after_the_switch_is_not_deleted(app, client, db_conn, member, bucket, monkeypatch):
    """The upload lands between saving the idol photo and deleting the old file, which has its name."""
    from services.avatar_service import AvatarService

    user_id, headers = member("changesmind")
    key = _photo(client, headers, "red")
    first = bucket.files[key]
    delete = AvatarService._delete_unused_upload

    def upload_then_delete(self, cursor, owner_id):
        _photo(app.test_client(), headers, "blue")
        delete(self, cursor, owner_id)

    monkeypatch.setattr(AvatarService, "_delete_unused_upload", upload_then_delete)
    assert _pick(client, headers, IDOL).status_code == 200
    assert _avatar_of(db_conn, user_id) == key
    assert bucket.files[key] != first


def test_an_upload_waits_for_a_delete_in_progress(app, client, db_conn, member, bucket):
    user_id, headers = member("overtaker")
    key = _photo(client, headers)
    upload = threading.Thread(target=lambda: _photo(app.test_client(), headers, "blue"))
    delete = bucket.delete_objects

    def slow_delete(**request):
        upload.start()
        upload.join(0.5)
        assert upload.is_alive(), "the upload went ahead of the delete"
        return delete(**request)

    bucket.delete_objects = slow_delete
    assert _pick(client, headers, IDOL).status_code == 200
    upload.join(5)
    assert _avatar_of(db_conn, user_id) == key
    assert list(bucket.files) == [key]
