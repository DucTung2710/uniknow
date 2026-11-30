-- UniKnow PostgreSQL 16 Schema (Idempotent)

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  username TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL,
  grade INTEGER NOT NULL DEFAULT 10,
  school_name TEXT NOT NULL DEFAULT '',
  class_name TEXT NOT NULL DEFAULT '',
  textbook_set TEXT NOT NULL DEFAULT 'KNTT',
  selected_subjects JSONB NOT NULL DEFAULT '[]'::jsonb,
  elo_rating INTEGER NOT NULL DEFAULT 1000,
  xp_points INTEGER NOT NULL DEFAULT 0,
  streak_days INTEGER NOT NULL DEFAULT 0,
  trust_score INTEGER NOT NULL DEFAULT 100,
  calibration_matches_played INTEGER NOT NULL DEFAULT 0,
  is_ranked_eligible BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  is_banned BOOLEAN NOT NULL DEFAULT FALSE,
  ban_reason TEXT,
  is_immutable_root BOOLEAN NOT NULL DEFAULT FALSE,
  teacher_status TEXT,
  subject_mastery JSONB NOT NULL DEFAULT '{}'::jsonb,
  elo_history JSONB NOT NULL DEFAULT '[]'::jsonb,
  joined_classroom_codes JSONB NOT NULL DEFAULT '[]'::jsonb,
  payload JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_email ON users (email);
CREATE INDEX IF NOT EXISTS idx_users_role ON users (role);
CREATE INDEX IF NOT EXISTS idx_users_elo_rating ON users (elo_rating DESC);

