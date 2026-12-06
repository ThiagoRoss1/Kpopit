"""Avatar uploads: allowed formats only, the size read from the header before decoding, a 5 MB
body cap, and normal avatars converted exactly as before."""

import io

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
    monkeypatch.setattr(r2.R2Client, "__init__", lambda self: None)
    monkeypatch.setattr(r2.R2Client, "upload_file", lambda self, user_id, data: stored.append(data) or f"avatars/{user_id}.webp")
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
