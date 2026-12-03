# Hostel Face Attendance

Night-time hostel attendance with **face recognition + GPS geofence + time window**.

* Students log in with the ID/password the hostel office gives them, register their face once, and then
  **scan their face every night between 9:00 PM and 10:00 PM** from **within 200 m of the hostel block**.
  Outside that time or that area, marking attendance is impossible.
* Everyone who hasn't scanned by 10:00 PM is **automatically marked absent**; the student gets an email + SMS and
  the **parent gets an SMS**.
* Every student gets a **reminder email + SMS at 9:00 PM** and a **last-call reminder at 9:45 PM**.
* The **admin portal** shows every student's name, ID number, year, room, mobile, email, address and parent mobile;
  daily attendance, a 14-day trend, CSV export, manual overrides, face-registration review/reset and the
  notification log.

| Layer | Tech |
|---|---|
| Frontend (student + admin) | React 19 + TypeScript + Vite, face-api.js (in-browser face recognition) |
| Backend | Python, FastAPI, SQLAlchemy, APScheduler, SMTP email, Twilio SMS |
| Database | **PostgreSQL – Supabase or local** (SQLite for a quick offline demo) |

```
hostel-attendance/
├── backend/      FastAPI app (app/), tests (tests/), .env.example
├── frontend/     React + TypeScript app (src/)
└── database/     schema.sql + seed.sql – ready-made PostgreSQL database with demo data
```

---

## 1. Fill in your keys  ✍️

Everything you need to add is in **`backend/.env`**. A working copy already exists; anything still marked
`YOUR_...`, `TODO` or left empty is yours to fill in. `backend/.env.example` documents every setting.

| What | Setting(s) in `backend/.env` | Needed? |
|---|---|---|
| **Database URL** (Supabase / PostgreSQL) | `DATABASE_URL` | Yes for real use (defaults to a local SQLite file for the demo) |
| **Hostel block GPS position** | `CAMPUS_LATITUDE`, `CAMPUS_LONGITUDE`, `CAMPUS_NAME` | **Yes** – placeholders now |
| Geofence radius | `CAMPUS_RADIUS_METERS` (200) | Already set |
| Time window | `ATTENDANCE_START` (21:00), `ATTENDANCE_END` (22:00), `TIMEZONE` | Already set |
| **Email (SMTP)** | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD`, `SMTP_FROM` | Optional – without it emails are only logged |
| **SMS (Twilio)** | `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM_NUMBER` | Optional – without it SMS are only logged |
| Admin login | `ADMIN_USERNAME`, `ADMIN_PASSWORD` | Change before going live |
| JWT secret | `JWT_SECRET` | Already generated randomly |

Get the hostel's coordinates: open Google Maps, right-click the hostel block → click the coordinates to copy them.

Gmail SMTP: `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=587`, your Gmail address as username and a
[Google App Password](https://myaccount.google.com/apppasswords) as password.

Without email/SMS keys, everything still works: each message is written to the **Notifications** page with status
`simulated`, so you can demo the whole flow first.

---

## 2. Database

### Option A – Supabase (recommended)
1. Create a project at [supabase.com](https://supabase.com) (choose region *Mumbai / ap-south-1* for India).
2. **Project Settings → Database → Connection string → "Session pooler"**, copy the URI.
3. In `backend/.env` set (put your database password in, and add `+psycopg` after `postgresql`):
   ```
   DATABASE_URL=postgresql+psycopg://postgres.YOUR_PROJECT_REF:YOUR_DB_PASSWORD@aws-0-ap-south-1.pooler.supabase.com:5432/postgres
   ```
4. Start the backend: it **creates the tables and loads the demo data automatically**.
   (Or paste `database/schema.sql` and then `database/seed.sql` into the Supabase **SQL Editor** yourself.)

Row Level Security is switched on for all tables, so Supabase's public REST API (anon key) **cannot** read student
data; only this backend can.

### Option B – Local PostgreSQL
```bash
brew install postgresql@16 && brew services start postgresql@16
createdb hostel_attendance
# backend/.env
DATABASE_URL=postgresql+psycopg://YOUR_MAC_USERNAME@localhost:5432/hostel_attendance
```
Then start the backend (auto-creates + seeds), **or** load the ready-made data:
`psql hostel_attendance -f database/schema.sql -f database/seed.sql`

### Option C – no database server (quick demo)
`DATABASE_URL=sqlite:///./hostel_attendance.db` (the current default in `backend/.env`).

