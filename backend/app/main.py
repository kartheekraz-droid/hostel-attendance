from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlalchemy.exc import OperationalError

from . import scheduler
from .config import settings
from .database import Base, SessionLocal, engine
from .routers import admin, auth, student
from .seed import seed

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
log = logging.getLogger("hostel")


def init_db() -> None:
    try:
        Base.metadata.create_all(engine)
    except OperationalError as exc:
        raise RuntimeError(
            "Could not connect to the database. Check DATABASE_URL in backend/.env "
            "(Supabase: use the Session pooler URI and your database password)."
        ) from exc
    if engine.dialect.name == "postgresql":
        # Supabase exposes every table in the "public" schema through its REST API.
        # Row Level Security with no policies blocks that API; this backend connects as the
        # table owner, which is not affected.
        with engine.begin() as conn:
            for table in Base.metadata.sorted_tables:
                conn.execute(text(f'ALTER TABLE "{table.name}" ENABLE ROW LEVEL SECURITY'))
    if settings.seed_demo_data:
        with SessionLocal() as db:
            seed(db)


@asynccontextmanager
async def lifespan(_: FastAPI):
    if settings.jwt_secret.startswith("change-me"):
        log.warning("JWT_SECRET is the default placeholder – set a real secret in backend/.env before going live!")
    init_db()
    if settings.enable_scheduler:
        scheduler.catch_up()
        scheduler.start()
    yield
    scheduler.shutdown()


app = FastAPI(title="Hostel Face Attendance API", version="1.0.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(auth.router)
app.include_router(student.router)
app.include_router(admin.router)


@app.get("/api/health")
def health() -> dict:
    return {"status": "ok"}
