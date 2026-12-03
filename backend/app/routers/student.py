from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .. import clock, face
from ..config import settings
from ..database import get_db
from ..geo import haversine_m
from ..models import Attendance, Student
from ..schemas import AttendanceOut, FaceEnrollRequest, MarkAttendanceRequest, MarkResult, StudentMe
from ..security import current_student
from .common import attendance_out, campus_info, day_status, student_fields, window_info

router = APIRouter(prefix="/api/student", tags=["student"])


def _today_record(db: Session, student: Student) -> Attendance | None:
    return (
        db.query(Attendance)
        .filter(Attendance.student_pk == student.id, Attendance.date == clock.today())
        .first()
    )


@router.get("/me", response_model=StudentMe)
def me(student: Student = Depends(current_student), db: Session = Depends(get_db)) -> StudentMe:
    record = _today_record(db, student)
    present = db.query(Attendance).filter(Attendance.student_pk == student.id, Attendance.status == "present").count()
    absent = db.query(Attendance).filter(Attendance.student_pk == student.id, Attendance.status == "absent").count()
    return StudentMe(
        **student_fields(student),
        today_status=day_status(record, clock.today()),
        today_record=attendance_out(record) if record else None,
        window=window_info(),
        campus=campus_info(),
        present_days=present,
        absent_days=absent,
    )


@router.get("/attendance", response_model=list[AttendanceOut])
def history(student: Student = Depends(current_student), db: Session = Depends(get_db)) -> list[AttendanceOut]:
    rows = (
        db.query(Attendance).filter(Attendance.student_pk == student.id)
        .order_by(Attendance.date.desc()).limit(60).all()
    )
    return [attendance_out(a) for a in rows]


@router.post("/face/enroll", response_model=StudentMe)
def enroll_face(
    body: FaceEnrollRequest, student: Student = Depends(current_student), db: Session = Depends(get_db)
) -> StudentMe:
    if student.face_descriptor is not None:
        raise HTTPException(status.HTTP_409_CONFLICT,
                            "Your face is already registered. Ask the hostel admin to reset it if needed.")
    try:
        descriptor = face.validate_descriptor(body.descriptor)
    except ValueError as exc:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(exc))
    student.face_descriptor = face.dump(descriptor)
    student.face_photo = body.photo
    student.face_enrolled_at = clock.now()
    db.commit()
    return me(student, db)


@router.post("/attendance/mark", response_model=MarkResult)
def mark_attendance(
    body: MarkAttendanceRequest, student: Student = Depends(current_student), db: Session = Depends(get_db)
) -> MarkResult:
    # 1. Time window (server clock – the phone's clock is never trusted)
    if not clock.is_window_open():
        raise HTTPException(
            status.HTTP_403_FORBIDDEN,
            f"Attendance can only be marked between {clock.fmt_time(settings.attendance_start)} and "
            f"{clock.fmt_time(settings.attendance_end)}.",
        )
    # 2. Already marked today?
    if _today_record(db, student) is not None:
        raise HTTPException(status.HTTP_409_CONFLICT, "Your attendance for today is already recorded.")
    # 3. Face registered?
    if student.face_descriptor is None:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Register your face first.")
    # 4. Location
    if body.accuracy > settings.max_gps_accuracy_meters:
        raise HTTPException(
            status.HTTP_403_FORBIDDEN,
            f"GPS signal too weak (±{body.accuracy:.0f} m). Turn on precise location / step near a window and retry.",
        )
    distance = haversine_m(body.latitude, body.longitude, settings.campus_latitude, settings.campus_longitude)
    if distance > settings.campus_radius_meters:
        raise HTTPException(
            status.HTTP_403_FORBIDDEN,
            f"You are {distance:.0f} m away from {settings.campus_name}. "
            f"You must be within {settings.campus_radius_meters:.0f} m to mark attendance.",
        )
    # 5. Face match
    try:
        descriptor = face.validate_descriptor(body.descriptor)
    except ValueError as exc:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(exc))
    face_distance = face.euclidean_distance(descriptor, face.load(student.face_descriptor))
    if face_distance > settings.face_match_threshold:
        raise HTTPException(status.HTTP_403_FORBIDDEN,
                            "Face did not match your registered face. Face the camera in good light and try again.")

    now = clock.now()
    db.add(Attendance(
        student_pk=student.id, date=now.date(), status="present", method="face", marked_at=now,
        latitude=body.latitude, longitude=body.longitude, distance_m=round(distance, 1),
        face_distance=round(face_distance, 4),
    ))
    try:
        db.commit()
    except IntegrityError:  # double-tap race
        db.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, "Your attendance for today is already recorded.")
    return MarkResult(status="present", message="Attendance marked: PRESENT", distance_m=round(distance, 1),
                      face_distance=round(face_distance, 4), marked_at=now)