---

## 3. Run it

**Backend** (terminal 1):
```bash
cd backend
python3 -m venv .venv && source .venv/bin/activate     # first time only
pip install -r requirements.txt                         # first time only
uvicorn app.main:app --reload --port 8000
```
API docs: http://127.0.0.1:8000/docs

**Frontend** (terminal 2):
```bash
cd frontend
npm install        # first time only (also copies the face models into public/models)
npm run dev
```
Open **http://localhost:5173**

### Demo logins
| Portal | Username | Password |
|---|---|---|
| Admin | `admin` | `Admin@123` |
| Student | `2026HST001` … `2023HST040` (see Admin → Students) | `Student@123` |

The 40 demo students have synthetic names, phones, emails, addresses and parent numbers, plus 14 days of past
attendance. They have **no face registered**: each student registers on first login.

### Trying it outside 9–10 PM
The time window is enforced by the **server clock**. To test during the day, temporarily set e.g.
`ATTENDANCE_START=10:00` and `ATTENDANCE_END=18:00` in `backend/.env` and restart the backend. To test the geofence
from home, temporarily set `CAMPUS_LATITUDE/LONGITUDE` to your current location.

Note: if the backend starts after the window has closed, it immediately marks that day's absentees (catch-up), so
a fresh demo database started after 10 PM shows everyone absent for today.

### Using it on phones
Browsers only allow **camera and GPS on HTTPS** (or `localhost`). For phones on the campus network, either deploy
behind HTTPS (e.g. frontend on Vercel/Netlify + backend on Render/Railway, set `VITE_API_URL` and `CORS_ORIGINS`),
or expose your dev machine with an HTTPS tunnel such as `cloudflared tunnel --url http://localhost:5173`.

---

## 4. Tests / checks

```bash
cd backend && .venv/bin/python -m pytest              # 25 API + unit tests (SQLite)
TEST_DATABASE_URL=postgresql+psycopg://... .venv/bin/python -m pytest   # same suite on PostgreSQL – use an EMPTY test database, tables are dropped!

cd frontend
npm run typecheck && npm run lint && npm test && npm run build
```

What the backend tests cover: logins and role separation, the 9–10 PM window (10:00 PM itself is closed),
200 m geofence (incl. a ~222 m edge case), weak-GPS rejection, face match/mismatch, duplicate marks, auto-absent
at window end (idempotent), reminder/absence/parent notifications, admin CRUD + validation, manual overrides,
CSV export and dashboard numbers.

---

## How attendance is decided

When a student taps **Scan & mark present**, the **server** checks, in order:

1. **Time:** server clock inside `ATTENDANCE_START`–`ATTENDANCE_END` (the phone's clock is never trusted).
2. **Once per day:** not already marked.
3. **Face registered.**
4. **GPS accuracy** ≤ `MAX_GPS_ACCURACY_METERS` (100 m).
5. **Distance** to the hostel ≤ `CAMPUS_RADIUS_METERS` (200 m), computed on the server.
6. **Face match:** distance between the live face descriptor and the registered one ≤ `FACE_MATCH_THRESHOLD`.

The browser requires one face only, close to the camera, held steady for three consecutive frames.

### Known limits (be aware before relying on it)
* **Liveness:** face-api.js cannot reliably tell a real face from a good photo/video of it. Admins can review each
  student's registration photo (Students → student) and reset it.
* **GPS spoofing:** a determined student can fake GPS with developer tools/apps. The server enforces radius and
  accuracy, but location ultimately comes from the device.
* **Registration:** a student registers their own face on first login. If someone registers the wrong face, reset
  it from the admin portal. For stricter control, have students register in front of the warden.
