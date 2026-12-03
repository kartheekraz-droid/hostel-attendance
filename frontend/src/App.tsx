import type { ReactNode } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { Protected } from './components/Protected';
import { AdminShell, StudentShell } from './components/Shells';
import { AuthProvider } from './lib/auth';
import Landing from './pages/Landing';
import Login from './pages/Login';
import NotFound from './pages/NotFound';
import AdminAttendance from './pages/admin/AdminAttendance';
import AdminDashboard from './pages/admin/AdminDashboard';
import AdminNotifications from './pages/admin/AdminNotifications';
import AdminSettings from './pages/admin/AdminSettings';
import AdminStudentDetail from './pages/admin/AdminStudentDetail';
import AdminStudents from './pages/admin/AdminStudents';
import StudentEnroll from './pages/student/StudentEnroll';
import StudentHome from './pages/student/StudentHome';
import StudentScan from './pages/student/StudentScan';

const student = (el: ReactNode) => (
  <Protected role="student">
    <StudentShell>{el}</StudentShell>
  </Protected>
);
const admin = (el: ReactNode) => (
  <Protected role="admin">
    <AdminShell>{el}</AdminShell>
  </Protected>
);

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/student/login" element={<Login role="student" />} />
          <Route path="/student" element={student(<StudentHome />)} />
          <Route path="/student/enroll" element={student(<StudentEnroll />)} />
          <Route path="/student/scan" element={student(<StudentScan />)} />
          <Route path="/admin/login" element={<Login role="admin" />} />
          <Route path="/admin" element={admin(<AdminDashboard />)} />
          <Route path="/admin/students" element={admin(<AdminStudents />)} />
          <Route path="/admin/students/:id" element={admin(<AdminStudentDetail />)} />
          <Route path="/admin/attendance" element={admin(<AdminAttendance />)} />
          <Route path="/admin/notifications" element={admin(<AdminNotifications />)} />
          <Route path="/admin/settings" element={admin(<AdminSettings />)} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
