"""Application settings, loaded from environment variables / a .env file."""
from __future__ import annotations

import os
from dataclasses import dataclass, field
from datetime import time
from zoneinfo import ZoneInfo

from dotenv import load_dotenv

load_dotenv()


def _bool(name: str, default: bool) -> bool:
    raw = os.getenv(name)
    if raw is None or raw.strip() == "":
        return default
    return raw.strip().lower() in {"1", "true", "yes", "on"}


def _float(name: str, default: float) -> float:
    raw = os.getenv(name)
    return float(raw) if raw not in (None, "") else default


def _int(name: str, default: int) -> int:
    raw = os.getenv(name)
    return int(raw) if raw not in (None, "") else default


def _str(name: str, default: str) -> str:
    raw = os.getenv(name)
    return raw.strip() if raw not in (None, "") else default


def _parse_hhmm(value: str) -> time:
    hours, minutes = value.strip().split(":")
    return time(int(hours), int(minutes))


@dataclass
class Settings:
    jwt_secret: str = field(default_factory=lambda: _str("JWT_SECRET", "change-me-to-a-long-random-string"))
    jwt_expire_minutes: int = field(default_factory=lambda: _int("JWT_EXPIRE_MINUTES", 480))
    admin_username: str = field(default_factory=lambda: _str("ADMIN_USERNAME", "admin"))
    admin_password: str = field(default_factory=lambda: _str("ADMIN_PASSWORD", "Admin@123"))
    default_student_password: str = field(default_factory=lambda: _str("DEFAULT_STUDENT_PASSWORD", "Student@123"))

    database_url: str = field(default_factory=lambda: _str("DATABASE_URL", "sqlite:///./hostel_attendance.db"))

    timezone: str = field(default_factory=lambda: _str("TIMEZONE", "Asia/Kolkata"))
    attendance_start: time = field(default_factory=lambda: _parse_hhmm(_str("ATTENDANCE_START", "21:00")))
    attendance_end: time = field(default_factory=lambda: _parse_hhmm(_str("ATTENDANCE_END", "22:00")))

    campus_name: str = field(default_factory=lambda: _str("CAMPUS_NAME", "Main Hostel Block"))
    campus_latitude: float = field(default_factory=lambda: _float("CAMPUS_LATITUDE", 17.385))
    campus_longitude: float = field(default_factory=lambda: _float("CAMPUS_LONGITUDE", 78.4867))
    campus_radius_meters: float = field(default_factory=lambda: _float("CAMPUS_RADIUS_METERS", 200))
    max_gps_accuracy_meters: float = field(default_factory=lambda: _float("MAX_GPS_ACCURACY_METERS", 100))

    face_match_threshold: float = field(default_factory=lambda: _float("FACE_MATCH_THRESHOLD", 0.5))

    smtp_host: str = field(default_factory=lambda: _str("SMTP_HOST", ""))
    smtp_port: int = field(default_factory=lambda: _int("SMTP_PORT", 587))
    smtp_username: str = field(default_factory=lambda: _str("SMTP_USERNAME", ""))
    smtp_password: str = field(default_factory=lambda: _str("SMTP_PASSWORD", ""))
    smtp_from: str = field(default_factory=lambda: _str("SMTP_FROM", "Hostel Attendance <no-reply@example.edu>"))
    smtp_use_tls: bool = field(default_factory=lambda: _bool("SMTP_USE_TLS", True))

    twilio_account_sid: str = field(default_factory=lambda: _str("TWILIO_ACCOUNT_SID", ""))
    twilio_auth_token: str = field(default_factory=lambda: _str("TWILIO_AUTH_TOKEN", ""))
    twilio_from_number: str = field(default_factory=lambda: _str("TWILIO_FROM_NUMBER", ""))

    notify_parent_on_absence: bool = field(default_factory=lambda: _bool("NOTIFY_PARENT_ON_ABSENCE", True))
    enable_scheduler: bool = field(default_factory=lambda: _bool("ENABLE_SCHEDULER", True))

    cors_origins: list[str] = field(
        default_factory=lambda: [
            o.strip()
            for o in _str("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",")
            if o.strip()
        ]
    )

    seed_demo_data: bool = field(default_factory=lambda: _bool("SEED_DEMO_DATA", True))
    seed_student_count: int = field(default_factory=lambda: _int("SEED_STUDENT_COUNT", 40))

    @property
    def tz(self) -> ZoneInfo:
        return ZoneInfo(self.timezone)

    @property
    def email_configured(self) -> bool:
        return bool(self.smtp_host)

    @property
    def sms_configured(self) -> bool:
        return bool(self.twilio_account_sid and self.twilio_auth_token and self.twilio_from_number)


settings = Settings()
