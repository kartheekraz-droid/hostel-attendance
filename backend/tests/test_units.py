from datetime import time

import pytest

from app import clock, face
from app.geo import haversine_m
from app.security import hash_password, verify_password
from tests.conftest import at


def test_haversine_known_distance():
    # 0.001 deg latitude ~ 111 m
    d = haversine_m(17.385, 78.4867, 17.386, 78.4867)
    assert 110 < d < 112
    assert haversine_m(10, 10, 10, 10) == 0


def test_password_hashing():
    h = hash_password("secret123", iterations=1000)
    assert verify_password("secret123", h)
    assert not verify_password("wrong", h)
    assert not verify_password("secret123", "garbage")
    assert hash_password("x", 1000) != hash_password("x", 1000)  # salted


def test_descriptor_validation():
    assert len(face.validate_descriptor([0.1] * 128)) == 128
    for bad in ([0.1] * 127, [0.0] * 128, [float("nan")] + [0.1] * 127):
        with pytest.raises(ValueError):
            face.validate_descriptor(bad)
    assert face.euclidean_distance([0.0] * 128, [0.0] * 128) == 0
    assert face.load(face.dump([0.5] * 128)) == [0.5] * 128


@pytest.mark.parametrize("hh,mm,expected", [
    (20, 59, False), (21, 0, True), (21, 30, True), (21, 59, True), (22, 0, False), (9, 30, False),
])
def test_window(hh, mm, expected):
    assert clock.is_window_open(at(hh, mm)) is expected


def test_fmt_time():
    assert clock.fmt_time(time(21, 0)) == "9:00 PM"
