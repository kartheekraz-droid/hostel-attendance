"""Synthetic demo data: one admin + N students + 14 days of past attendance."""
from __future__ import annotations

import random
from datetime import datetime, timedelta

from sqlalchemy.orm import Session

from . import clock
from .config import settings
from .models import Admin, Attendance, Student
from .security import hash_password

FIRST_NAMES = [
    "Aarav", "Vivaan", "Aditya", "Sai", "Arjun", "Reyansh", "Krishna", "Ishaan", "Rohan", "Karthik",
    "Ananya", "Diya", "Saanvi", "Aadhya", "Lakshmi", "Priya", "Sneha", "Kavya", "Meera", "Harini",
    "Rahul", "Vikram", "Nikhil", "Teja", "Manoj", "Divya", "Pooja", "Swathi", "Bhavana", "Keerthi",
]
LAST_NAMES = [
    "Reddy", "Sharma", "Rao", "Kumar", "Naidu", "Varma", "Iyer", "Patel", "Gupta", "Chowdary",
    "Nair", "Menon", "Singh", "Das", "Pillai", "Verma", "Joshi", "Mehta", "Bhat", "Yadav",
]
DEPARTMENTS = ["CSE", "ECE", "EEE", "MECH", "CIVIL", "IT", "AI&DS"]
CITIES = [
    ("Hyderabad", "Telangana", "500001"), ("Vijayawada", "Andhra Pradesh", "520001"),
    ("Visakhapatnam", "Andhra Pradesh", "530001"), ("Guntur", "Andhra Pradesh", "522001"),
    ("Chennai", "Tamil Nadu", "600001"), ("Bengaluru", "Karnataka", "560001"),
    ("Warangal", "Telangana", "506001"), ("Nellore", "Andhra Pradesh", "524001"),
    ("Tirupati", "Andhra Pradesh", "517501"), ("Kochi", "Kerala", "682001"),
]
STREETS = ["MG Road", "Gandhi Nagar", "Nehru Street", "Lake View Colony", "Temple Street", "Station Road"]


def _phone(rng: random.Random) -> str:
    return "+91" + str(rng.choice([6, 7, 8, 9])) + "".join(str(rng.randint(0, 9)) for _ in range(9))


def seed(db: Session, student_count: int | None = None, history_days: int = 14, rng_seed: int = 42) -> None:
    """Idempotent: does nothing if data already exists."""
    if db.query(Admin).count() == 0:
        db.add(Admin(username=settings.admin_username, full_name="Hostel Warden",
                     password_hash=hash_password(settings.admin_password)))
        db.commit()

    if db.query(Student).count() > 0:
        return

    rng = random.Random(rng_seed)
    count = student_count if student_count is not None else settings.seed_student_count
    # all demo students share the default password; hash once per student (unique salt)
    students: list[Student] = []
    for i in range(1, count + 1):
        year = (i - 1) % 4 + 1
        first, last = rng.choice(FIRST_NAMES), rng.choice(LAST_NAMES)
        city, state, pin = rng.choice(CITIES)
        batch = 2027 - year  # year of admission for the demo
        sid = f"{batch}HST{i:03d}"
        students.append(Student(
            student_id=sid,
            name=f"{first} {last}",
            year=year,
            department=rng.choice(DEPARTMENTS),
            room_number=f"{chr(64 + year)}-{rng.randint(1, 4)}{rng.randint(0, 2)}{rng.randint(1, 9)}",
            email=f"{first.lower()}.{last.lower()}{i}@students.example.edu",
            phone=_phone(rng),
            parent_name=f"{rng.choice(['Ramesh', 'Suresh', 'Venkat', 'Srinivas', 'Lakshmi', 'Padma'])} {last}",
            parent_phone=_phone(rng),
            address=f"{rng.randint(1, 99)}-{rng.randint(1, 30)}, {rng.choice(STREETS)}, {city}, {state} - {pin}",
            password_hash=hash_password(settings.default_student_password),
        ))
    db.add_all(students)
    db.commit()

    # Past attendance history (not including today)
    today = clock.today()
    for d in range(history_days, 0, -1):
        day = today - timedelta(days=d)
        for s in students:
            present = rng.random() < 0.87
            hh, mm = settings.attendance_start.hour, settings.attendance_start.minute
            marked = datetime(day.year, day.month, day.day, hh, mm, tzinfo=settings.tz) + timedelta(
                minutes=rng.randint(0, 55) if present else 60)
            db.add(Attendance(
                student_pk=s.id, date=day, status="present" if present else "absent",
                method="face" if present else "auto", marked_at=marked,
                latitude=settings.campus_latitude + rng.uniform(-0.0008, 0.0008) if present else None,
                longitude=settings.campus_longitude + rng.uniform(-0.0008, 0.0008) if present else None,
                distance_m=round(rng.uniform(5, 150), 1) if present else None,
                face_distance=round(rng.uniform(0.2, 0.42), 3) if present else None,
                note="" if present else "Did not scan during the attendance window",
            ))
    db.commit()
