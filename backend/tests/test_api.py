from datetime import timedelta

from tests.conftest import ON_CAMPUS, face, login


# ------------------------------------------------------------------ auth
def test_health(client):
    assert client.get("/api/health").json() == {"status": "ok"}


def test_login_failures(client):
    assert client.post("/api/auth/admin/login", json={"username": "admin", "password": "nope"}).status_code == 401
    assert client.post("/api/auth/student/login", json={"username": "NOPE", "password": "x"}).status_code == 401


def test_role_separation(client, admin_h, student_h):
    assert client.get("/api/admin/students", headers=student_h).status_code == 403
    assert client.get("/api/student/me", headers=admin_h).status_code == 403
    assert client.get("/api/admin/students").status_code == 401
    assert client.get("/api/student/me", headers={"Authorization": "Bearer junk"}).status_code == 401


def test_student_login_case_insensitive(client, first_student):
    login(client, "student", first_student["student_id"].lower(), "Student@123")


# ------------------------------------------------------------------ seed data
def test_seed_data(client, admin_h):
    students = client.get("/api/admin/students", headers=admin_h).json()
    assert len(students) == 6
    s = students[0]
    for key in ("student_id", "name", "year", "phone", "email", "address", "parent_phone"):
        assert s[key]
    detail = client.get(f"/api/admin/students/{s['id']}", headers=admin_h).json()
    assert len(detail["attendance"]) == 14
    assert detail["present_days"] + detail["absent_days"] == 14


# ------------------------------------------------------------------ face + attendance flow
def test_full_flow(client, set_time, student_h):
    me = client.get("/api/student/me", headers=student_h).json()
    assert me["face_enrolled"] is False and me["today_status"] == "pending"
    assert me["window"]["start_label"] == "9:00 PM" and me["window"]["is_open"] is False

    r = client.post("/api/student/face/enroll", headers=student_h, json={"descriptor": face()})
    assert r.status_code == 200 and r.json()["face_enrolled"] is True
    # cannot overwrite enrolment
    assert client.post("/api/student/face/enroll", headers=student_h, json={"descriptor": face()}).status_code == 409

    body = {"descriptor": face(0.01), **ON_CAMPUS}
    # outside time window
    r = client.post("/api/student/attendance/mark", headers=student_h, json=body)
    assert r.status_code == 403 and "9:00 PM" in r.json()["detail"]

    set_time(21, 15)
    r = client.post("/api/student/attendance/mark", headers=student_h, json=body)
    assert r.status_code == 200, r.text
    assert r.json()["status"] == "present"
    # second time rejected
    assert client.post("/api/student/attendance/mark", headers=student_h, json=body).status_code == 409
    me = client.get("/api/student/me", headers=student_h).json()
    assert me["today_status"] == "present"


def test_mark_rejections(client, set_time, student_h):
    set_time(21, 30)
    body = {"descriptor": face(), **ON_CAMPUS}
    r = client.post("/api/student/attendance/mark", headers=student_h, json=body)
    assert r.status_code == 400  # face not registered
    client.post("/api/student/face/enroll", headers=student_h, json={"descriptor": face()})

    far = {**body, "latitude": 17.395}  # ~1.1 km away
    r = client.post("/api/student/attendance/mark", headers=student_h, json=far)
    assert r.status_code == 403 and "within 200 m" in r.json()["detail"]

    edge = {**body, "latitude": 17.3870}  # ~222 m away -> outside
    assert client.post("/api/student/attendance/mark", headers=student_h, json=edge).status_code == 403

    weak = {**body, "accuracy": 500}
    r = client.post("/api/student/attendance/mark", headers=student_h, json=weak)
    assert r.status_code == 403 and "GPS" in r.json()["detail"]

    other_face = {**body, "descriptor": face(0.2)}  # distance ~2.26
    r = client.post("/api/student/attendance/mark", headers=student_h, json=other_face)
    assert r.status_code == 403 and "did not match" in r.json()["detail"]

    bad = {**body, "descriptor": [0.1] * 10}
    assert client.post("/api/student/attendance/mark", headers=student_h, json=bad).status_code == 422

    # nothing recorded after all the failures
    assert client.get("/api/student/me", headers=student_h).json()["today_status"] == "pending"


def test_window_end_is_exclusive(client, set_time, student_h):
    client.post("/api/student/face/enroll", headers=student_h, json={"descriptor": face()})
    set_time(22, 0)
    r = client.post("/api/student/attendance/mark", headers=student_h, json={"descriptor": face(), **ON_CAMPUS})
    assert r.status_code == 403


