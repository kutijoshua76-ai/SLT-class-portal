-- Add profile photo column for students (students can upload their own photo; official name & matric remain read-only)
ALTER TABLE official_students
  ADD COLUMN IF NOT EXISTS avatar_path TEXT;
