"""Daily jobs: reminder at window start, last-call 15 min before end, absent marking at window end."""
from __future__ import annotations

import logging
from datetime import datetime, timedelta

from apscheduler.schedulers.background import BackgroundScheduler
from apscheduler.triggers.cron import CronTrigger

from . import clock
from .config import settings
from .database import SessionLocal
from .services import finalize_day, send_reminders

log = logging.getLogger("hostel.scheduler")
_scheduler: BackgroundScheduler | None = None


def _job_reminder(final: bool = False) -> None:
    with SessionLocal() as db:
        n = send_reminders(db, final=final)
        log.info("Sent %s reminders to %d students", "final" if final else "opening", n)


def _job_finalize() -> None:
    with SessionLocal() as db:
        n = finalize_day(db)
        log.info("Marked %d students absent for %s", n, clock.today())


def catch_up() -> None:
    """If the server was down when the window closed today, mark absentees now."""
    if clock.is_window_closed_for_day(clock.today()):
        _job_finalize()


def start() -> None:
    global _scheduler
    if _scheduler is not None:
        return
    tz = settings.tz
    start_t, end_t = settings.attendance_start, settings.attendance_end
    last_call = (datetime.combine(clock.today(), end_t) - timedelta(minutes=15)).time()

    sched = BackgroundScheduler(timezone=tz)
    sched.add_job(_job_reminder, CronTrigger(hour=start_t.hour, minute=start_t.minute, timezone=tz),
                  id="reminder", replace_existing=True, misfire_grace_time=600)
    if last_call > start_t:
        sched.add_job(_job_reminder, CronTrigger(hour=last_call.hour, minute=last_call.minute, timezone=tz),
                      kwargs={"final": True}, id="final_reminder", replace_existing=True, misfire_grace_time=300)
    sched.add_job(_job_finalize, CronTrigger(hour=end_t.hour, minute=end_t.minute, timezone=tz),
                  id="finalize", replace_existing=True, misfire_grace_time=3600)
    sched.start()
    _scheduler = sched
    log.info("Scheduler started: reminder %s, finalize %s (%s)", start_t, end_t, settings.timezone)


def shutdown() -> None:
    global _scheduler
    if _scheduler is not None:
        _scheduler.shutdown(wait=False)
        _scheduler = None
