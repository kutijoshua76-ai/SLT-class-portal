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

export interface TimetableCell {
  course_code: string;
  course_title: string;
  lecturer: string;
  location: string;
  updatedAt?: string;
}

export interface TimetableDayRow {
  day: string;
  slots: Record<string, TimetableCell | null>;
}

export interface WeeklyTimetableData {
  title: string;
  subtitle: string;
  timeSlots: string[];
  days: TimetableDayRow[];
  updatedAt: string;
  notifyMessage?: string;
  visibilityMode?: "DAY_OR_UPDATED" | "FULL_WEEK";
}

export interface ImportantNotice {
  id: string;
  title: string;
  message: string;
  priority: "URGENT" | "GENERAL";
  createdAt: string;
  createdBy: string;
}

export interface PortalNotificationItem {
  id: string;
  kind: "LECTURE" | "TIMETABLE" | "NOTICE";
  priority: "URGENT" | "GENERAL";
  title: string;
  body: string;
  createdAt: string;
}

export interface PushSubscriptionRecord {
  endpoint: string;
  expirationTime: number | null;
  keys: {
    p256dh: string;
    auth: string;
  };
  studentId?: string | null;
  userAgent?: string | null;
  updatedAt: string;
}

export interface VapidKeysRecord {
  publicKey: string;
  privateKey: string;
  createdAt: string;
}

export const DEFAULT_WEEKLY_TIMETABLE: WeeklyTimetableData = {
  title: "WEEKLY TIMETABLE",
  subtitle: "SLT GEOLOGY • GENERAL LECTURE UPDATE",
  timeSlots: ["7:30", "8-10", "10-12", "12-2", "2-4", "4-6"],
  days: [
    {
      day: "MONDAY",
      slots: {
        "7:30": null,
        "8-10": {
          course_code: "EKSU-GEY 327 / EKSU-STG 305",
          course_title: "Igneous Petrology",
          lecturer: "Dr. Akinola",
          location: "",
        },
        "10-12": null,
        "12-2": null,
        "2-4": {
          course_code: "GEY 325 / GEY 313",
          course_title: "Structural Geology",
          lecturer: "Prof. Olaolorun",
          location: "",
        },
        "4-6": null,
      },
    },
    {
      day: "TUESDAY",
      slots: {
        "7:30": {
          course_code: "AGP 331 / GEY 331",
          course_title: "Principles of Geophysics",
          lecturer: "",
          location: "",
        },
        "8-10": null,
        "10-12": null,
        "12-2": null,
        "2-4": {
          course_code: "EKSU-GEY 329 / EKSU-STG 323",
          course_title: "Sedimentary Petrology",
          lecturer: "",
          location: "",
        },
        "4-6": {
          course_code: "AGP 331 / GEY 331",
          course_title: "Principles of Geophysics",
          lecturer: "",
          location: "",
        },
      },
    },
    {
      day: "WEDNESDAY",
      slots: {
        "7:30": null,
        "8-10": null,
        "10-12": null,
        "12-2": null,
        "2-4": null,
        "4-6": null,
      },
    },
    {
      day: "THURSDAY",
      slots: {
        "7:30": null,
        "8-10": {
          course_code: "EKSU-GEY 327 / EKSU-STG 305",
          course_title: "Igneous Petrology",
          lecturer: "Dr. Akinola",
          location: "",
        },
        "10-12": {
          course_code: "GEY 323 / EKSU-STG 319",
          course_title: "Introductory Geochemistry",
          lecturer: "Prof. Akinyemi",
          location: "",
        },
        "12-2": {
          course_code: "EKSU-GEY 329 / EKSU-STG 323",
          course_title: "Sedimentary Petrology",
          lecturer: "Prof. Aluramu",
          location: "",
        },
        "2-4": null,
        "4-6": null,
      },
    },
  ],
  updatedAt: "2026-12-08T00:00:00.000Z",
};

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
