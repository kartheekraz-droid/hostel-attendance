"""Business logic shared by the API routes and the scheduler."""
from __future__ import annotations

from datetime import date

from sqlalchemy.orm import Session

from . import clock
from .models import Attendance, Student
from .notifications import notify_absent, notify_reminder


def send_reminders(db: Session, day: date | None = None, final: bool = False) -> int:
    """Send the 'mark your attendance' reminder to every student not yet marked present."""
    day = day or clock.today()
    marked = {pk for (pk,) in db.query(Attendance.student_pk).filter(Attendance.date == day).all()}
    students = [s for s in db.query(Student).order_by(Student.student_id).all() if s.id not in marked]
    for s in students:
        notify_reminder(db, s, final=final)
    db.commit()
    return len(students)


def finalize_day(db: Session, day: date | None = None, notify: bool = True) -> int:
    """Mark every student without a record for `day` as absent. Safe to run more than once."""
    day = day or clock.today()
    marked = {pk for (pk,) in db.query(Attendance.student_pk).filter(Attendance.date == day).all()}
    absentees = [s for s in db.query(Student).order_by(Student.student_id).all() if s.id not in marked]
    now = clock.now()
    for s in absentees:
        db.add(Attendance(student_pk=s.id, date=day, status="absent", method="auto", marked_at=now,
                          note="Did not scan during the attendance window"))
    db.commit()
    if notify:
        day_text = day.strftime("%d %b %Y")
        for s in absentees:
            notify_absent(db, s, day_text)
        db.commit()
    return len(absentees)
