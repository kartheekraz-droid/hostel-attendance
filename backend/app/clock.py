"""Time helpers. All attendance logic goes through `now()` so tests can freeze time."""
from __future__ import annotations

from datetime import date, datetime, time

from .config import settings


def now() -> datetime:
    """Current time in the configured (hostel) timezone."""
    return datetime.now(settings.tz)


def today() -> date:
    return now().date()


def window_bounds(day: date) -> tuple[datetime, datetime]:
    start = datetime.combine(day, settings.attendance_start, tzinfo=settings.tz)
    end = datetime.combine(day, settings.attendance_end, tzinfo=settings.tz)
    return start, end


def is_window_open(moment: datetime | None = None) -> bool:
    moment = moment or now()
    start, end = window_bounds(moment.date())
    return start <= moment < end


def is_window_closed_for_day(day: date, moment: datetime | None = None) -> bool:
    """True once the attendance window of `day` has fully ended."""
    moment = moment or now()
    _, end = window_bounds(day)
    return moment >= end


def as_local(dt: datetime | None) -> datetime | None:
    """DB values may come back naive (SQLite) or in UTC (Postgres); normalise to hostel time."""
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=settings.tz)
    return dt.astimezone(settings.tz)


def fmt_time(t: time) -> str:
    return t.strftime("%I:%M %p").lstrip("0")
