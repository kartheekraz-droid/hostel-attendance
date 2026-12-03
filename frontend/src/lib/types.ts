export type Role = 'student' | 'admin';
export type DayStatus = 'present' | 'absent' | 'pending';

export interface WindowInfo {
  is_open: boolean;
  start: string;
  end: string;
  start_label: string;
  end_label: string;
  server_time: string;
  timezone: string;
  next_open: string;
  next_close: string;
}

export interface CampusInfo {
  name: string;
  latitude: number;
  longitude: number;
  radius_meters: number;
  max_accuracy_meters: number;
}

export interface AttendanceRecord {
  date: string;
  status: 'present' | 'absent';
  method: 'face' | 'auto' | 'manual';
  marked_at: string;
  distance_m: number | null;
  face_distance: number | null;
  note: string;
}

export interface StudentFields {
  student_id: string;
  name: string;
  year: number;
  department: string;
  room_number: string;
  email: string;
  phone: string;
  parent_name: string;
  parent_phone: string;
  address: string;
}

export interface Student extends StudentFields {
  id: number;
  face_enrolled: boolean;
  face_enrolled_at: string | null;
}

export interface StudentDetail extends Student {
  face_photo: string | null;
  attendance: AttendanceRecord[];
  present_days: number;
  absent_days: number;
}

export interface StudentMe extends Student {
  today_status: DayStatus;
  today_record: AttendanceRecord | null;
  window: WindowInfo;
  campus: CampusInfo;
  present_days: number;
  absent_days: number;
}

export interface MarkResult {
  status: 'present';
  message: string;
  distance_m: number;
  face_distance: number;
  marked_at: string;
}

export interface AttendanceRow {
  student_pk: number;
  student_id: string;
  name: string;
  year: number;
  room_number: string;
  phone: string;
  parent_phone: string;
  status: DayStatus;
  method: string | null;
  marked_at: string | null;
  distance_m: number | null;
  note: string;
}

export interface Dashboard {
  date: string;
  total_students: number;
  present: number;
  absent: number;
  pending: number;
  enrolled_faces: number;
  window: WindowInfo;
  trend: { date: string; present: number; absent: number }[];
  by_year: { year: number; total: number; present: number }[];
  recent: AttendanceRow[];
}

export interface NotificationLog {
  id: number;
  created_at: string;
  student_pk: number | null;
  kind: string;
  channel: 'email' | 'sms';
  recipient: string;
  status: 'sent' | 'simulated' | 'failed';
  detail: string;
}

export interface AppSettings {
  window: WindowInfo;
  campus: CampusInfo;
  face_match_threshold: number;
  email_configured: boolean;
  sms_configured: boolean;
  notify_parent_on_absence: boolean;
  scheduler_enabled: boolean;
  database: string;
}

export interface ActionResult {
  ok: boolean;
  count: number;
  message: string;
}

export interface TokenResponse {
  access_token: string;
  role: Role;
  name: string;
}
