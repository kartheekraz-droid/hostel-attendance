from __future__ import annotations

import re
from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator

PHONE_RE = re.compile(r"^\+?[0-9]{10,15}$")
EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
MAX_PHOTO_CHARS = 300_000  # ~220 KB JPEG data-URL


class LoginRequest(BaseModel):
    username: str = Field(min_length=1, max_length=64)
    password: str = Field(min_length=1, max_length=128)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    role: str
    name: str


def _check_photo(v: str | None) -> str | None:
    if v is None or v == "":
        return None
    if not v.startswith("data:image/") or len(v) > MAX_PHOTO_CHARS:
        raise ValueError("Photo must be a small image data-URL")
    return v


class FaceEnrollRequest(BaseModel):
    descriptor: list[float]
    photo: str | None = None

    _photo = field_validator("photo")(_check_photo)


class MarkAttendanceRequest(BaseModel):
    descriptor: list[float]
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)
    accuracy: float = Field(ge=0, le=100_000)


class WindowInfo(BaseModel):
    is_open: bool
    start: str  # "21:00"
    end: str
    start_label: str  # "9:00 PM"
    end_label: str
    server_time: datetime
    timezone: str
    next_open: datetime  # start of the current window if open, else of the next one
    next_close: datetime  # end of the current / next window


class CampusInfo(BaseModel):
    name: str
    latitude: float
    longitude: float
    radius_meters: float
    max_accuracy_meters: float


class AttendanceOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    date: date
    status: str
    method: str
    marked_at: datetime
    distance_m: float | None = None
    face_distance: float | None = None
    note: str = ""


class StudentBase(BaseModel):
    student_id: str = Field(min_length=3, max_length=32)
    name: str = Field(min_length=2, max_length=120)
    year: int = Field(ge=1, le=5)
    department: str = Field(default="", max_length=80)
    room_number: str = Field(default="", max_length=20)
    email: str = Field(max_length=160)
    phone: str
    parent_name: str = Field(default="", max_length=120)
    parent_phone: str
    address: str = Field(default="", max_length=500)

    @field_validator("student_id")
    @classmethod
    def _sid(cls, v: str) -> str:
        v = v.strip().upper()
        if not re.fullmatch(r"[A-Z0-9-]+", v):
            raise ValueError("Student ID may contain only letters, digits and '-'")
        return v

    @field_validator("email")
    @classmethod
    def _email(cls, v: str) -> str:
        v = v.strip().lower()
        if not EMAIL_RE.match(v):
            raise ValueError("Invalid email address")
        return v

    @field_validator("phone", "parent_phone")
    @classmethod
    def _phone(cls, v: str) -> str:
        v = re.sub(r"[\s-]", "", v)
        if not PHONE_RE.match(v):
            raise ValueError("Phone number must be 10–15 digits, optionally starting with +")
        return v


class StudentCreate(StudentBase):
    password: str | None = Field(default=None, min_length=6, max_length=128)


class StudentUpdate(StudentBase):
    pass


class StudentOut(StudentBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    face_enrolled: bool
    face_enrolled_at: datetime | None = None


class StudentDetail(StudentOut):
    face_photo: str | None = None
    attendance: list[AttendanceOut]
    present_days: int
    absent_days: int


class StudentMe(StudentOut):
    today_status: str  # present | absent | pending
    today_record: AttendanceOut | None = None
    window: WindowInfo
    campus: CampusInfo
    present_days: int
    absent_days: int


class MarkResult(BaseModel):
    status: str
    message: str
    distance_m: float
    face_distance: float
    marked_at: datetime


class AttendanceRow(BaseModel):
    student_pk: int
    student_id: str
    name: str
    year: int
    room_number: str
    phone: str
    parent_phone: str
    status: str  # present | absent | pending
    method: str | None = None
    marked_at: datetime | None = None
    distance_m: float | None = None
    note: str = ""


class ManualAttendance(BaseModel):
    status: str = Field(pattern="^(present|absent)$")
    note: str = Field(default="", max_length=255)


class DayStat(BaseModel):
    date: date
    present: int
    absent: int


class YearStat(BaseModel):
    year: int
    total: int
    present: int


class DashboardOut(BaseModel):
    date: date
    total_students: int
    present: int
    absent: int
    pending: int
    enrolled_faces: int
    window: WindowInfo
    trend: list[DayStat]
    by_year: list[YearStat]
    recent: list[AttendanceRow]


class NotificationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: datetime
    student_pk: int | None
    kind: str
    channel: str
    recipient: str
    status: str
    detail: str


class SettingsOut(BaseModel):
    window: WindowInfo
    campus: CampusInfo
    face_match_threshold: float
    email_configured: bool
    sms_configured: bool
    notify_parent_on_absence: bool
    scheduler_enabled: bool
    database: str


class ActionResult(BaseModel):
    ok: bool = True
    count: int = 0
    message: str = ""
