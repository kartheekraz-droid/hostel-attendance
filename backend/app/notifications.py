"""Email (SMTP) and SMS (Twilio) sending.

If SMTP / Twilio credentials are not configured in .env, messages are NOT sent;
they are written to the notification log with status "simulated" so the whole
flow can be demonstrated without any API keys.
"""
from __future__ import annotations

import base64
import json
import logging
import smtplib
import ssl
import urllib.error
import urllib.parse
import urllib.request
from email.message import EmailMessage

from sqlalchemy.orm import Session

from . import clock
from .config import settings
from .models import NotificationLog, Student

log = logging.getLogger("hostel.notifications")


def send_email(to: str, subject: str, body: str) -> tuple[str, str]:
    """Returns (status, detail)."""
    if not settings.email_configured:
        log.info("[EMAIL simulated] to=%s subject=%s", to, subject)
        return "simulated", "SMTP not configured – email logged only"
    msg = EmailMessage()
    msg["From"] = settings.smtp_from
    msg["To"] = to
    msg["Subject"] = subject
    msg.set_content(body)
    try:
        with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=20) as smtp:
            if settings.smtp_use_tls:
                smtp.starttls(context=ssl.create_default_context())
            if settings.smtp_username:
                smtp.login(settings.smtp_username, settings.smtp_password)
            smtp.send_message(msg)
        return "sent", "Email delivered to SMTP server"
    except (smtplib.SMTPException, OSError) as exc:
        log.warning("Email to %s failed: %s", to, exc)
        return "failed", f"SMTP error: {exc}"


def send_sms(to: str, body: str) -> tuple[str, str]:
    """Returns (status, detail)."""
    if not settings.sms_configured:
        log.info("[SMS simulated] to=%s body=%s", to, body)
        return "simulated", "Twilio not configured – SMS logged only"
    url = f"https://api.twilio.com/2010-04-01/Accounts/{settings.twilio_account_sid}/Messages.json"
    data = urllib.parse.urlencode({"To": to, "From": settings.twilio_from_number, "Body": body}).encode()
    token = base64.b64encode(f"{settings.twilio_account_sid}:{settings.twilio_auth_token}".encode()).decode()
    req = urllib.request.Request(url, data=data, headers={"Authorization": f"Basic {token}"}, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=20) as resp:
            payload = json.loads(resp.read().decode() or "{}")
            return "sent", f"Twilio SID {payload.get('sid', '?')}"
    except urllib.error.HTTPError as exc:
        detail = exc.read().decode(errors="replace")[:300]
        log.warning("SMS to %s failed: %s", to, detail)
        return "failed", f"Twilio error {exc.code}: {detail}"
    except (urllib.error.URLError, OSError) as exc:
        log.warning("SMS to %s failed: %s", to, exc)
        return "failed", f"Network error: {exc}"


def _record(db: Session, student: Student | None, kind: str, channel: str, recipient: str, result: tuple[str, str]):
    status, detail = result
    db.add(
        NotificationLog(
            created_at=clock.now(),
            student_pk=student.id if student else None,
            kind=kind,
            channel=channel,
            recipient=recipient,
            status=status,
            detail=detail,
        )
    )


def _window_text() -> str:
    return f"{clock.fmt_time(settings.attendance_start)} – {clock.fmt_time(settings.attendance_end)}"


def notify_reminder(db: Session, student: Student, final: bool = False) -> None:
    subject = (
        "LAST CALL: hostel attendance closes soon" if final else "Reminder: mark your hostel attendance now"
    )
    body = (
        f"Hi {student.name},\n\n"
        f"Hostel attendance is open from {_window_text()} today.\n"
        f"Log in to the attendance portal and scan your face from inside {settings.campus_name} "
        f"(within {int(settings.campus_radius_meters)} m) to be marked present.\n\n"
        "If you do not scan before the window closes you will be marked ABSENT.\n\n"
        "– Hostel Office"
    )
    sms = ("LAST CALL! " if final else "") + (
        f"Hostel attendance is open {_window_text()}. Log in to the portal and scan your face "
        f"inside {settings.campus_name} to be marked present. – Hostel Office"
    )
    kind = "final_reminder" if final else "reminder"
    _record(db, student, kind, "email", student.email, send_email(student.email, subject, body))
    _record(db, student, kind, "sms", student.phone, send_sms(student.phone, sms))


def notify_absent(db: Session, student: Student, day_text: str) -> None:
    subject = f"Marked ABSENT for hostel attendance on {day_text}"
    body = (
        f"Hi {student.name},\n\n"
        f"You did not mark your hostel attendance between {_window_text()} on {day_text}, "
        "so you have been marked ABSENT.\n"
        "If you think this is a mistake please contact the hostel office.\n\n"
        "– Hostel Office"
    )
    sms = f"{student.name} ({student.student_id}) has been marked ABSENT for hostel attendance on {day_text}. – Hostel Office"
    _record(db, student, "absent", "email", student.email, send_email(student.email, subject, body))
    _record(db, student, "absent", "sms", student.phone, send_sms(student.phone, sms))
    if settings.notify_parent_on_absence and student.parent_phone:
        parent_sms = (
            f"Dear Parent, your ward {student.name} ({student.student_id}) was ABSENT at hostel "
            f"attendance on {day_text}. – Hostel Office"
        )
        _record(db, student, "absent_parent", "sms", student.parent_phone, send_sms(student.parent_phone, parent_sms))
