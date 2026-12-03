from __future__ import annotations

from datetime import date, timedelta

from sqlalchemy.orm import Session

from .. import clock
from ..config import settings
from ..models import Attendance, Student
from ..schemas import AttendanceOut, CampusInfo, StudentOut, WindowInfo


def window_info() -> WindowInfo:
    now = clock.now()
    start, end = clock.window_bounds(now.date())
    if now >= end:
        start, end = clock.window_bounds(now.date() + timedelta(days=1))
    return WindowInfo(
        is_open=clock.is_window_open(now),
        next_open=start,
        next_close=end,
        start=settings.attendance_start.strftime("%H:%M"),
        end=settings.attendance_end.strftime("%H:%M"),
        start_label=clock.fmt_time(settings.attendance_start),
        end_label=clock.fmt_time(settings.attendance_end),
        server_time=now,
        timezone=settings.timezone,
    )


def campus_info() -> CampusInfo:
    return CampusInfo(
        name=settings.campus_name,
        latitude=settings.campus_latitude,
        longitude=settings.campus_longitude,
        radius_meters=settings.campus_radius_meters,
        max_accuracy_meters=settings.max_gps_accuracy_meters,
    )


def attendance_out(a: Attendance) -> AttendanceOut:
    return AttendanceOut(
        date=a.date, status=a.status, method=a.method, marked_at=clock.as_local(a.marked_at),
        distance_m=a.distance_m, face_distance=a.face_distance, note=a.note or "",
    )


def student_fields(s: Student) -> dict:
    return dict(
        id=s.id, student_id=s.student_id, name=s.name, year=s.year, department=s.department,
        room_number=s.room_number, email=s.email, phone=s.phone, parent_name=s.parent_name,
        parent_phone=s.parent_phone, address=s.address, face_enrolled=s.face_descriptor is not None,
        face_enrolled_at=clock.as_local(s.face_enrolled_at),
    )


def student_out(s: Student) -> StudentOut:
    return StudentOut(**student_fields(s))


def day_status(record: Attendance | None, day: date) -> str:
    if record is not None:
        return record.status
    return "absent" if clock.is_window_closed_for_day(day) else "pending"
