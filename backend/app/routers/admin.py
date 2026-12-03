from __future__ import annotations

import csv
import io
from datetime import date, timedelta

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from .. import clock
from ..config import settings
from ..database import get_db
from ..models import Admin, Attendance, NotificationLog, Student
from ..schemas import (
    ActionResult, AttendanceRow, DashboardOut, DayStat, ManualAttendance, NotificationOut, SettingsOut,
    StudentCreate, StudentDetail, StudentOut, StudentUpdate, YearStat,
)
from ..security import current_admin, hash_password
from ..services import finalize_day, send_reminders
from .common import attendance_out, campus_info, day_status, student_fields, student_out, window_info

router = APIRouter(prefix="/api/admin", tags=["admin"], dependencies=[Depends(current_admin)])


def _get_student(db: Session, pk: int) -> Student:
    s = db.get(Student, pk)
    if s is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Student not found")
    return s


def _rows_for_day(db: Session, day: date, year: int | None = None) -> list[AttendanceRow]:
    q = db.query(Student)
    if year:
        q = q.filter(Student.year == year)
    students = q.order_by(Student.year, Student.student_id).all()
    records = {a.student_pk: a for a in db.query(Attendance).filter(Attendance.date == day).all()}
    rows = []
    for s in students:
        a = records.get(s.id)
        rows.append(AttendanceRow(
            student_pk=s.id, student_id=s.student_id, name=s.name, year=s.year, room_number=s.room_number,
            phone=s.phone, parent_phone=s.parent_phone, status=day_status(a, day),
            method=a.method if a else None, marked_at=clock.as_local(a.marked_at) if a else None,
            distance_m=a.distance_m if a else None, note=a.note if a else "",
        ))
    return rows


# ---------------------------------------------------------------- dashboard
@router.get("/dashboard", response_model=DashboardOut)
def dashboard(day: date | None = None, db: Session = Depends(get_db)) -> DashboardOut:
    day = day or clock.today()
    rows = _rows_for_day(db, day)
    counts = {"present": 0, "absent": 0, "pending": 0}
    by_year: dict[int, list[int]] = {}
    for r in rows:
        counts[r.status] += 1
        tot = by_year.setdefault(r.year, [0, 0])
        tot[0] += 1
        tot[1] += r.status == "present"

    start = day - timedelta(days=13)
    agg = (
        db.query(Attendance.date, Attendance.status, func.count())
        .filter(Attendance.date >= start, Attendance.date <= day)
        .group_by(Attendance.date, Attendance.status).all()
    )
    trend_map: dict[date, list[int]] = {start + timedelta(days=i): [0, 0] for i in range(14)}
    for d, st, n in agg:
        if d in trend_map:
            trend_map[d][0 if st == "present" else 1] += n
    recent = sorted([r for r in rows if r.status == "present" and r.marked_at],
                    key=lambda r: r.marked_at, reverse=True)[:8]
    return DashboardOut(
        date=day, total_students=len(rows), present=counts["present"], absent=counts["absent"],
        pending=counts["pending"],
        enrolled_faces=db.query(Student).filter(Student.face_descriptor.is_not(None)).count(),
        window=window_info(),
        trend=[DayStat(date=d, present=v[0], absent=v[1]) for d, v in trend_map.items()],
        by_year=[YearStat(year=y, total=v[0], present=v[1]) for y, v in sorted(by_year.items())],
        recent=recent,
    )


# ---------------------------------------------------------------- students
@router.get("/students", response_model=list[StudentOut])
def list_students(
    search: str = "", year: int | None = None, db: Session = Depends(get_db)
) -> list[StudentOut]:
    q = db.query(Student)
    if year:
        q = q.filter(Student.year == year)
    if search.strip():
        like = f"%{search.strip()}%"
        q = q.filter(or_(Student.name.ilike(like), Student.student_id.ilike(like), Student.phone.ilike(like),
                         Student.email.ilike(like), Student.room_number.ilike(like)))
    return [student_out(s) for s in q.order_by(Student.year, Student.student_id).all()]


@router.post("/students", response_model=StudentOut, status_code=status.HTTP_201_CREATED)
def create_student(body: StudentCreate, db: Session = Depends(get_db)) -> StudentOut:
    if db.query(Student).filter(Student.student_id == body.student_id).first():
        raise HTTPException(status.HTTP_409_CONFLICT, f"Student ID {body.student_id} already exists")
    data = body.model_dump(exclude={"password"})
    s = Student(**data, password_hash=hash_password(body.password or settings.default_student_password))
    db.add(s)
    db.commit()
    return student_out(s)


@router.get("/students/{pk}", response_model=StudentDetail)
def get_student(pk: int, db: Session = Depends(get_db)) -> StudentDetail:
    s = _get_student(db, pk)
    records = db.query(Attendance).filter(Attendance.student_pk == s.id).order_by(Attendance.date.desc()).all()
    return StudentDetail(
        **student_fields(s), face_photo=s.face_photo, attendance=[attendance_out(a) for a in records],
        present_days=sum(a.status == "present" for a in records),
        absent_days=sum(a.status == "absent" for a in records),
    )


