from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Admin, Student
from ..schemas import LoginRequest, TokenResponse
from ..security import create_token, verify_password

router = APIRouter(prefix="/api/auth", tags=["auth"])

_BAD = HTTPException(status.HTTP_401_UNAUTHORIZED, "Incorrect ID or password")


@router.post("/student/login", response_model=TokenResponse)
def student_login(body: LoginRequest, db: Session = Depends(get_db)) -> TokenResponse:
    student = db.query(Student).filter(Student.student_id == body.username.strip().upper()).first()
    if student is None or not verify_password(body.password, student.password_hash):
        raise _BAD
    return TokenResponse(access_token=create_token(student.student_id, "student"), role="student", name=student.name)


@router.post("/admin/login", response_model=TokenResponse)
def admin_login(body: LoginRequest, db: Session = Depends(get_db)) -> TokenResponse:
    admin = db.query(Admin).filter(Admin.username == body.username.strip()).first()
    if admin is None or not verify_password(body.password, admin.password_hash):
        raise _BAD
    return TokenResponse(access_token=create_token(admin.username, "admin"), role="admin", name=admin.full_name)
