import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="auth-page">
      <div className="auth-card">
        <h1>Page not found</h1>
        <Link to="/" className="btn btn-primary btn-block">
          Go home
        </Link>
      </div>
    </div>
  );
}