CREATE TABLE IF NOT EXISTS subjects (
  id TEXT PRIMARY KEY,
  base_code TEXT,
  grade INTEGER,
  name TEXT NOT NULL,
  short_name TEXT NOT NULL,
  accent_color TEXT NOT NULL DEFAULT '#2563eb',
  icon_name TEXT NOT NULL DEFAULT 'BookOpen',
  is_mandatory BOOLEAN NOT NULL DEFAULT FALSE,
  is_graduation_exam_subject BOOLEAN NOT NULL DEFAULT FALSE,
  description TEXT NOT NULL DEFAULT '',
  chapters JSONB NOT NULL DEFAULT '[]'::jsonb,
  payload JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_subjects_grade ON subjects (grade);

CREATE TABLE IF NOT EXISTS questions (
  id TEXT PRIMARY KEY,
  subject_id TEXT NOT NULL,
  grade INTEGER,
  chapter_number INTEGER NOT NULL DEFAULT 1,
  topic_name TEXT NOT NULL DEFAULT '',
  ma_dang TEXT,
  bai_hoc TEXT,
  question_type TEXT NOT NULL,
  difficulty_tier INTEGER NOT NULL DEFAULT 1,
  estimated_seconds INTEGER NOT NULL DEFAULT 60,
  textbook_set TEXT NOT NULL DEFAULT 'ALL',
  is_parameterized BOOLEAN NOT NULL DEFAULT FALSE,
  content_template TEXT NOT NULL DEFAULT '',
  is_verified BOOLEAN NOT NULL DEFAULT FALSE,
  created_by_teacher_id TEXT,
  is_system_locked BOOLEAN NOT NULL DEFAULT FALSE,
  payload JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_questions_subject_grade ON questions (subject_id, grade);
CREATE INDEX IF NOT EXISTS idx_questions_type_tier ON questions (question_type, difficulty_tier);

CREATE TABLE IF NOT EXISTS classrooms (
  id TEXT PRIMARY KEY,
  invite_code TEXT NOT NULL UNIQUE,
  grade INTEGER,
  class_name TEXT NOT NULL,
  school_name TEXT NOT NULL DEFAULT '',
  academic_year TEXT NOT NULL DEFAULT '',
  textbook_set TEXT NOT NULL DEFAULT 'KNTT',
  primary_subject_id TEXT NOT NULL,
  teacher_id TEXT NOT NULL,
  teacher_full_name TEXT NOT NULL DEFAULT '',
  teacher_email TEXT NOT NULL DEFAULT '',
  auto_approve_join_requests BOOLEAN NOT NULL DEFAULT FALSE,
  payload JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_classrooms_teacher_id ON classrooms (teacher_id);
CREATE INDEX IF NOT EXISTS idx_classrooms_invite_code ON classrooms (invite_code);

CREATE TABLE IF NOT EXISTS classroom_members (
  classroom_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  username TEXT NOT NULL DEFAULT '',
  full_name TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  group_team_name TEXT NOT NULL DEFAULT '',
  roster_status TEXT NOT NULL DEFAULT 'ACTIVE',
  retake_tokens_granted INTEGER NOT NULL DEFAULT 0,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  payload JSONB NOT NULL,
  PRIMARY KEY (classroom_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_classroom_members_user_id ON classroom_members (user_id);

CREATE TABLE IF NOT EXISTS assignments (
  id TEXT PRIMARY KEY,
  classroom_id TEXT NOT NULL,
  exam_code TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  subject_id TEXT NOT NULL,
  chapter_number INTEGER NOT NULL DEFAULT 1,
  delivery_mode TEXT NOT NULL,
  duration_minutes INTEGER NOT NULL DEFAULT 0,
  due_date TIMESTAMPTZ,
  allow_late_submission BOOLEAN NOT NULL DEFAULT FALSE,
  strict_anti_cheat BOOLEAN NOT NULL DEFAULT FALSE,
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  payload JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_assignments_classroom_id ON assignments (classroom_id);
CREATE INDEX IF NOT EXISTS idx_assignments_exam_code ON assignments (exam_code);

CREATE TABLE IF NOT EXISTS submissions (
  id TEXT PRIMARY KEY,
  assignment_id TEXT NOT NULL,
  classroom_id TEXT NOT NULL,
  student_user_id TEXT NOT NULL,
  student_full_name TEXT NOT NULL DEFAULT '',
  student_email TEXT NOT NULL DEFAULT '',
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  is_late BOOLEAN NOT NULL DEFAULT FALSE,
  seed_signature_used TEXT NOT NULL DEFAULT '',
  integrity_status TEXT NOT NULL DEFAULT 'CLEAN',
  grading_status TEXT NOT NULL DEFAULT 'AUTO_GRADED',
  final_score_scale10 NUMERIC(5, 2) NOT NULL DEFAULT 0,
  xp_bonus_awarded INTEGER NOT NULL DEFAULT 0,
  payload JSONB NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_submissions_assignment_student ON submissions (assignment_id, student_user_id);
CREATE INDEX IF NOT EXISTS idx_submissions_classroom_id ON submissions (classroom_id);

CREATE TABLE IF NOT EXISTS exam_sessions (
  session_id TEXT PRIMARY KEY,
  user_id TEXT,
  subject_id TEXT,
  exam_mode TEXT,
  seed_signature TEXT,
  status TEXT NOT NULL DEFAULT 'ACTIVE',
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ,
  grace_expires_at TIMESTAMPTZ,
  submitted_at TIMESTAMPTZ,
  payload JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_exam_sessions_user_id ON exam_sessions (user_id);
CREATE INDEX IF NOT EXISTS idx_exam_sessions_expires_at ON exam_sessions (expires_at);

CREATE TABLE IF NOT EXISTS exam_attempts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  user_email TEXT NOT NULL DEFAULT '',
  subject_id TEXT NOT NULL,
  exam_title TEXT NOT NULL DEFAULT '',
  exam_mode TEXT NOT NULL,
  seed_signature TEXT NOT NULL DEFAULT '',
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  submitted_at TIMESTAMPTZ,
  score_scale10 NUMERIC(5, 2) NOT NULL DEFAULT 0,
  elo_delta INTEGER NOT NULL DEFAULT 0,
  xp_earned INTEGER NOT NULL DEFAULT 0,
  integrity_status TEXT NOT NULL DEFAULT 'CLEAN',
  is_sandbox BOOLEAN NOT NULL DEFAULT FALSE,
  payload JSONB NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_exam_attempts_user_submitted ON exam_attempts (user_id, submitted_at DESC);
CREATE INDEX IF NOT EXISTS idx_exam_attempts_subject_id ON exam_attempts (subject_id);

CREATE TABLE IF NOT EXISTS ai_explanation_cache (
  question_id TEXT NOT NULL,
  selected_option TEXT NOT NULL,
  explanation_markdown TEXT NOT NULL,
  model_name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (question_id, selected_option)
);

CREATE TABLE IF NOT EXISTS chat_rooms (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  group_type TEXT,
  name TEXT NOT NULL,
  description TEXT,
  owner_id TEXT NOT NULL,
  announcement_only BOOLEAN NOT NULL DEFAULT FALSE,
  announcement_mode BOOLEAN NOT NULL DEFAULT FALSE,
  quiet_hours JSONB,
  pinned_message_id TEXT,
  payload JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_chat_rooms_owner_id ON chat_rooms (owner_id);

CREATE TABLE IF NOT EXISTS chat_room_members (
  room_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  last_read_sequence BIGINT NOT NULL DEFAULT 0,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (room_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_chat_room_members_user_id ON chat_room_members (user_id);

CREATE TABLE IF NOT EXISTS chat_messages (
  id TEXT PRIMARY KEY,
  room_id TEXT NOT NULL,
  sender_id TEXT NOT NULL,
  sender_name TEXT,
  sender_role TEXT,
  text TEXT NOT NULL DEFAULT '',
  attachment_id TEXT,
  attachment JSONB,
  reply_to JSONB,
  reactions JSONB NOT NULL DEFAULT '{}'::jsonb,
  sequence BIGINT NOT NULL,
  is_edited BOOLEAN NOT NULL DEFAULT FALSE,
  edited_at TIMESTAMPTZ,
  removed_at TIMESTAMPTZ,
  removed_by TEXT,
  removed_by_role TEXT,
  payload JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_chat_messages_room_seq ON chat_messages (room_id, sequence);
CREATE INDEX IF NOT EXISTS idx_chat_messages_sender_id ON chat_messages (sender_id);

CREATE TABLE IF NOT EXISTS chat_reports (
  id TEXT PRIMARY KEY,
  room_id TEXT NOT NULL,
  message_id TEXT NOT NULL,
  reporter_id TEXT NOT NULL,
  reporter_name TEXT,
  reason TEXT NOT NULL,
  payload JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_chat_reports_room_id ON chat_reports (room_id);
CREATE INDEX IF NOT EXISTS idx_chat_reports_message_id ON chat_reports (message_id);

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  actor_email TEXT NOT NULL,
  action_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  before_value TEXT NOT NULL DEFAULT '',
  after_value TEXT NOT NULL DEFAULT '',
  timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  payload JSONB NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_timestamp ON audit_logs (timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action_type ON audit_logs (action_type);

CREATE TABLE IF NOT EXISTS appeals (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  user_email TEXT NOT NULL DEFAULT '',
  attempt_id TEXT,
  question_id TEXT,
  appeal_type TEXT NOT NULL,
  student_reason TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'PENDING',
  resolved_by TEXT,
  admin_response TEXT,
  elo_restored INTEGER,
  payload JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_appeals_user_status ON appeals (user_id, status);

CREATE TABLE IF NOT EXISTS feedback_items (
  id TEXT PRIMARY KEY,
  author_id TEXT NOT NULL,
  author_name TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL,
  subject_id TEXT,
  rating INTEGER NOT NULL DEFAULT 5,
  mood_tag TEXT NOT NULL DEFAULT 'NEUTRAL',
  title TEXT NOT NULL DEFAULT '',
  content TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'NEW',
  is_pinned BOOLEAN NOT NULL DEFAULT FALSE,
  payload JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_feedback_items_status_created ON feedback_items (status, created_at DESC);

CREATE TABLE IF NOT EXISTS system_settings (
  id TEXT PRIMARY KEY,
  maintenance_mode BOOLEAN NOT NULL DEFAULT FALSE,
  default_exam_duration_minutes INTEGER NOT NULL DEFAULT 15,
  default_exam_question_count INTEGER NOT NULL DEFAULT 5,
  payload JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_by TEXT
);

CREATE TABLE IF NOT EXISTS kv_snapshots (
  key TEXT PRIMARY KEY,
  payload JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
