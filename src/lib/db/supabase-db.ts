import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import type { StudentCgpaData } from "@/lib/cgpa";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  DEFAULT_PORTAL_CONFIG,
  DEFAULT_WEEKLY_TIMETABLE,
  MASTER_GOVERNOR_EMAIL,
  type AdminRecord,
  type AuditLogRecord,
  type ImportantNotice,
  type LectureAnnouncementRecord,
  type PaymentSubmissionRecord,
  type PortalConfig,
  type PublicLedgerStudent,
  type StudentRecord,
  type WeeklyTimetableData,
} from "@/lib/types";
import type {
  AdminWithAuth,
  DashboardStats,
  PortalDatabase,
  StudentWithAuth,
} from "./interface";
import { generateUniqueIdCode } from "@/lib/utils/id-code";

let client: SupabaseClient | null = null;
let seededGovernor = false;

function getClient(): SupabaseClient {
  if (!client) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY!;
    client = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return client;
}

async function ensureInitialGovernor() {
  if (seededGovernor) return;
  seededGovernor = true;
  const initialPassword = process.env.GOVERNOR_INITIAL_PASSWORD?.trim();
  if (!initialPassword) return;
  const supabase = getClient();
  const { data } = await supabase
    .from("admins")
    .select("id")
    .ilike("email", MASTER_GOVERNOR_EMAIL)
    .maybeSingle();
  if (!data) {
    const password_hash = await bcrypt.hash(initialPassword, 10);
    await supabase.from("admins").insert({
      email: MASTER_GOVERNOR_EMAIL,
      full_name: "Class Governor",
      password_hash,
      role: "GOVERNOR",
      permissions: {
        can_approve_payments: true,
        can_manage_lectures: true,
        can_manage_students: true,
        can_export_data: true,
      },
      is_active: true,
    });
  }
}

async function getAvatarMap(supabase: SupabaseClient): Promise<Record<string, string>> {
  const { data } = await supabase
    .from("portal_settings")
    .select("value")
    .eq("key", "student_avatars")
    .maybeSingle();
  return (data?.value as Record<string, string>) || {};
}

async function setAvatarInMap(
  supabase: SupabaseClient,
  studentId: string,
  avatarPath: string
): Promise<void> {
  const current = await getAvatarMap(supabase);
  current[studentId] = avatarPath;
  await supabase.from("portal_settings").upsert({
    key: "student_avatars",
    value: current,
    updated_at: new Date().toISOString(),
  });
}

function attachAvatar(
  row: Record<string, unknown> | null,
  avatarMap: Record<string, string>
): StudentRecord | null {
  if (!row) return null;
  const id = String(row.id);
  const direct = row.avatar_path ? String(row.avatar_path) : null;
  return {
    ...(row as unknown as StudentRecord),
    avatar_path: direct || avatarMap[id] || null,
  };
}