@router.put("/students/{pk}", response_model=StudentOut)
def update_student(pk: int, body: StudentUpdate, db: Session = Depends(get_db)) -> StudentOut:
    s = _get_student(db, pk)
    clash = db.query(Student).filter(Student.student_id == body.student_id, Student.id != pk).first()
    if clash:
        raise HTTPException(status.HTTP_409_CONFLICT, f"Student ID {body.student_id} already exists")
    for k, v in body.model_dump().items():
        setattr(s, k, v)
    db.commit()
    return student_out(s)


@router.delete("/students/{pk}", response_model=ActionResult)
def delete_student(pk: int, db: Session = Depends(get_db)) -> ActionResult:
    s = _get_student(db, pk)
    db.delete(s)
    db.commit()
    return ActionResult(message="Student deleted")


@router.post("/students/{pk}/reset-face", response_model=ActionResult)
def reset_face(pk: int, db: Session = Depends(get_db)) -> ActionResult:
    s = _get_student(db, pk)
    s.face_descriptor = None
    s.face_photo = None
    s.face_enrolled_at = None
    db.commit()
    return ActionResult(message="Face registration cleared; the student can register again")


@router.post("/students/{pk}/reset-password", response_model=ActionResult)
def reset_password(pk: int, db: Session = Depends(get_db)) -> ActionResult:
    s = _get_student(db, pk)
    s.password_hash = hash_password(settings.default_student_password)
    db.commit()
    return ActionResult(message="Password reset to the default student password")


# ---------------------------------------------------------------- attendance
@router.get("/attendance", response_model=list[AttendanceRow])
def attendance_for_day(day: date | None = None, year: int | None = None,
                       db: Session = Depends(get_db)) -> list[AttendanceRow]:
    return _rows_for_day(db, day or clock.today(), year)


@router.put("/attendance/{pk}", response_model=AttendanceRow)
def set_attendance(pk: int, body: ManualAttendance, day: date | None = None,
                   db: Session = Depends(get_db), admin: Admin = Depends(current_admin)) -> AttendanceRow:
    day = day or clock.today()
    if day > clock.today():
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Cannot set attendance for a future date")
    s = _get_student(db, pk)
    a = db.query(Attendance).filter(Attendance.student_pk == s.id, Attendance.date == day).first()
    note = body.note or f"Set manually by {admin.username}"
    if a is None:
        a = Attendance(student_pk=s.id, date=day, status=body.status, method="manual",
                       marked_at=clock.now(), note=note)
        db.add(a)
    else:
        a.status, a.method, a.note, a.marked_at = body.status, "manual", note, clock.now()
    db.commit()
    return next(r for r in _rows_for_day(db, day) if r.student_pk == s.id)


@router.get("/attendance/export")
def export_csv(day: date | None = None, db: Session = Depends(get_db)) -> Response:
    day = day or clock.today()
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(["Student ID", "Name", "Year", "Room", "Phone", "Parent Phone", "Status", "Method", "Marked At",
                "Distance (m)", "Note"])
    for r in _rows_for_day(db, day):
        w.writerow([r.student_id, r.name, r.year, r.room_number, r.phone, r.parent_phone, r.status.upper(),
                    r.method or "", r.marked_at.strftime("%Y-%m-%d %H:%M") if r.marked_at else "",
                    r.distance_m if r.distance_m is not None else "", r.note])
    return Response(buf.getvalue(), media_type="text/csv",
                    headers={"Content-Disposition": f'attachment; filename="attendance-{day.isoformat()}.csv"'})


@router.post("/attendance/finalize", response_model=ActionResult)
def finalize(day: date | None = None, db: Session = Depends(get_db)) -> ActionResult:
    day = day or clock.today()
    if not clock.is_window_closed_for_day(day):
        raise HTTPException(status.HTTP_400_BAD_REQUEST,
                            "The attendance window for this day has not closed yet")
    n = finalize_day(db, day)
    return ActionResult(count=n, message=f"{n} student(s) marked absent and notified")


# ---------------------------------------------------------------- notifications
@router.get("/notifications", response_model=list[NotificationOut])
def notifications(limit: int = Query(200, ge=1, le=1000), db: Session = Depends(get_db)) -> list[NotificationOut]:
    rows = db.query(NotificationLog).order_by(NotificationLog.id.desc()).limit(limit).all()
    out = []
    for n in rows:
        item = NotificationOut.model_validate(n)
        item.created_at = clock.as_local(n.created_at)
        out.append(item)
    return out


@router.post("/notifications/send-reminders", response_model=ActionResult)
def trigger_reminders(db: Session = Depends(get_db)) -> ActionResult:
    n = send_reminders(db)
    return ActionResult(count=n, message=f"Reminder sent to {n} student(s) who have not marked attendance today")


# ---------------------------------------------------------------- settings
@router.get("/settings", response_model=SettingsOut)
def get_settings() -> SettingsOut:
    url = settings.database_url
    kind = "SQLite (local file)" if url.startswith("sqlite") else (
        "Supabase PostgreSQL" if "supabase" in url else "PostgreSQL")
    return SettingsOut(
        window=window_info(), campus=campus_info(), face_match_threshold=settings.face_match_threshold,
        email_configured=settings.email_configured, sms_configured=settings.sms_configured,
        notify_parent_on_absence=settings.notify_parent_on_absence, scheduler_enabled=settings.enable_scheduler,
        database=kind,
    )
