-- SLT GEOLOGY CLASS PORTAL (EKSU, NIGERIA)
-- PostgreSQL Schema for Supabase

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Official Students (populated only by Governor Excel/CSV/PDF uploads or manual entry)
CREATE TABLE IF NOT EXISTS official_students (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  matric_number TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  avatar_path TEXT,
  password_hash TEXT,
  is_activated BOOLEAN NOT NULL DEFAULT FALSE,
  payment_status TEXT NOT NULL DEFAULT 'DEBTOR' CHECK (payment_status IN ('DEBTOR', 'PENDING', 'PAID')),
  unique_id_code TEXT UNIQUE,
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_official_students_matric ON official_students (LOWER(matric_number));
CREATE INDEX IF NOT EXISTS idx_official_students_name ON official_students (LOWER(full_name));
CREATE INDEX IF NOT EXISTS idx_official_students_status ON official_students (payment_status);

-- 2. Administrators (Master Governor: akinsurojujohnson54@gmail.com + optional restricted assistants)
CREATE TABLE IF NOT EXISTS admins (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL DEFAULT 'Class Governor',
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('GOVERNOR', 'ASSISTANT')),
  permissions JSONB NOT NULL DEFAULT '{"can_approve_payments": true, "can_manage_lectures": true, "can_manage_students": false, "can_export_data": false}'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Payment Submissions (₦1,020 Class Dues)
CREATE TABLE IF NOT EXISTS payment_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES official_students(id) ON DELETE CASCADE,
  amount INTEGER NOT NULL DEFAULT 1020,
  receipt_path TEXT NOT NULL,
  receipt_mime TEXT NOT NULL DEFAULT 'image/jpeg',
  sender_name TEXT NOT NULL,
  transfer_reference TEXT,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
  rejection_reason TEXT,
  reviewed_by UUID REFERENCES admins(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_payment_submissions_student ON payment_submissions (student_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_payment_submissions_status ON payment_submissions (status);

-- 4. WhatsApp-Style Lecture Announcements (Daily 8:00 PM WAT = 19:00 UTC auto-publish)
CREATE TABLE IF NOT EXISTS lecture_announcements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  courses JSONB NOT NULL DEFAULT '[]'::jsonb,
  notes TEXT,
  status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'SCHEDULED', 'PUBLISHED', 'ARCHIVED')),
  scheduled_for TIMESTAMPTZ,
  published_at TIMESTAMPTZ,
  created_by UUID REFERENCES admins(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_lecture_announcements_status ON lecture_announcements (status, scheduled_for);

-- 5. Portal Settings (editable from Governor Portal without code changes)
CREATE TABLE IF NOT EXISTS portal_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Audit Logs
CREATE TABLE IF NOT EXISTS audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_type TEXT NOT NULL CHECK (actor_type IN ('GOVERNOR', 'ASSISTANT', 'STUDENT', 'SYSTEM')),
  actor_id TEXT,
  actor_label TEXT NOT NULL,
  action TEXT NOT NULL,
  target_id TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Default Official Portal Settings
INSERT INTO portal_settings (key, value)
VALUES (
  'official_config',
  '{
    "portalName": "SLT GEOLOGY CLASS PORTAL",
    "institution": "EKITI STATE UNIVERSITY (EKSU), NIGERIA",
    "option": "GEOLOGY",
    "duesAmount": 1020,
    "bankName": "Moniepoint",
    "accountNumber": "7062335627",
    "accountName": "Akinsuroju Johnson Pelumi",
    "governorPhone": "08051250703",
    "governorWhatsapp": "https://wa.me/2348051250703",
    "welcomeMessage": "Welcome to the Official SLT Geology Class Portal, Ekiti State University (EKSU). Stay updated on daily 8:00 PM WAT lecture schedules, verify your class dues status, and access your Digital Student ID Card.",
    "publishScheduleLabel": "Daily, 8:00 PM WAT"
  }'::jsonb
)
ON CONFLICT (key) DO NOTHING;

-- Private Storage Bucket for Payment Receipts (run via Supabase Dashboard or SQL)
INSERT INTO storage.buckets (id, name, public)
VALUES ('payment-receipts', 'payment-receipts', false)
ON CONFLICT (id) DO NOTHING;

-- Row Level Security (API routes use Service Role Key; direct anon client access is locked down)
ALTER TABLE official_students ENABLE ROW LEVEL SECURITY;
ALTER TABLE admins ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE lecture_announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE portal_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- Optional PostgreSQL function for 8:00 PM WAT (19:00 UTC) scheduled publishing
CREATE OR REPLACE FUNCTION public.publish_due_lectures()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_now TIMESTAMPTZ := NOW();
  v_archived INT := 0;
  v_published INT := 0;
BEGIN
  IF EXISTS (
    SELECT 1 FROM lecture_announcements
    WHERE status = 'SCHEDULED' AND scheduled_for IS NOT NULL AND scheduled_for <= v_now
  ) THEN
    UPDATE lecture_announcements
    SET status = 'ARCHIVED', updated_at = v_now
    WHERE status = 'PUBLISHED';
    GET DIAGNOSTICS v_archived = ROW_COUNT;

    UPDATE lecture_announcements
    SET status = 'PUBLISHED', published_at = v_now, updated_at = v_now
    WHERE status = 'SCHEDULED' AND scheduled_for IS NOT NULL AND scheduled_for <= v_now;
    GET DIAGNOSTICS v_published = ROW_COUNT;
  END IF;

  RETURN jsonb_build_object('published', v_published, 'archived', v_archived, 'ran_at', v_now);
END;
$$;

-- To also enable exact 8:00 PM WAT (19:00 UTC) publishing directly inside Supabase Postgres:
-- 1. Enable the "pg_cron" extension in Supabase Dashboard -> Database -> Extensions
-- 2. Run:
-- SELECT cron.schedule('slt-geology-8pm-wat-lectures', '0 19 * * *', $$SELECT public.publish_due_lectures();$$);