export const supabaseDb: PortalDatabase = {
  mode: "supabase",

  async getPortalConfig(): Promise<PortalConfig> {
    await ensureInitialGovernor();
    const supabase = getClient();
    const { data } = await supabase
      .from("portal_settings")
      .select("value")
      .eq("key", "official_config")
      .maybeSingle();
    if (!data?.value) return DEFAULT_PORTAL_CONFIG;
    return { ...DEFAULT_PORTAL_CONFIG, ...(data.value as Partial<PortalConfig>) };
  },

  async updatePortalConfig(partial: Partial<PortalConfig>): Promise<PortalConfig> {
    const current = await this.getPortalConfig();
    const merged = { ...current, ...partial };
    const supabase = getClient();
    const { error } = await supabase.from("portal_settings").upsert({
      key: "official_config",
      value: merged,
      updated_at: new Date().toISOString(),
    });
    if (error) throw new Error(error.message);
    return merged;
  },

  async lookupStudents(query: string): Promise<PublicLedgerStudent[]> {
    const trimmed = query.trim();
    if (!trimmed) return [];
    const supabase = getClient();

    const { data: exact } = await supabase
      .from("official_students")
      .select("id, matric_number, full_name, payment_status, unique_id_code, paid_at")
      .ilike("matric_number", trimmed)
      .limit(10);

    if (exact && exact.length > 0) {
      return exact as PublicLedgerStudent[];
    }

    if (trimmed.length < 3) return [];

    const { data, error } = await supabase
      .from("official_students")
      .select("id, matric_number, full_name, payment_status, unique_id_code, paid_at")
      .or(`matric_number.ilike.%${trimmed}%,full_name.ilike.%${trimmed}%`)
      .order("full_name", { ascending: true })
      .limit(20);

    if (error) throw new Error(error.message);
    return (data ?? []) as PublicLedgerStudent[];
  },

  async getStudentById(id: string): Promise<StudentRecord | null> {
    const supabase = getClient();
    const [{ data }, avatarMap] = await Promise.all([
      supabase
        .from("official_students")
        .select("id, matric_number, full_name, is_activated, payment_status, unique_id_code, paid_at, created_at, updated_at")
        .eq("id", id)
        .maybeSingle(),
      getAvatarMap(supabase),
    ]);
    return attachAvatar(data as Record<string, unknown> | null, avatarMap);
  },

  async getStudentByMatric(matric: string): Promise<StudentRecord | null> {
    const supabase = getClient();
    const [{ data }, avatarMap] = await Promise.all([
      supabase
        .from("official_students")
        .select("id, matric_number, full_name, is_activated, payment_status, unique_id_code, paid_at, created_at, updated_at")
        .ilike("matric_number", matric.trim())
        .maybeSingle(),
      getAvatarMap(supabase),
    ]);
    return attachAvatar(data as Record<string, unknown> | null, avatarMap);
  },

  async getStudentByIdCode(idCode: string): Promise<StudentRecord | null> {
    const supabase = getClient();
    const [{ data }, avatarMap] = await Promise.all([
      supabase
        .from("official_students")
        .select("id, matric_number, full_name, is_activated, payment_status, unique_id_code, paid_at, created_at, updated_at")
        .ilike("unique_id_code", idCode.trim())
        .maybeSingle(),
      getAvatarMap(supabase),
    ]);
    return attachAvatar(data as Record<string, unknown> | null, avatarMap);
  },

  async getStudentWithAuthById(id: string): Promise<StudentWithAuth | null> {
    const supabase = getClient();
    const { data } = await supabase
      .from("official_students")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    return (data as StudentWithAuth | null) ?? null;
  },

  async activateStudentPassword(id: string, passwordHash: string): Promise<StudentRecord> {
    const supabase = getClient();
    const { data, error } = await supabase
      .from("official_students")
      .update({
        password_hash: passwordHash,
        is_activated: true,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .select("id, matric_number, full_name, is_activated, payment_status, unique_id_code, paid_at, created_at, updated_at")
      .single();
    if (error) throw new Error(error.message);
    return data as StudentRecord;
  },

  async resetStudentPassword(id: string, passwordHash: string | null): Promise<StudentRecord> {
    const supabase = getClient();
    const { data, error } = await supabase
      .from("official_students")
      .update({
        password_hash: passwordHash,
        is_activated: Boolean(passwordHash),
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .select("id, matric_number, full_name, is_activated, payment_status, unique_id_code, paid_at, created_at, updated_at")
      .single();
    if (error) throw new Error(error.message);
    const avatarMap = await getAvatarMap(supabase);
    return attachAvatar(data as Record<string, unknown>, avatarMap)!;
  },

  async updateStudentAvatar(id: string, avatarPath: string): Promise<StudentRecord> {
    const supabase = getClient();
    await setAvatarInMap(supabase, id, avatarPath);
    // Also update avatar_path column if 002_profile_photos.sql has been applied
    await supabase
      .from("official_students")
      .update({ avatar_path: avatarPath, updated_at: new Date().toISOString() })
      .eq("id", id)
      .then(() => undefined, () => undefined);
    const updated = await this.getStudentById(id);
    if (!updated) throw new Error("Student not found");
    return updated;
  },

  async saveProfilePhoto(filename: string, buffer: Buffer, mimeType: string): Promise<string> {
    const supabase = getClient();
    const safeExt = filename.split(".").pop()?.replace(/[^a-zA-Z0-9]/g, "") || "jpg";
    const key = `avatars/${crypto.randomUUID()}.${safeExt}`;
    const { error } = await supabase.storage
      .from("payment-receipts")
      .upload(key, buffer, { contentType: mimeType, upsert: false });
    if (error) throw new Error(`Photo upload failed: ${error.message}`);
    return key;
  },

  async readProfilePhoto(avatarPath: string) {
    const supabase = getClient();
    const { data, error } = await supabase.storage
      .from("payment-receipts")
      .download(avatarPath);
    if (error || !data) return null;
    const arrayBuffer = await data.arrayBuffer();
    return {
      buffer: Buffer.from(arrayBuffer),
      mimeType: data.type || "image/jpeg",
    };
  },

  async listPublicLedger(): Promise<PublicLedgerStudent[]> {
    const supabase = getClient();
    const { data, error } = await supabase
      .from("official_students")
      .select("id, matric_number, full_name, payment_status, unique_id_code, paid_at")
      .order("full_name", { ascending: true });
    if (error) throw new Error(error.message);
    return (data ?? []) as PublicLedgerStudent[];
  },

  async getDashboardStats(): Promise<DashboardStats> {
    const ledger = await this.listPublicLedger();
    let paidCount = 0;
    let pendingCount = 0;
    let debtorCount = 0;
    for (const s of ledger) {
      if (s.payment_status === "PAID") paidCount++;
      else if (s.payment_status === "PENDING") pendingCount++;
      else debtorCount++;
    }
    return {
      totalStudents: ledger.length,
      paidCount,
      pendingCount,
      debtorCount,
    };
  },

  async bulkImportStudents(rows) {
    const supabase = getClient();
    const existing = await this.listPublicLedger();
    const existingSet = new Set(existing.map((e) => e.matric_number.toUpperCase()));

    const toInsert: Array<{ matric_number: string; full_name: string }> = [];
    let skippedDuplicates = 0;
    for (const row of rows) {
      const cleanMatric = row.matric_number.trim().toUpperCase();
      const cleanName = row.full_name.trim().replace(/\s+/g, " ");
      if (!cleanMatric || !cleanName) continue;
      if (existingSet.has(cleanMatric)) {
        skippedDuplicates++;
        continue;
      }
      existingSet.add(cleanMatric);
      toInsert.push({ matric_number: cleanMatric, full_name: cleanName });
    }

    if (toInsert.length === 0) {
      return { insertedCount: 0, skippedDuplicates, inserted: [] };
    }

    const { data, error } = await supabase
      .from("official_students")
      .insert(toInsert)
      .select("id, matric_number, full_name, is_activated, payment_status, unique_id_code, paid_at, created_at, updated_at");
    if (error) throw new Error(error.message);

    return {
      insertedCount: data?.length ?? 0,
      skippedDuplicates,
      inserted: (data ?? []) as StudentRecord[],
    };
  },

  async addStudent(matric_number: string, full_name: string): Promise<StudentRecord> {
    const supabase = getClient();
    const cleanMatric = matric_number.trim().toUpperCase();
    const cleanName = full_name.trim().replace(/\s+/g, " ");
    const existing = await this.getStudentByMatric(cleanMatric);
    if (existing) {
      throw new Error(`Matriculation number ${cleanMatric} already exists.`);
    }
    const { data, error } = await supabase
      .from("official_students")
      .insert({ matric_number: cleanMatric, full_name: cleanName })
      .select("id, matric_number, full_name, is_activated, payment_status, unique_id_code, paid_at, created_at, updated_at")
      .single();
    if (error) throw new Error(error.message);
    return data as StudentRecord;
  },

  async updateStudent(id, updates): Promise<StudentRecord> {
    const existing = await this.getStudentById(id);
    if (!existing) throw new Error("Student not found");
    const now = new Date().toISOString();
    const nextStatus = updates.payment_status ?? existing.payment_status;
    const payload: Record<string, unknown> = {
      updated_at: now,
    };
    if (updates.matric_number) {
      payload.matric_number = updates.matric_number.trim().toUpperCase();
    }
    if (updates.full_name) {
      payload.full_name = updates.full_name.trim().replace(/\s+/g, " ");
    }
    if (updates.payment_status) {
      payload.payment_status = nextStatus;
      if (nextStatus === "PAID") {
        payload.unique_id_code = existing.unique_id_code ?? generateUniqueIdCode();
        payload.paid_at = existing.paid_at ?? now;
      }
    }
    const supabase = getClient();
    const { data, error } = await supabase
      .from("official_students")
      .update(payload)
      .eq("id", id)
      .select("id, matric_number, full_name, is_activated, payment_status, unique_id_code, paid_at, created_at, updated_at")
      .single();
    if (error) throw new Error(error.message);
    return data as StudentRecord;
  },

  async deleteStudent(id: string): Promise<void> {
    const supabase = getClient();
    const { error } = await supabase.from("official_students").delete().eq("id", id);
    if (error) throw new Error(error.message);
  },

  async hasGovernorAccount(): Promise<boolean> {
    await ensureInitialGovernor();
    const supabase = getClient();
    const { data } = await supabase
      .from("admins")
      .select("id")
      .ilike("email", MASTER_GOVERNOR_EMAIL)
      .eq("role", "GOVERNOR")
      .maybeSingle();
    return Boolean(data);
  },

  async getAdminByEmail(email: string): Promise<AdminRecord | null> {
    await ensureInitialGovernor();
    const supabase = getClient();
    const { data } = await supabase
      .from("admins")
      .select("id, email, full_name, role, permissions, is_active, created_at")
      .ilike("email", email.trim())
      .maybeSingle();
    return (data as AdminRecord | null) ?? null;
  },

  async getAdminWithAuthByEmail(email: string): Promise<AdminWithAuth | null> {
    await ensureInitialGovernor();
    const supabase = getClient();
    const { data } = await supabase
      .from("admins")
      .select("*")
      .ilike("email", email.trim())
      .maybeSingle();
    return (data as AdminWithAuth | null) ?? null;
  },

  async getAdminById(id: string): Promise<AdminRecord | null> {
    const supabase = getClient();
    const { data } = await supabase
      .from("admins")
      .select("id, email, full_name, role, permissions, is_active, created_at")
      .eq("id", id)
      .maybeSingle();
    return (data as AdminRecord | null) ?? null;
  },

  async createAdmin(input): Promise<AdminRecord> {
    const supabase = getClient();
    const { data, error } = await supabase
      .from("admins")
      .insert({
        email: input.email.trim().toLowerCase(),
        full_name: input.full_name.trim(),
        password_hash: input.password_hash,
        role: input.role,
        permissions: input.permissions,
        is_active: true,
      })
      .select("id, email, full_name, role, permissions, is_active, created_at")
      .single();
    if (error) throw new Error(error.message);
    return data as AdminRecord;
  },

  async listAssistants(): Promise<AdminRecord[]> {
    const supabase = getClient();
    const { data, error } = await supabase
      .from("admins")
      .select("id, email, full_name, role, permissions, is_active, created_at")
      .eq("role", "ASSISTANT")
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return (data ?? []) as AdminRecord[];
  },

  async updateAssistant(id, updates): Promise<AdminRecord> {
    const supabase = getClient();
    const { data, error } = await supabase
      .from("admins")
      .update(updates)
      .eq("id", id)
      .eq("role", "ASSISTANT")
      .select("id, email, full_name, role, permissions, is_active, created_at")
      .single();
    if (error) throw new Error(error.message);
    return data as AdminRecord;
  },

  async deleteAssistant(id: string): Promise<void> {
    const supabase = getClient();
    const { error } = await supabase
      .from("admins")
      .delete()
      .eq("id", id)
      .eq("role", "ASSISTANT");
    if (error) throw new Error(error.message);
  },

  async createPaymentSubmission(input): Promise<PaymentSubmissionRecord> {
    const supabase = getClient();
    const { data, error } = await supabase
      .from("payment_submissions")
      .insert({
        student_id: input.student_id,
        amount: input.amount,
        receipt_path: input.receipt_path,
        receipt_mime: input.receipt_mime,
        sender_name: input.sender_name,
        transfer_reference: input.transfer_reference,
        status: "PENDING",
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);

    const student = await this.getStudentById(input.student_id);
    if (student && student.payment_status !== "PAID") {
      await supabase
        .from("official_students")
        .update({ payment_status: "PENDING", updated_at: new Date().toISOString() })
        .eq("id", input.student_id);
    }

    return {
      ...(data as PaymentSubmissionRecord),
      student_name: student?.full_name,
      student_matric: student?.matric_number,
    };
  },

  async getPaymentSubmissionById(id: string): Promise<PaymentSubmissionRecord | null> {
    const supabase = getClient();
    const { data } = await supabase
      .from("payment_submissions")
      .select("*, official_students(full_name, matric_number)")
      .eq("id", id)
      .maybeSingle();
    if (!data) return null;
    const joined = data as Record<string, unknown> & {
      official_students?: { full_name: string; matric_number: string };
    };
    return {
      ...(joined as unknown as PaymentSubmissionRecord),
      student_name: joined.official_students?.full_name,
      student_matric: joined.official_students?.matric_number,
    };
  },

  async listPaymentSubmissions(status): Promise<PaymentSubmissionRecord[]> {
    const supabase = getClient();
    let query = supabase
      .from("payment_submissions")
      .select("*, official_students(full_name, matric_number)")
      .order("created_at", { ascending: false });
    if (status) {
      query = query.eq("status", status);
    }
    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return (data ?? []).map((row) => {
      const joined = row as Record<string, unknown> & {
        official_students?: { full_name: string; matric_number: string };
      };
      return {
        ...(joined as unknown as PaymentSubmissionRecord),
        student_name: joined.official_students?.full_name,
        student_matric: joined.official_students?.matric_number,
      };
    });
  },

  async listStudentPaymentSubmissions(studentId: string): Promise<PaymentSubmissionRecord[]> {
    const supabase = getClient();
    const { data, error } = await supabase
      .from("payment_submissions")
      .select("*, official_students(full_name, matric_number)")
      .eq("student_id", studentId)
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return (data ?? []).map((row) => {
      const joined = row as Record<string, unknown> & {
        official_students?: { full_name: string; matric_number: string };
      };
      return {
        ...(joined as unknown as PaymentSubmissionRecord),
        student_name: joined.official_students?.full_name,
        student_matric: joined.official_students?.matric_number,
      };
    });
  },

  async approvePaymentSubmission(submissionId: string, adminId: string) {
    const submission = await this.getPaymentSubmissionById(submissionId);
    if (!submission) throw new Error("Payment submission not found");
    const student = await this.getStudentById(submission.student_id);
    if (!student) throw new Error("Student not found");

    const now = new Date().toISOString();
    const idCode = student.unique_id_code ?? generateUniqueIdCode();
    const supabase = getClient();

    const { error: subErr } = await supabase
      .from("payment_submissions")
      .update({
        status: "APPROVED",
        rejection_reason: null,
        reviewed_by: adminId,
        reviewed_at: now,
      })
      .eq("id", submissionId);
    if (subErr) throw new Error(subErr.message);

    const { error: stuErr } = await supabase
      .from("official_students")
      .update({
        payment_status: "PAID",
        unique_id_code: idCode,
        paid_at: student.paid_at ?? now,
        updated_at: now,
      })
      .eq("id", student.id);
    if (stuErr) throw new Error(stuErr.message);

    const updatedSub = await this.getPaymentSubmissionById(submissionId);
    const updatedStudent = await this.getStudentById(student.id);
    if (!updatedSub || !updatedStudent) throw new Error("Failed to load approved record");
    return { submission: updatedSub, student: updatedStudent };
  },

  async rejectPaymentSubmission(submissionId: string, adminId: string, reason: string) {
    const submission = await this.getPaymentSubmissionById(submissionId);
    if (!submission) throw new Error("Payment submission not found");
    const now = new Date().toISOString();
    const supabase = getClient();

    const { error } = await supabase
      .from("payment_submissions")
      .update({
        status: "REJECTED",
        rejection_reason: reason || "Receipt could not be verified",
        reviewed_by: adminId,
        reviewed_at: now,
      })
      .eq("id", submissionId);
    if (error) throw new Error(error.message);

    const { data: otherActive } = await supabase
      .from("payment_submissions")
      .select("id")
      .eq("student_id", submission.student_id)
      .in("status", ["APPROVED", "PENDING"])
      .neq("id", submissionId)
      .limit(1);

    if (!otherActive || otherActive.length === 0) {
      await supabase
        .from("official_students")
        .update({ payment_status: "DEBTOR", updated_at: now })
        .eq("id", submission.student_id);
    }

    const updated = await this.getPaymentSubmissionById(submissionId);
    if (!updated) throw new Error("Submission not found");
    return updated;
  },

  async markStudentPaidDirectly(studentId: string): Promise<StudentRecord> {
    return this.updateStudent(studentId, { payment_status: "PAID" });
  },

  async saveReceiptFile(filename: string, buffer: Buffer, mimeType: string): Promise<string> {
    const supabase = getClient();
    const safeExt = filename.split(".").pop()?.replace(/[^a-zA-Z0-9]/g, "") || "bin";
    const key = `${crypto.randomUUID()}.${safeExt}`;
    const { error } = await supabase.storage
      .from("payment-receipts")
      .upload(key, buffer, { contentType: mimeType, upsert: false });
    if (error) throw new Error(`Storage upload failed: ${error.message}`);
    return key;
  },

  async readReceiptFile(receiptPath: string) {
    const supabase = getClient();
    const { data, error } = await supabase.storage
      .from("payment-receipts")
      .download(receiptPath);
    if (error || !data) return null;
    const arrayBuffer = await data.arrayBuffer();
    return {
      buffer: Buffer.from(arrayBuffer),
      mimeType: data.type || "image/jpeg",
    };
  },

  async listLectures(includeUnpublished = false): Promise<LectureAnnouncementRecord[]> {
    const supabase = getClient();
    let query = supabase
      .from("lecture_announcements")
      .select("*")
      .order("published_at", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false });
    if (!includeUnpublished) {
      query = query.in("status", ["PUBLISHED", "ARCHIVED"]);
    }
    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return (data ?? []) as LectureAnnouncementRecord[];
  },

  async getLectureById(id: string): Promise<LectureAnnouncementRecord | null> {
    const supabase = getClient();
    const { data } = await supabase
      .from("lecture_announcements")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    return (data as LectureAnnouncementRecord | null) ?? null;
  },

  async createLectureAnnouncement(input): Promise<LectureAnnouncementRecord> {
    const supabase = getClient();
    const { data, error } = await supabase
      .from("lecture_announcements")
      .insert(input)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return data as LectureAnnouncementRecord;
  },

  async updateLectureAnnouncement(id, updates): Promise<LectureAnnouncementRecord> {
    const supabase = getClient();
    const { data, error } = await supabase
      .from("lecture_announcements")
      .update({ ...updates, updated_at: new Date().toISOString() })
      .eq("id", id)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return data as LectureAnnouncementRecord;
  },

  async deleteLectureAnnouncement(id: string): Promise<void> {
    const supabase = getClient();
    const { error } = await supabase
      .from("lecture_announcements")
      .delete()
      .eq("id", id);
    if (error) throw new Error(error.message);
  },

  async publishDueLectures(nowIso: string) {
    const supabase = getClient();
    const { data: dueRows, error } = await supabase
      .from("lecture_announcements")
      .select("id")
      .eq("status", "SCHEDULED")
      .lte("scheduled_for", nowIso);
    if (error) throw new Error(error.message);
    if (!dueRows || dueRows.length === 0) {
      return { publishedCount: 0, archivedCount: 0 };
    }

    const { data: prevPublished } = await supabase
      .from("lecture_announcements")
      .select("id")
      .eq("status", "PUBLISHED");

    if (prevPublished && prevPublished.length > 0) {
      await supabase
        .from("lecture_announcements")
        .update({ status: "ARCHIVED", updated_at: nowIso })
        .eq("status", "PUBLISHED");
    }

    const dueIds = dueRows.map((r) => r.id);
    await supabase
      .from("lecture_announcements")
      .update({ status: "PUBLISHED", published_at: nowIso, updated_at: nowIso })
      .in("id", dueIds);

    return {
      publishedCount: dueIds.length,
      archivedCount: prevPublished?.length ?? 0,
    };
  },

  async getWeeklyTimetable(): Promise<WeeklyTimetableData> {
    const supabase = getClient();
    const { data } = await supabase
      .from("portal_settings")
      .select("value")
      .eq("key", "weekly_timetable")
      .maybeSingle();
    if (!data?.value) return DEFAULT_WEEKLY_TIMETABLE;
    return data.value as WeeklyTimetableData;
  },

  async saveWeeklyTimetable(data: WeeklyTimetableData): Promise<WeeklyTimetableData> {
    const supabase = getClient();
    const now = new Date().toISOString();
    const next: WeeklyTimetableData = { ...data, updatedAt: now };
    const { error } = await supabase.from("portal_settings").upsert({
      key: "weekly_timetable",
      value: next,
      updated_at: now,
    });
    if (error) throw new Error(error.message);
    return next;
  },

  async listImportantNotices(): Promise<ImportantNotice[]> {
    const supabase = getClient();
    const { data } = await supabase
      .from("portal_settings")
      .select("value")
      .eq("key", "important_notices")
      .maybeSingle();
    if (!data?.value || !Array.isArray(data.value)) return [];
    return data.value as ImportantNotice[];
  },

  async createImportantNotice(input): Promise<ImportantNotice> {
    const supabase = getClient();
    const current = await this.listImportantNotices();
    const now = new Date().toISOString();
    const item: ImportantNotice = {
      id: crypto.randomUUID(),
      title: input.title.trim(),
      message: input.message.trim(),
      priority: input.priority,
      createdAt: now,
      createdBy: input.createdBy,
    };
    const next = [item, ...current].slice(0, 50);
    const { error } = await supabase.from("portal_settings").upsert({
      key: "important_notices",
      value: next,
      updated_at: now,
    });
    if (error) throw new Error(error.message);
    return item;
  },

  async deleteImportantNotice(id: string): Promise<void> {
    const supabase = getClient();
    const current = await this.listImportantNotices();
    const next = current.filter((n) => n.id !== id);
    const { error } = await supabase.from("portal_settings").upsert({
      key: "important_notices",
      value: next,
      updated_at: new Date().toISOString(),
    });
    if (error) throw new Error(error.message);
  },

  async getStudentCgpa(studentId: string): Promise<StudentCgpaData | null> {
    const supabase = getClient();
    const { data } = await supabase
      .from("portal_settings")
      .select("value")
      .eq("key", `cgpa_${studentId}`)
      .maybeSingle();
    return (data?.value as StudentCgpaData | null) ?? null;
  },

  async saveStudentCgpa(studentId: string, data: StudentCgpaData): Promise<StudentCgpaData> {
    const supabase = getClient();
    const now = new Date().toISOString();
    const next: StudentCgpaData = { ...data, updatedAt: now };
    const { error } = await supabase.from("portal_settings").upsert({
      key: `cgpa_${studentId}`,
      value: next,
      updated_at: now,
    });
    if (error) throw new Error(error.message);
    return next;
  },

  async listPushSubscriptions() {
    const supabase = getClient();
    const { data } = await supabase
      .from("portal_settings")
      .select("value")
      .eq("key", "push_subscriptions")
      .maybeSingle();
    if (!data?.value || !Array.isArray(data.value)) return [];
    return data.value as import("@/lib/types").PushSubscriptionRecord[];
  },

  async upsertPushSubscription(
    sub: Omit<import("@/lib/types").PushSubscriptionRecord, "updatedAt">
  ): Promise<void> {
    const supabase = getClient();
    const now = new Date().toISOString();
    const current = await this.listPushSubscriptions();
    const filtered = current.filter((item) => item.endpoint !== sub.endpoint);
    const next = [{ ...sub, updatedAt: now }, ...filtered].slice(0, 1000);
    const { error } = await supabase.from("portal_settings").upsert({
      key: "push_subscriptions",
      value: next,
      updated_at: now,
    });
    if (error) throw new Error(error.message);
  },

  async removePushSubscriptions(endpoints: string[]): Promise<void> {
    if (endpoints.length === 0) return;
    const supabase = getClient();
    const removeSet = new Set(endpoints);
    const current = await this.listPushSubscriptions();
    const next = current.filter((item) => !removeSet.has(item.endpoint));
    if (next.length === current.length) return;
    const { error } = await supabase.from("portal_settings").upsert({
      key: "push_subscriptions",
      value: next,
      updated_at: new Date().toISOString(),
    });
    if (error) throw new Error(error.message);
  },

  async getVapidKeys() {
    const supabase = getClient();
    const { data } = await supabase
      .from("portal_settings")
      .select("value")
      .eq("key", "vapid_keys")
      .maybeSingle();
    if (!data?.value) return null;
    return data.value as import("@/lib/types").VapidKeysRecord;
  },

  async saveVapidKeys(keys: import("@/lib/types").VapidKeysRecord): Promise<void> {
    const supabase = getClient();
    const { error } = await supabase.from("portal_settings").upsert({
      key: "vapid_keys",
      value: keys,
      updated_at: new Date().toISOString(),
    });
    if (error) throw new Error(error.message);
  },

  async logAudit(entry): Promise<void> {
    const supabase = getClient();
    await supabase.from("audit_logs").insert({
      actor_type: entry.actor_type,
      actor_id: entry.actor_id,
      actor_label: entry.actor_label,
      action: entry.action,
      target_id: entry.target_id ?? null,
      metadata: entry.metadata ?? {},
    });
  },

  async listAuditLogs(limit = 50): Promise<AuditLogRecord[]> {
    const supabase = getClient();
    const { data, error } = await supabase
      .from("audit_logs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(limit);
    if (error) throw new Error(error.message);
    return (data ?? []) as AuditLogRecord[];
  },

  async exportFullBackup(): Promise<Record<string, unknown>> {
    const supabase = getClient();
    const { data: students } = await supabase
      .from("official_students")
      .select("id, matric_number, full_name, is_activated, payment_status, unique_id_code, paid_at, created_at, updated_at")
      .order("full_name", { ascending: true });
    const payments = await this.listPaymentSubmissions();
    const lectures = await this.listLectures(true);
    const config = await this.getPortalConfig();
    const auditLogs = await this.listAuditLogs(200);
    return {
      exportedAt: new Date().toISOString(),
      portal: config.portalName,
      backendMode: "supabase",
      stats: await this.getDashboardStats(),
      config,
      students: students ?? [],
      payments,
      lectures,
      auditLogs,
    };
  },
};
