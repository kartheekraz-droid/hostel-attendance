import os
import tempfile
from datetime import datetime

# --- isolate tests from any real .env (no real DB, emails or SMS) ---
_tmp = tempfile.mkdtemp()
os.environ.update({
    # set TEST_DATABASE_URL to run the suite against PostgreSQL / a Supabase test project
    "DATABASE_URL": os.environ.get("TEST_DATABASE_URL") or f"sqlite:///{_tmp}/test.db",
    "ENABLE_SCHEDULER": "false",
    "SEED_DEMO_DATA": "true",
    "SEED_STUDENT_COUNT": "6",
    "SMTP_HOST": "",
    "TWILIO_ACCOUNT_SID": "",
    "TWILIO_AUTH_TOKEN": "",
    "TWILIO_FROM_NUMBER": "",
    "JWT_SECRET": "test-secret-test-secret-test-secret-123",
    "ADMIN_USERNAME": "admin",
    "ADMIN_PASSWORD": "Admin@123",
    "DEFAULT_STUDENT_PASSWORD": "Student@123",
    "TIMEZONE": "Asia/Kolkata",
    "ATTENDANCE_START": "21:00",
    "ATTENDANCE_END": "22:00",
    "CAMPUS_LATITUDE": "17.385",
    "CAMPUS_LONGITUDE": "78.4867",
    "CAMPUS_RADIUS_METERS": "200",
    "MAX_GPS_ACCURACY_METERS": "100",
    "FACE_MATCH_THRESHOLD": "0.5",
    "NOTIFY_PARENT_ON_ABSENCE": "true",
})

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app import clock  # noqa: E402
from app.config import settings  # noqa: E402
from app.database import Base, engine  # noqa: E402
from app.main import app  # noqa: E402

FIXED_DAY = (2026, 12, 3)


def at(hh: int, mm: int) -> datetime:
    return datetime(*FIXED_DAY, hh, mm, tzinfo=settings.tz)


@pytest.fixture
def set_time(monkeypatch):
    def _set(hh: int, mm: int = 0):
        monkeypatch.setattr(clock, "now", lambda: at(hh, mm))
    _set(12, 0)
    return _set


@pytest.fixture
def client(set_time):
    Base.metadata.drop_all(engine)
    with TestClient(app) as c:  # runs lifespan -> create tables + seed
        yield c


def login(c: TestClient, role: str, username: str, password: str) -> dict:
    r = c.post(f"/api/auth/{role}/login", json={"username": username, "password": password})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


@pytest.fixture
def admin_h(client):
    return login(client, "admin", "admin", "Admin@123")


@pytest.fixture
def first_student(client, admin_h):
    return client.get("/api/admin/students", headers=admin_h).json()[0]


@pytest.fixture
def student_h(client, first_student):
    return login(client, "student", first_student["student_id"], "Student@123")


def face(offset: float = 0.0) -> list[float]:
    return [((i % 7) - 3) / 10 + offset for i in range(128)]


ON_CAMPUS = {"latitude": 17.3851, "longitude": 78.4868, "accuracy": 15}