# ------------------------------------------------------------------ finalize + notifications
def test_reminders_and_finalize(client, set_time, admin_h, student_h):
    client.post("/api/student/face/enroll", headers=student_h, json={"descriptor": face()})
    set_time(21, 5)
    client.post("/api/student/attendance/mark", headers=student_h, json={"descriptor": face(), **ON_CAMPUS})

    r = client.post("/api/admin/notifications/send-reminders", headers=admin_h).json()
    assert r["count"] == 5  # everyone except the student already present

    # cannot finalize while window open
    assert client.post("/api/admin/attendance/finalize", headers=admin_h).status_code == 400

    set_time(22, 1)
    r = client.post("/api/admin/attendance/finalize", headers=admin_h).json()
    assert r["count"] == 5
    # idempotent
    assert client.post("/api/admin/attendance/finalize", headers=admin_h).json()["count"] == 0

    rows = client.get("/api/admin/attendance", headers=admin_h).json()
    assert sum(r["status"] == "present" for r in rows) == 1
    assert sum(r["status"] == "absent" for r in rows) == 5

    logs = client.get("/api/admin/notifications", headers=admin_h).json()
    kinds = {(n["kind"], n["channel"]) for n in logs}
    assert {("reminder", "email"), ("reminder", "sms"), ("absent", "email"), ("absent", "sms"),
            ("absent_parent", "sms")} <= kinds
    assert all(n["status"] == "simulated" for n in logs)  # no API keys in tests
    assert len([n for n in logs if n["kind"] == "absent_parent"]) == 5


def test_pending_becomes_absent_after_window(client, set_time, student_h):
    set_time(22, 30)
    me = client.get("/api/student/me", headers=student_h).json()
    assert me["today_status"] == "absent"
    assert me["window"]["next_open"].startswith("2026-12-04T21:00")


def test_window_info_times(client, set_time, student_h):
    set_time(21, 10)
    w = client.get("/api/student/me", headers=student_h).json()["window"]
    assert w["is_open"] is True
    assert w["next_open"].startswith("2026-12-03T21:00") and w["next_close"].startswith("2026-12-03T22:00")


# ------------------------------------------------------------------ admin CRUD
NEW = {
    "student_id": "2026hst999", "name": "Test Student", "year": 1, "department": "CSE", "room_number": "A-101",
    "email": "Test@Example.edu", "phone": "+91 98765 43210", "parent_name": "Parent", "parent_phone": "9876501234",
    "address": "1-2, Some Street, City",
}


def test_admin_student_crud(client, admin_h):
    r = client.post("/api/admin/students", headers=admin_h, json={**NEW, "password": "pass1234"})
    assert r.status_code == 201, r.text
    s = r.json()
    assert s["student_id"] == "2026HST999" and s["email"] == "test@example.edu" and s["phone"] == "+919876543210"
    assert client.post("/api/admin/students", headers=admin_h, json=NEW).status_code == 409
    login(client, "student", "2026HST999", "pass1234")

    upd = {**NEW, "name": "Renamed", "year": 2}
    r = client.put(f"/api/admin/students/{s['id']}", headers=admin_h, json=upd)
    assert r.json()["name"] == "Renamed" and r.json()["year"] == 2

    assert client.get("/api/admin/students?search=renamed", headers=admin_h).json()[0]["id"] == s["id"]
    assert len(client.get("/api/admin/students?year=2", headers=admin_h).json()) >= 1

    client.post(f"/api/admin/students/{s['id']}/reset-password", headers=admin_h)
    login(client, "student", "2026HST999", "Student@123")

    assert client.delete(f"/api/admin/students/{s['id']}", headers=admin_h).status_code == 200
    assert client.get(f"/api/admin/students/{s['id']}", headers=admin_h).status_code == 404


def test_admin_validation(client, admin_h):
    bad = {**NEW, "email": "not-an-email"}
    assert client.post("/api/admin/students", headers=admin_h, json=bad).status_code == 422
    bad = {**NEW, "phone": "12"}
    assert client.post("/api/admin/students", headers=admin_h, json=bad).status_code == 422
    bad = {**NEW, "year": 9}
    assert client.post("/api/admin/students", headers=admin_h, json=bad).status_code == 422


def test_reset_face_and_manual_override(client, admin_h, student_h, first_student, set_time):
    client.post("/api/student/face/enroll", headers=student_h, json={"descriptor": face()})
    pk = first_student["id"]
    client.post(f"/api/admin/students/{pk}/reset-face", headers=admin_h)
    assert client.get("/api/student/me", headers=student_h).json()["face_enrolled"] is False

    r = client.put(f"/api/admin/attendance/{pk}", headers=admin_h, json={"status": "present", "note": "Medical"})
    assert r.status_code == 200 and r.json()["status"] == "present" and r.json()["method"] == "manual"
    tomorrow = "2026-12-04"
    r = client.put(f"/api/admin/attendance/{pk}?day={tomorrow}", headers=admin_h, json={"status": "present"})
    assert r.status_code == 400
    assert client.put(f"/api/admin/attendance/{pk}", headers=admin_h, json={"status": "maybe"}).status_code == 422


def test_dashboard_export_settings(client, admin_h):
    d = client.get("/api/admin/dashboard", headers=admin_h).json()
    assert d["total_students"] == 6 and d["pending"] == 6
    assert len(d["trend"]) == 14 and sum(x["present"] + x["absent"] for x in d["trend"]) == 6 * 13
    yesterday = client.get("/api/admin/dashboard?day=2026-12-02", headers=admin_h).json()
    assert yesterday["pending"] == 0 and yesterday["present"] + yesterday["absent"] == 6

    r = client.get("/api/admin/attendance/export?day=2026-12-02", headers=admin_h)
    assert r.status_code == 200 and r.headers["content-type"].startswith("text/csv")
    assert len(r.text.strip().splitlines()) == 7

    st = client.get("/api/admin/settings", headers=admin_h).json()
    assert st["campus"]["radius_meters"] == 200 and st["email_configured"] is False
