import { Link } from 'react-router-dom';

export default function Landing() {
  return (
    <div className="landing">
      <header className="landing-head">
        <div className="brand">
          <img src="/favicon.svg" alt="" width={34} height={34} />
          <span>Hostel Attendance</span>
        </div>
      </header>
      <section className="hero">
        <h1>Face-verified hostel attendance</h1>
        <p>
          Students mark their night attendance with a quick face scan from inside the hostel block. GPS and time
          checks make sure it only works on campus, during the attendance window.
        </p>
        <div className="portal-cards">
          <Link to="/student/login" className="portal-card">
            <span className="portal-icon">🎓</span>
            <h2>Student Portal</h2>
            <p>Log in with your Student ID and scan your face to mark attendance.</p>
            <span className="btn btn-primary">Student login →</span>
          </Link>
          <Link to="/admin/login" className="portal-card">
            <span className="portal-icon">🛡️</span>
            <h2>Admin Portal</h2>
            <p>Wardens and hostel staff: view students, attendance, reports and notifications.</p>
            <span className="btn btn-dark">Admin login →</span>
          </Link>
        </div>
        <ul className="features">
          <li>
            <b>Face match</b> – every scan is compared with the student's registered face
          </li>
          <li>
            <b>Geofence</b> – only within the set radius of the hostel block
          </li>
          <li>
            <b>Time window</b> – scanning is open only during the nightly attendance window
          </li>
          <li>
            <b>Alerts</b> – email/SMS reminders and absence notifications to students and parents
          </li>
        </ul>
      </section>
    </div>
  );
}
