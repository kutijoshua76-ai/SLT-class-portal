import type { StudentCgpaData } from "@/lib/cgpa";
import type {
  AdminPermissions,
  AdminRecord,
  AdminRole,
  AuditLogRecord,
  ImportantNotice,
  LectureAnnouncementRecord,
  LectureCourseItem,
  LectureStatus,
  PaymentSubmissionRecord,
  PortalConfig,
  PublicLedgerStudent,
  PushSubscriptionRecord,
  StudentRecord,
  VapidKeysRecord,
  WeeklyTimetableData,
} from "@/lib/types";

export interface StudentWithAuth extends StudentRecord {
  password_hash: string | null;
}

export interface AdminWithAuth extends AdminRecord {
  password_hash: string;
}

export interface DashboardStats {
  totalStudents: number;
  paidCount: number;
  pendingCount: number;
  debtorCount: number;
}

export interface PortalDatabase {
  mode: "supabase" | "local-sqlite";
  getPortalConfig(): Promise<PortalConfig>;
  updatePortalConfig(partial: Partial<PortalConfig>): Promise<PortalConfig>;

  // Students & Auth
  lookupStudents(query: string): Promise<PublicLedgerStudent[]>;
  getStudentById(id: string): Promise<StudentRecord | null>;
  getStudentByMatric(matric: string): Promise<StudentRecord | null>;
  getStudentByIdCode(idCode: string): Promise<StudentRecord | null>;
  getStudentWithAuthById(id: string): Promise<StudentWithAuth | null>;
  activateStudentPassword(id: string, passwordHash: string): Promise<StudentRecord>;
  resetStudentPassword(id: string, passwordHash: string | null): Promise<StudentRecord>;
  updateStudentAvatar(id: string, avatarPath: string): Promise<StudentRecord>;
  saveProfilePhoto(filename: string, buffer: Buffer, mimeType: string): Promise<string>;
  readProfilePhoto(avatarPath: string): Promise<{ buffer: Buffer; mimeType: string } | null>;
  listPublicLedger(): Promise<PublicLedgerStudent[]>;
  getDashboardStats(): Promise<DashboardStats>;
  bulkImportStudents(
    rows: Array<{ matric_number: string; full_name: string }>
  ): Promise<{ insertedCount: number; skippedDuplicates: number; inserted: StudentRecord[] }>;
  addStudent(matric_number: string, full_name: string): Promise<StudentRecord>;
  updateStudent(
    id: string,
    updates: Partial<Pick<StudentRecord, "matric_number" | "full_name" | "payment_status">>
  ): Promise<StudentRecord>;
  deleteStudent(id: string): Promise<void>;

  // Admins
  hasGovernorAccount(): Promise<boolean>;
  getAdminByEmail(email: string): Promise<AdminRecord | null>;
  getAdminWithAuthByEmail(email: string): Promise<AdminWithAuth | null>;
  getAdminById(id: string): Promise<AdminRecord | null>;
  createAdmin(input: {
    email: string;
    full_name: string;
    password_hash: string;
    role: AdminRole;
    permissions: AdminPermissions;
  }): Promise<AdminRecord>;
  listAssistants(): Promise<AdminRecord[]>;
  updateAssistant(
    id: string,
    updates: Partial<Pick<AdminRecord, "full_name" | "permissions" | "is_active">> & {
      password_hash?: string;
    }
  ): Promise<AdminRecord>;
  deleteAssistant(id: string): Promise<void>;

  // Payments & Receipts
  createPaymentSubmission(input: {
    student_id: string;
    amount: number;
    receipt_path: string;
    receipt_mime: string;
    sender_name: string;
    transfer_reference: string | null;
  }): Promise<PaymentSubmissionRecord>;
  getPaymentSubmissionById(id: string): Promise<PaymentSubmissionRecord | null>;
  listPaymentSubmissions(status?: "PENDING" | "APPROVED" | "REJECTED"): Promise<PaymentSubmissionRecord[]>;
  listStudentPaymentSubmissions(studentId: string): Promise<PaymentSubmissionRecord[]>;
  approvePaymentSubmission(submissionId: string, adminId: string): Promise<{
    submission: PaymentSubmissionRecord;
    student: StudentRecord;
  }>;
  rejectPaymentSubmission(
    submissionId: string,
    adminId: string,
    reason: string
  ): Promise<PaymentSubmissionRecord>;
  markStudentPaidDirectly(studentId: string, adminId: string): Promise<StudentRecord>;

  // Storage
  saveReceiptFile(filename: string, buffer: Buffer, mimeType: string): Promise<string>;
  readReceiptFile(receiptPath: string): Promise<{ buffer: Buffer; mimeType: string } | null>;

  // Lecture Updates
  listLectures(includeUnpublished?: boolean): Promise<LectureAnnouncementRecord[]>;
  getLectureById(id: string): Promise<LectureAnnouncementRecord | null>;
  createLectureAnnouncement(input: {
    title: string;
    courses: LectureCourseItem[];
    notes: string | null;
    status: LectureStatus;
    scheduled_for: string | null;
    published_at: string | null;
    created_by: string | null;
  }): Promise<LectureAnnouncementRecord>;
  updateLectureAnnouncement(
    id: string,
    updates: Partial<
      Pick<
        LectureAnnouncementRecord,
        "title" | "courses" | "notes" | "status" | "scheduled_for" | "published_at"
      >
    >
  ): Promise<LectureAnnouncementRecord>;
  deleteLectureAnnouncement(id: string): Promise<void>;
  publishDueLectures(nowIso: string): Promise<{ publishedCount: number; archivedCount: number }>;

  // Weekly Timetable & Important Updates
  getWeeklyTimetable(): Promise<WeeklyTimetableData>;
  saveWeeklyTimetable(data: WeeklyTimetableData): Promise<WeeklyTimetableData>;
  listImportantNotices(): Promise<ImportantNotice[]>;
  createImportantNotice(input: {
    title: string;
    message: string;
    priority: "URGENT" | "GENERAL";
    createdBy: string;
  }): Promise<ImportantNotice>;
  deleteImportantNotice(id: string): Promise<void>;

  // Student CGPA Persistence
  getStudentCgpa(studentId: string): Promise<StudentCgpaData | null>;
  saveStudentCgpa(studentId: string, data: StudentCgpaData): Promise<StudentCgpaData>;

  // Web Push Notifications
  listPushSubscriptions(): Promise<PushSubscriptionRecord[]>;
  upsertPushSubscription(sub: Omit<PushSubscriptionRecord, "updatedAt">): Promise<void>;
  removePushSubscriptions(endpoints: string[]): Promise<void>;
  getVapidKeys(): Promise<VapidKeysRecord | null>;
  saveVapidKeys(keys: VapidKeysRecord): Promise<void>;

  // Audit & Backup
  logAudit(entry: {
    actor_type: "GOVERNOR" | "ASSISTANT" | "STUDENT" | "SYSTEM";
    actor_id: string | null;
    actor_label: string;
    action: string;
    target_id?: string | null;
    metadata?: Record<string, unknown>;
  }): Promise<void>;
  listAuditLogs(limit?: number): Promise<AuditLogRecord[]>;
  exportFullBackup(): Promise<Record<string, unknown>>;
}
