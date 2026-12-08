export type PaymentStatus = "DEBTOR" | "PENDING" | "PAID";
export type AdminRole = "GOVERNOR" | "ASSISTANT";
export type SubmissionStatus = "PENDING" | "APPROVED" | "REJECTED";
export type LectureStatus = "DRAFT" | "SCHEDULED" | "PUBLISHED" | "ARCHIVED";

export const MASTER_GOVERNOR_EMAIL = "akinsurojujohnson54@gmail.com";

export interface StudentRecord {
  id: string;
  matric_number: string;
  full_name: string;
  avatar_path: string | null;
  is_activated: boolean;
  payment_status: PaymentStatus;
  unique_id_code: string | null;
  paid_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface PublicLedgerStudent {
  id: string;
  matric_number: string;
  full_name: string;
  payment_status: PaymentStatus;
  unique_id_code: string | null;
  paid_at: string | null;
}

export interface AdminPermissions {
  can_approve_payments: boolean;
  can_manage_lectures: boolean;
  can_manage_students: boolean;
  can_export_data: boolean;
}

export interface AdminRecord {
  id: string;
  email: string;
  full_name: string;
  role: AdminRole;
  permissions: AdminPermissions;
  is_active: boolean;
  created_at: string;
}

export interface PaymentSubmissionRecord {
  id: string;
  student_id: string;
  student_name?: string;
  student_matric?: string;
  amount: number;
  receipt_path: string;
  receipt_mime: string;
  sender_name: string;
  transfer_reference: string | null;
  status: SubmissionStatus;
  rejection_reason: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
}

export interface LectureCourseItem {
  course_code: string;
  course_title: string;
  lecturer: string;
  venue: string;
  time: string;
}

export interface LectureAnnouncementRecord {
  id: string;
  title: string;
  courses: LectureCourseItem[];
  notes: string | null;
  status: LectureStatus;
  scheduled_for: string | null;
  published_at: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface PortalConfig {
  portalName: string;
  institution: string;
  option: string;
  duesAmount: number;
  bankName: string;
  accountNumber: string;
  accountName: string;
  governorPhone: string;
  governorWhatsapp: string;
  welcomeMessage: string;
  publishScheduleLabel: string;
}

export interface AuditLogRecord {
  id: string;
  actor_type: "GOVERNOR" | "ASSISTANT" | "STUDENT" | "SYSTEM";
  actor_id: string | null;
  actor_label: string;
  action: string;
  target_id: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface SessionPayload {
  sub: string;
  type: "STUDENT" | "ADMIN";
  role?: AdminRole;
  email?: string;
  matric_number?: string;
  full_name: string;
  permissions?: AdminPermissions;
}

export const DEFAULT_PORTAL_CONFIG: PortalConfig = {
  portalName: "SLT GEOLOGY CLASS PORTAL",
  institution: "EKITI STATE UNIVERSITY (EKSU), NIGERIA",
  option: "GEOLOGY",
  duesAmount: 1020,
  bankName: "Moniepoint",
  accountNumber: "7062335627",
  accountName: "Akinsuroju Johnson Pelumi",
  governorPhone: "08051250703",
  governorWhatsapp: "https://wa.me/2348051250703",
  welcomeMessage:
    "Welcome to the Official SLT Geology Class Portal, Ekiti State University (EKSU). Track class dues, view daily 8:00 PM WAT lecture schedules, and unlock your verified Digital Student ID Card.",
  publishScheduleLabel: "Daily, 8:00 PM WAT",
};
