import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import type { StudentCgpaData } from "@/lib/cgpa";
import { generateUniqueIdCode } from "@/lib/utils/id-code";
import {
  DEFAULT_PORTAL_CONFIG,
  DEFAULT_WEEKLY_TIMETABLE,
  MASTER_GOVERNOR_EMAIL,
  type AdminPermissions,
  type AdminRecord,
  type AuditLogRecord,
  type ImportantNotice,
  type LectureAnnouncementRecord,
  type LectureCourseItem,
  type LectureStatus,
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

const DATA_DIR = path.join(process.cwd(), "data");
const DB_PATH = path.join(DATA_DIR, "slt-portal.db");
const RECEIPTS_DIR = path.join(DATA_DIR, "receipts");

type SqliteDb = import("node:sqlite").DatabaseSync;

let sqliteInstance: SqliteDb | null = null;
let seededInitialAdmin = false;

function getSqlite(): SqliteDb {
  if (!sqliteInstance) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.mkdirSync(RECEIPTS_DIR, { recursive: true });
    // Lazy-require node:sqlite so Vercel serverless builds using Supabase never load it
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { DatabaseSync } = require("node:sqlite") as typeof import("node:sqlite");
    sqliteInstance = new DatabaseSync(DB_PATH);
    sqliteInstance.exec("PRAGMA foreign_keys = ON;");
    sqliteInstance.exec("PRAGMA journal_mode = WAL;");
    initSchema(sqliteInstance);
  }
  if (!seededInitialAdmin) {
    seededInitialAdmin = true;
    seedDefaults(sqliteInstance);
  }
  return sqliteInstance;
}

function initSchema(db: SqliteDb) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS official_students (
      id TEXT PRIMARY KEY,
      matric_number TEXT NOT NULL UNIQUE,
      full_name TEXT NOT NULL,
      avatar_path TEXT,
      password_hash TEXT,
      is_activated INTEGER NOT NULL DEFAULT 0,
      payment_status TEXT NOT NULL DEFAULT 'DEBTOR' CHECK (payment_status IN ('DEBTOR', 'PENDING', 'PAID')),
      unique_id_code TEXT UNIQUE,
      paid_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_sqlite_students_matric ON official_students (matric_number);
    CREATE INDEX IF NOT EXISTS idx_sqlite_students_name ON official_students (full_name);
  `);
  // Add avatar_path safely if upgrading an existing local SQLite DB
  try {
    db.exec("ALTER TABLE official_students ADD COLUMN avatar_path TEXT;");
  } catch {
    // column already exists
  }
  db.exec(`

    CREATE TABLE IF NOT EXISTS admins (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      full_name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('GOVERNOR', 'ASSISTANT')),
      permissions TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS payment_submissions (
      id TEXT PRIMARY KEY,
      student_id TEXT NOT NULL REFERENCES official_students(id) ON DELETE CASCADE,
      amount INTEGER NOT NULL DEFAULT 1020,
      receipt_path TEXT NOT NULL,
      receipt_mime TEXT NOT NULL,
      sender_name TEXT NOT NULL,
      transfer_reference TEXT,
      status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
      rejection_reason TEXT,
      reviewed_by TEXT REFERENCES admins(id) ON DELETE SET NULL,
      reviewed_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS lecture_announcements (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      courses TEXT NOT NULL,
      notes TEXT,
      status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'SCHEDULED', 'PUBLISHED', 'ARCHIVED')),
      scheduled_for TEXT,
      published_at TEXT,
      created_by TEXT REFERENCES admins(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS portal_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      actor_type TEXT NOT NULL,
      actor_id TEXT,
      actor_label TEXT NOT NULL,
      action TEXT NOT NULL,
      target_id TEXT,
      metadata TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);
}

function seedDefaults(db: SqliteDb) {
  const now = new Date().toISOString();
  const existingConfig = db
    .prepare("SELECT value FROM portal_settings WHERE key = ?")
    .get("official_config") as { value: string } | undefined;

  if (!existingConfig) {
    db.prepare(
      "INSERT INTO portal_settings (key, value, updated_at) VALUES (?, ?, ?)"
    ).run("official_config", JSON.stringify(DEFAULT_PORTAL_CONFIG), now);
  }

  const initialPassword = process.env.GOVERNOR_INITIAL_PASSWORD?.trim();
  if (initialPassword) {
    const existingGov = db
      .prepare("SELECT id FROM admins WHERE LOWER(email) = LOWER(?)")
      .get(MASTER_GOVERNOR_EMAIL) as { id: string } | undefined;
    if (!existingGov) {
      const hash = bcrypt.hashSync(initialPassword, 10);
      db.prepare(
        "INSERT INTO admins (id, email, full_name, password_hash, role, permissions, is_active, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
      ).run(
        crypto.randomUUID(),
        MASTER_GOVERNOR_EMAIL,
        "Class Governor",
        hash,
        "GOVERNOR",
        JSON.stringify({
          can_approve_payments: true,
          can_manage_lectures: true,
          can_manage_students: true,
          can_export_data: true,
        }),
        1,
        now
      );
    }
  }
}

function mapStudent(row: Record<string, unknown>): StudentRecord {
  return {
    id: String(row.id),
    matric_number: String(row.matric_number),
    full_name: String(row.full_name),
    avatar_path: row.avatar_path ? String(row.avatar_path) : null,
    is_activated: Boolean(row.is_activated),
    payment_status: row.payment_status as StudentRecord["payment_status"],
    unique_id_code: row.unique_id_code ? String(row.unique_id_code) : null,
    paid_at: row.paid_at ? String(row.paid_at) : null,
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

function mapAdmin(row: Record<string, unknown>): AdminRecord {
  return {
    id: String(row.id),
    email: String(row.email),
    full_name: String(row.full_name),
    role: row.role as AdminRecord["role"],
    permissions: JSON.parse(String(row.permissions)) as AdminPermissions,
    is_active: Boolean(row.is_active),
    created_at: String(row.created_at),
  };
}

function mapLecture(row: Record<string, unknown>): LectureAnnouncementRecord {
  return {
    id: String(row.id),
    title: String(row.title),
    courses: JSON.parse(String(row.courses)) as LectureCourseItem[],
    notes: row.notes ? String(row.notes) : null,
    status: row.status as LectureStatus,
    scheduled_for: row.scheduled_for ? String(row.scheduled_for) : null,
    published_at: row.published_at ? String(row.published_at) : null,
    created_by: row.created_by ? String(row.created_by) : null,
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

function mapPayment(row: Record<string, unknown>): PaymentSubmissionRecord {
  return {
    id: String(row.id),
    student_id: String(row.student_id),
    student_name: row.student_name ? String(row.student_name) : undefined,
    student_matric: row.student_matric ? String(row.student_matric) : undefined,
    amount: Number(row.amount),
    receipt_path: String(row.receipt_path),
    receipt_mime: String(row.receipt_mime),
    sender_name: String(row.sender_name),
    transfer_reference: row.transfer_reference ? String(row.transfer_reference) : null,
    status: row.status as PaymentSubmissionRecord["status"],
    rejection_reason: row.rejection_reason ? String(row.rejection_reason) : null,
    reviewed_by: row.reviewed_by ? String(row.reviewed_by) : null,
    reviewed_at: row.reviewed_at ? String(row.reviewed_at) : null,
    created_at: String(row.created_at),
  };
}

export const localSqliteDb: PortalDatabase = {
  mode: "local-sqlite",

  async getPortalConfig(): Promise<PortalConfig> {
    const db = getSqlite();
    const row = db
      .prepare("SELECT value FROM portal_settings WHERE key = ?")
      .get("official_config") as { value: string } | undefined;
    if (!row) return DEFAULT_PORTAL_CONFIG;
    return { ...DEFAULT_PORTAL_CONFIG, ...JSON.parse(row.value) };
  },

  async updatePortalConfig(partial: Partial<PortalConfig>): Promise<PortalConfig> {
    const db = getSqlite();
    const current = await this.getPortalConfig();
    const merged: PortalConfig = { ...current, ...partial };
    const now = new Date().toISOString();
    db.prepare(
      "INSERT INTO portal_settings (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at"
    ).run("official_config", JSON.stringify(merged), now);
    return merged;
  },

  async lookupStudents(query: string): Promise<PublicLedgerStudent[]> {
    const db = getSqlite();
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return [];

    const exactMatric = db
      .prepare(
        "SELECT id, matric_number, full_name, payment_status, unique_id_code, paid_at FROM official_students WHERE LOWER(matric_number) = ? LIMIT 10"
      )
      .all(trimmed) as Record<string, unknown>[];

    if (exactMatric.length > 0) {
      return exactMatric.map((r) => ({
        id: String(r.id),
        matric_number: String(r.matric_number),
        full_name: String(r.full_name),
        payment_status: r.payment_status as PublicLedgerStudent["payment_status"],
        unique_id_code: r.unique_id_code ? String(r.unique_id_code) : null,
        paid_at: r.paid_at ? String(r.paid_at) : null,
      }));
    }

    if (trimmed.length < 3) return [];

    const likePattern = `%${trimmed}%`;
    const prefixPattern = `${trimmed}%`;
    const rows = db
      .prepare(
        `SELECT id, matric_number, full_name, payment_status, unique_id_code, paid_at
         FROM official_students
         WHERE LOWER(matric_number) LIKE ?
            OR LOWER(full_name) LIKE ?
            OR LOWER(full_name) LIKE ?
         ORDER BY
           CASE WHEN LOWER(full_name) LIKE ? THEN 0 ELSE 1 END,
           full_name ASC
         LIMIT 20`
      )
      .all(likePattern, prefixPattern, likePattern, prefixPattern) as Record<string, unknown>[];

    return rows.map((r) => ({
      id: String(r.id),
      matric_number: String(r.matric_number),
      full_name: String(r.full_name),
      payment_status: r.payment_status as PublicLedgerStudent["payment_status"],
      unique_id_code: r.unique_id_code ? String(r.unique_id_code) : null,
      paid_at: r.paid_at ? String(r.paid_at) : null,
    }));
  },

  async getStudentById(id: string): Promise<StudentRecord | null> {
    const db = getSqlite();
    const row = db
      .prepare("SELECT * FROM official_students WHERE id = ?")
      .get(id) as Record<string, unknown> | undefined;
    return row ? mapStudent(row) : null;
  },

  async getStudentByMatric(matric: string): Promise<StudentRecord | null> {
    const db = getSqlite();
    const row = db
      .prepare("SELECT * FROM official_students WHERE LOWER(matric_number) = LOWER(?)")
      .get(matric.trim()) as Record<string, unknown> | undefined;
    return row ? mapStudent(row) : null;
  },

  async getStudentByIdCode(idCode: string): Promise<StudentRecord | null> {
    const db = getSqlite();
    const row = db
      .prepare("SELECT * FROM official_students WHERE UPPER(unique_id_code) = UPPER(?)")
      .get(idCode.trim()) as Record<string, unknown> | undefined;
    return row ? mapStudent(row) : null;
  },

  async getStudentWithAuthById(id: string): Promise<StudentWithAuth | null> {
    const db = getSqlite();
    const row = db
      .prepare("SELECT * FROM official_students WHERE id = ?")
      .get(id) as Record<string, unknown> | undefined;
    if (!row) return null;
    return {
      ...mapStudent(row),
      password_hash: row.password_hash ? String(row.password_hash) : null,
    };
  },

  async activateStudentPassword(id: string, passwordHash: string): Promise<StudentRecord> {
    const db = getSqlite();
    const now = new Date().toISOString();
    db.prepare(
      "UPDATE official_students SET password_hash = ?, is_activated = 1, updated_at = ? WHERE id = ?"
    ).run(passwordHash, now, id);
    const updated = await this.getStudentById(id);
    if (!updated) throw new Error("Student not found");
    return updated;
  },

  async resetStudentPassword(id: string, passwordHash: string | null): Promise<StudentRecord> {
    const db = getSqlite();
    const now = new Date().toISOString();
    db.prepare(
      "UPDATE official_students SET password_hash = ?, is_activated = ?, updated_at = ? WHERE id = ?"
    ).run(passwordHash, passwordHash ? 1 : 0, now, id);
    const updated = await this.getStudentById(id);
    if (!updated) throw new Error("Student not found");
    return updated;
  },

  async updateStudentAvatar(id: string, avatarPath: string): Promise<StudentRecord> {
    const db = getSqlite();
    const now = new Date().toISOString();
    db.prepare(
      "UPDATE official_students SET avatar_path = ?, updated_at = ? WHERE id = ?"
    ).run(avatarPath, now, id);
    const updated = await this.getStudentById(id);
    if (!updated) throw new Error("Student not found");
    return updated;
  },

  async saveProfilePhoto(filename: string, buffer: Buffer): Promise<string> {
    const avatarsDir = path.join(DATA_DIR, "avatars");
    fs.mkdirSync(avatarsDir, { recursive: true });
    const safeExt = path.extname(filename).replace(/[^a-zA-Z0-9.]/g, "") || ".jpg";
    const key = `${crypto.randomUUID()}${safeExt}`;
    fs.writeFileSync(path.join(avatarsDir, key), buffer);
    return key;
  },

  async readProfilePhoto(avatarPath: string) {
    const clean = path.basename(avatarPath);
    const fullPath = path.join(DATA_DIR, "avatars", clean);
    if (!fs.existsSync(fullPath)) return null;
    const buffer = fs.readFileSync(fullPath);
    const ext = path.extname(clean).toLowerCase();
    const mimeType =
      ext === ".png"
        ? "image/png"
        : ext === ".webp"
        ? "image/webp"
        : "image/jpeg";
    return { buffer, mimeType };
  },

  async listPublicLedger(): Promise<PublicLedgerStudent[]> {
    const db = getSqlite();
    const rows = db
      .prepare(
        "SELECT id, matric_number, full_name, payment_status, unique_id_code, paid_at FROM official_students ORDER BY full_name ASC"
      )
      .all() as Record<string, unknown>[];
    return rows.map((r) => ({
      id: String(r.id),
      matric_number: String(r.matric_number),
      full_name: String(r.full_name),
      payment_status: r.payment_status as PublicLedgerStudent["payment_status"],
      unique_id_code: r.unique_id_code ? String(r.unique_id_code) : null,
      paid_at: r.paid_at ? String(r.paid_at) : null,
    }));
  },

  async getDashboardStats(): Promise<DashboardStats> {
    const db = getSqlite();
    const row = db
      .prepare(
        `SELECT
          COUNT(*) as total,
          SUM(CASE WHEN payment_status = 'PAID' THEN 1 ELSE 0 END) as paid,
          SUM(CASE WHEN payment_status = 'PENDING' THEN 1 ELSE 0 END) as pending,
          SUM(CASE WHEN payment_status = 'DEBTOR' THEN 1 ELSE 0 END) as debtor
         FROM official_students`
      )
      .get() as Record<string, number>;
    return {
      totalStudents: Number(row.total ?? 0),
      paidCount: Number(row.paid ?? 0),
      pendingCount: Number(row.pending ?? 0),
      debtorCount: Number(row.debtor ?? 0),
    };
  },

  async bulkImportStudents(rows) {
    const db = getSqlite();
    const now = new Date().toISOString();
    let insertedCount = 0;
    let skippedDuplicates = 0;
    const inserted: StudentRecord[] = [];

    const checkStmt = db.prepare(
      "SELECT id FROM official_students WHERE LOWER(matric_number) = LOWER(?)"
    );
    const insertStmt = db.prepare(
      `INSERT INTO official_students
        (id, matric_number, full_name, password_hash, is_activated, payment_status, unique_id_code, paid_at, created_at, updated_at)
       VALUES (?, ?, ?, NULL, 0, 'DEBTOR', NULL, NULL, ?, ?)`
    );

    db.exec("BEGIN");
    try {
      for (const row of rows) {
        const cleanMatric = row.matric_number.trim().toUpperCase();
        const cleanName = row.full_name.trim().replace(/\s+/g, " ");
        if (!cleanMatric || !cleanName) continue;

        const exists = checkStmt.get(cleanMatric);
        if (exists) {
          skippedDuplicates++;
          continue;
        }
        const id = crypto.randomUUID();
        insertStmt.run(id, cleanMatric, cleanName, now, now);
        insertedCount++;
        inserted.push({
          id,
          matric_number: cleanMatric,
          full_name: cleanName,
          avatar_path: null,
          is_activated: false,
          payment_status: "DEBTOR",
          unique_id_code: null,
          paid_at: null,
          created_at: now,
          updated_at: now,
        });
      }
      db.exec("COMMIT");
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }

    return { insertedCount, skippedDuplicates, inserted };
  },

  async addStudent(matric_number: string, full_name: string): Promise<StudentRecord> {
    const db = getSqlite();
    const now = new Date().toISOString();
    const cleanMatric = matric_number.trim().toUpperCase();
    const cleanName = full_name.trim().replace(/\s+/g, " ");
    const existing = db
      .prepare("SELECT id FROM official_students WHERE LOWER(matric_number) = LOWER(?)")
      .get(cleanMatric);
    if (existing) {
      throw new Error(`Matriculation number ${cleanMatric} already exists.`);
    }
    const id = crypto.randomUUID();
    db.prepare(
      `INSERT INTO official_students
        (id, matric_number, full_name, password_hash, is_activated, payment_status, unique_id_code, paid_at, created_at, updated_at)
       VALUES (?, ?, ?, NULL, 0, 'DEBTOR', NULL, NULL, ?, ?)`
    ).run(id, cleanMatric, cleanName, now, now);
    const created = await this.getStudentById(id);
    if (!created) throw new Error("Failed to create student");
    return created;
  },

  async updateStudent(id, updates): Promise<StudentRecord> {
    const db = getSqlite();
    const existing = await this.getStudentById(id);
    if (!existing) throw new Error("Student not found");
    const now = new Date().toISOString();
    const nextMatric = updates.matric_number
      ? updates.matric_number.trim().toUpperCase()
      : existing.matric_number;
    const nextName = updates.full_name
      ? updates.full_name.trim().replace(/\s+/g, " ")
      : existing.full_name;
    const nextStatus = updates.payment_status ?? existing.payment_status;
    const nextCode =
      nextStatus === "PAID"
        ? existing.unique_id_code ?? generateUniqueIdCode()
        : existing.unique_id_code;
    const nextPaidAt =
      nextStatus === "PAID" ? existing.paid_at ?? now : existing.paid_at;

    db.prepare(
      `UPDATE official_students
       SET matric_number = ?, full_name = ?, payment_status = ?, unique_id_code = ?, paid_at = ?, updated_at = ?
       WHERE id = ?`
    ).run(nextMatric, nextName, nextStatus, nextCode, nextPaidAt, now, id);

    const updated = await this.getStudentById(id);
    if (!updated) throw new Error("Student not found after update");
    return updated;
  },

  async deleteStudent(id: string): Promise<void> {
    const db = getSqlite();
    db.prepare("DELETE FROM official_students WHERE id = ?").run(id);
  },

  async hasGovernorAccount(): Promise<boolean> {
    const db = getSqlite();
    const row = db
      .prepare("SELECT id FROM admins WHERE LOWER(email) = LOWER(?) AND role = 'GOVERNOR'")
      .get(MASTER_GOVERNOR_EMAIL);
    return Boolean(row);
  },

  async getAdminByEmail(email: string): Promise<AdminRecord | null> {
    const db = getSqlite();
    const row = db
      .prepare("SELECT * FROM admins WHERE LOWER(email) = LOWER(?)")
      .get(email.trim()) as Record<string, unknown> | undefined;
    return row ? mapAdmin(row) : null;
  },

  async getAdminWithAuthByEmail(email: string): Promise<AdminWithAuth | null> {
    const db = getSqlite();
    const row = db
      .prepare("SELECT * FROM admins WHERE LOWER(email) = LOWER(?)")
      .get(email.trim()) as Record<string, unknown> | undefined;
    if (!row) return null;
    return {
      ...mapAdmin(row),
      password_hash: String(row.password_hash),
    };
  },

  async getAdminById(id: string): Promise<AdminRecord | null> {
    const db = getSqlite();
    const row = db
      .prepare("SELECT * FROM admins WHERE id = ?")
      .get(id) as Record<string, unknown> | undefined;
    return row ? mapAdmin(row) : null;
  },

  async createAdmin(input): Promise<AdminRecord> {
    const db = getSqlite();
    const now = new Date().toISOString();
    const id = crypto.randomUUID();
    db.prepare(
      "INSERT INTO admins (id, email, full_name, password_hash, role, permissions, is_active, created_at) VALUES (?, ?, ?, ?, ?, ?, 1, ?)"
    ).run(
      id,
      input.email.trim().toLowerCase(),
      input.full_name.trim(),
      input.password_hash,
      input.role,
      JSON.stringify(input.permissions),
      now
    );
    const created = await this.getAdminById(id);
    if (!created) throw new Error("Failed to create admin");
    return created;
  },

  async listAssistants(): Promise<AdminRecord[]> {
    const db = getSqlite();
    const rows = db
      .prepare("SELECT * FROM admins WHERE role = 'ASSISTANT' ORDER BY created_at DESC")
      .all() as Record<string, unknown>[];
    return rows.map(mapAdmin);
  },

  async updateAssistant(id, updates): Promise<AdminRecord> {
    const db = getSqlite();
    const existing = await this.getAdminById(id);
    if (!existing || existing.role !== "ASSISTANT") {
      throw new Error("Assistant account not found");
    }
    const nextName = updates.full_name ?? existing.full_name;
    const nextPerms = updates.permissions ?? existing.permissions;
    const nextActive = updates.is_active ?? existing.is_active;

    if (updates.password_hash) {
      db.prepare(
        "UPDATE admins SET full_name = ?, permissions = ?, is_active = ?, password_hash = ? WHERE id = ?"
      ).run(nextName, JSON.stringify(nextPerms), nextActive ? 1 : 0, updates.password_hash, id);
    } else {
      db.prepare(
        "UPDATE admins SET full_name = ?, permissions = ?, is_active = ? WHERE id = ?"
      ).run(nextName, JSON.stringify(nextPerms), nextActive ? 1 : 0, id);
    }
    const updated = await this.getAdminById(id);
    if (!updated) throw new Error("Failed to update assistant");
    return updated;
  },

  async deleteAssistant(id: string): Promise<void> {
    const db = getSqlite();
    db.prepare("DELETE FROM admins WHERE id = ? AND role = 'ASSISTANT'").run(id);
  },

  async createPaymentSubmission(input): Promise<PaymentSubmissionRecord> {
    const db = getSqlite();
    const now = new Date().toISOString();
    const id = crypto.randomUUID();
    db.exec("BEGIN");
    try {
      db.prepare(
        `INSERT INTO payment_submissions
          (id, student_id, amount, receipt_path, receipt_mime, sender_name, transfer_reference, status, rejection_reason, reviewed_by, reviewed_at, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'PENDING', NULL, NULL, NULL, ?)`
      ).run(
        id,
        input.student_id,
        input.amount,
        input.receipt_path,
        input.receipt_mime,
        input.sender_name,
        input.transfer_reference,
        now
      );

      db.prepare(
        `UPDATE official_students
         SET payment_status = CASE WHEN payment_status = 'PAID' THEN 'PAID' ELSE 'PENDING' END,
             updated_at = ?
         WHERE id = ?`
      ).run(now, input.student_id);
      db.exec("COMMIT");
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }

    const created = await this.getPaymentSubmissionById(id);
    if (!created) throw new Error("Failed to create payment submission");
    return created;
  },

  async getPaymentSubmissionById(id: string): Promise<PaymentSubmissionRecord | null> {
    const db = getSqlite();
    const row = db
      .prepare(
        `SELECT p.*, s.full_name as student_name, s.matric_number as student_matric
         FROM payment_submissions p
         JOIN official_students s ON s.id = p.student_id
         WHERE p.id = ?`
      )
      .get(id) as Record<string, unknown> | undefined;
    return row ? mapPayment(row) : null;
  },

  async listPaymentSubmissions(status): Promise<PaymentSubmissionRecord[]> {
    const db = getSqlite();
    const sql = status
      ? `SELECT p.*, s.full_name as student_name, s.matric_number as student_matric
         FROM payment_submissions p
         JOIN official_students s ON s.id = p.student_id
         WHERE p.status = ?
         ORDER BY p.created_at DESC`
      : `SELECT p.*, s.full_name as student_name, s.matric_number as student_matric
         FROM payment_submissions p
         JOIN official_students s ON s.id = p.student_id
         ORDER BY CASE WHEN p.status = 'PENDING' THEN 0 ELSE 1 END, p.created_at DESC`;
    const rows = (status
      ? db.prepare(sql).all(status)
      : db.prepare(sql).all()) as Record<string, unknown>[];
    return rows.map(mapPayment);
  },

  async listStudentPaymentSubmissions(studentId: string): Promise<PaymentSubmissionRecord[]> {
    const db = getSqlite();
    const rows = db
      .prepare(
        `SELECT p.*, s.full_name as student_name, s.matric_number as student_matric
         FROM payment_submissions p
         JOIN official_students s ON s.id = p.student_id
         WHERE p.student_id = ?
         ORDER BY p.created_at DESC`
      )
      .all(studentId) as Record<string, unknown>[];
    return rows.map(mapPayment);
  },

  async approvePaymentSubmission(submissionId: string, adminId: string) {
    const db = getSqlite();
    const submission = await this.getPaymentSubmissionById(submissionId);
    if (!submission) throw new Error("Payment submission not found");
    const student = await this.getStudentById(submission.student_id);
    if (!student) throw new Error("Student not found");

    const now = new Date().toISOString();
    const idCode = student.unique_id_code ?? generateUniqueIdCode();

    db.exec("BEGIN");
    try {
      db.prepare(
        "UPDATE payment_submissions SET status = 'APPROVED', rejection_reason = NULL, reviewed_by = ?, reviewed_at = ? WHERE id = ?"
      ).run(adminId, now, submissionId);

      db.prepare(
        "UPDATE official_students SET payment_status = 'PAID', unique_id_code = ?, paid_at = COALESCE(paid_at, ?), updated_at = ? WHERE id = ?"
      ).run(idCode, now, now, student.id);
      db.exec("COMMIT");
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }

    const updatedSub = await this.getPaymentSubmissionById(submissionId);
    const updatedStudent = await this.getStudentById(student.id);
    if (!updatedSub || !updatedStudent) throw new Error("Failed to verify approval");
    return { submission: updatedSub, student: updatedStudent };
  },

  async rejectPaymentSubmission(submissionId: string, adminId: string, reason: string) {
    const db = getSqlite();
    const submission = await this.getPaymentSubmissionById(submissionId);
    if (!submission) throw new Error("Payment submission not found");
    const now = new Date().toISOString();

    db.exec("BEGIN");
    try {
      db.prepare(
        "UPDATE payment_submissions SET status = 'REJECTED', rejection_reason = ?, reviewed_by = ?, reviewed_at = ? WHERE id = ?"
      ).run(reason || "Receipt could not be verified", adminId, now, submissionId);

      const otherActive = db
        .prepare(
          "SELECT id FROM payment_submissions WHERE student_id = ? AND status IN ('APPROVED', 'PENDING') AND id != ?"
        )
        .get(submission.student_id, submissionId);

      if (!otherActive) {
        db.prepare(
          "UPDATE official_students SET payment_status = 'DEBTOR', updated_at = ? WHERE id = ?"
        ).run(now, submission.student_id);
      }
      db.exec("COMMIT");
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }

    const updated = await this.getPaymentSubmissionById(submissionId);
    if (!updated) throw new Error("Failed to load rejected submission");
    return updated;
  },

  async markStudentPaidDirectly(studentId: string): Promise<StudentRecord> {
    const db = getSqlite();
    const student = await this.getStudentById(studentId);
    if (!student) throw new Error("Student not found");
    const now = new Date().toISOString();
    const idCode = student.unique_id_code ?? generateUniqueIdCode();

    db.prepare(
      "UPDATE official_students SET payment_status = 'PAID', unique_id_code = ?, paid_at = COALESCE(paid_at, ?), updated_at = ? WHERE id = ?"
    ).run(idCode, now, now, studentId);

    const updated = await this.getStudentById(studentId);
    if (!updated) throw new Error("Student not found");
    return updated;
  },

  async saveReceiptFile(filename: string, buffer: Buffer): Promise<string> {
    fs.mkdirSync(RECEIPTS_DIR, { recursive: true });
    const safeExt = path.extname(filename).replace(/[^a-zA-Z0-9.]/g, "") || ".bin";
    const key = `${crypto.randomUUID()}${safeExt}`;
    fs.writeFileSync(path.join(RECEIPTS_DIR, key), buffer);
    return key;
  },

  async readReceiptFile(receiptPath: string) {
    const clean = path.basename(receiptPath);
    const fullPath = path.join(RECEIPTS_DIR, clean);
    if (!fs.existsSync(fullPath)) return null;
    const buffer = fs.readFileSync(fullPath);
    const ext = path.extname(clean).toLowerCase();
    const mimeType =
      ext === ".png"
        ? "image/png"
        : ext === ".webp"
        ? "image/webp"
        : ext === ".pdf"
        ? "application/pdf"
        : "image/jpeg";
    return { buffer, mimeType };
  },

  async listLectures(includeUnpublished = false): Promise<LectureAnnouncementRecord[]> {
    const db = getSqlite();
    const sql = includeUnpublished
      ? "SELECT * FROM lecture_announcements ORDER BY COALESCE(published_at, scheduled_for, created_at) DESC"
      : "SELECT * FROM lecture_announcements WHERE status IN ('PUBLISHED', 'ARCHIVED') ORDER BY CASE WHEN status = 'PUBLISHED' THEN 0 ELSE 1 END, COALESCE(published_at, created_at) DESC";
    const rows = db.prepare(sql).all() as Record<string, unknown>[];
    return rows.map(mapLecture);
  },

  async getLectureById(id: string): Promise<LectureAnnouncementRecord | null> {
    const db = getSqlite();
    const row = db
      .prepare("SELECT * FROM lecture_announcements WHERE id = ?")
      .get(id) as Record<string, unknown> | undefined;
    return row ? mapLecture(row) : null;
  },

  async createLectureAnnouncement(input): Promise<LectureAnnouncementRecord> {
    const db = getSqlite();
    const now = new Date().toISOString();
    const id = crypto.randomUUID();
    db.prepare(
      `INSERT INTO lecture_announcements
        (id, title, courses, notes, status, scheduled_for, published_at, created_by, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      input.title.trim(),
      JSON.stringify(input.courses),
      input.notes,
      input.status,
      input.scheduled_for,
      input.published_at,
      input.created_by,
      now,
      now
    );
    const created = await this.getLectureById(id);
    if (!created) throw new Error("Failed to create lecture announcement");
    return created;
  },

  async updateLectureAnnouncement(id, updates): Promise<LectureAnnouncementRecord> {
    const db = getSqlite();
    const existing = await this.getLectureById(id);
    if (!existing) throw new Error("Announcement not found");
    const now = new Date().toISOString();
    db.prepare(
      `UPDATE lecture_announcements
       SET title = ?, courses = ?, notes = ?, status = ?, scheduled_for = ?, published_at = ?, updated_at = ?
       WHERE id = ?`
    ).run(
      updates.title ?? existing.title,
      JSON.stringify(updates.courses ?? existing.courses),
      updates.notes !== undefined ? updates.notes : existing.notes,
      updates.status ?? existing.status,
      updates.scheduled_for !== undefined ? updates.scheduled_for : existing.scheduled_for,
      updates.published_at !== undefined ? updates.published_at : existing.published_at,
      now,
      id
    );
    const updated = await this.getLectureById(id);
    if (!updated) throw new Error("Failed to update announcement");
    return updated;
  },

  async deleteLectureAnnouncement(id: string): Promise<void> {
    const db = getSqlite();
    db.prepare("DELETE FROM lecture_announcements WHERE id = ?").run(id);
  },

  async publishDueLectures(nowIso: string) {
    const db = getSqlite();
    const dueRows = db
      .prepare(
        "SELECT id FROM lecture_announcements WHERE status = 'SCHEDULED' AND scheduled_for IS NOT NULL AND scheduled_for <= ?"
      )
      .all(nowIso) as Array<{ id: string }>;

    if (dueRows.length === 0) {
      return { publishedCount: 0, archivedCount: 0 };
    }

    let archivedCount = 0;
    db.exec("BEGIN");
    try {
      const archiveRes = db
        .prepare(
          "UPDATE lecture_announcements SET status = 'ARCHIVED', updated_at = ? WHERE status = 'PUBLISHED'"
        )
        .run(nowIso);
      archivedCount = Number(archiveRes.changes ?? 0);

      for (const row of dueRows) {
        db.prepare(
          "UPDATE lecture_announcements SET status = 'PUBLISHED', published_at = ?, updated_at = ? WHERE id = ?"
        ).run(nowIso, nowIso, row.id);
      }
      db.exec("COMMIT");
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }

    return { publishedCount: dueRows.length, archivedCount };
  },

  async getWeeklyTimetable(): Promise<WeeklyTimetableData> {
    const db = getSqlite();
    const row = db
      .prepare("SELECT value FROM portal_settings WHERE key = ?")
      .get("weekly_timetable") as { value: string } | undefined;
    if (!row) return DEFAULT_WEEKLY_TIMETABLE;
    return JSON.parse(row.value) as WeeklyTimetableData;
  },

  async saveWeeklyTimetable(data: WeeklyTimetableData): Promise<WeeklyTimetableData> {
    const db = getSqlite();
    const now = new Date().toISOString();
    const next: WeeklyTimetableData = { ...data, updatedAt: now };
    db.prepare(
      "INSERT INTO portal_settings (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at"
    ).run("weekly_timetable", JSON.stringify(next), now);
    return next;
  },

  async listImportantNotices(): Promise<ImportantNotice[]> {
    const db = getSqlite();
    const row = db
      .prepare("SELECT value FROM portal_settings WHERE key = ?")
      .get("important_notices") as { value: string } | undefined;
    if (!row) return [];
    return JSON.parse(row.value) as ImportantNotice[];
  },

  async createImportantNotice(input): Promise<ImportantNotice> {
    const db = getSqlite();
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
    db.prepare(
      "INSERT INTO portal_settings (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at"
    ).run("important_notices", JSON.stringify(next), now);
    return item;
  },

  async deleteImportantNotice(id: string): Promise<void> {
    const db = getSqlite();
    const current = await this.listImportantNotices();
    const next = current.filter((n) => n.id !== id);
    const now = new Date().toISOString();
    db.prepare(
      "INSERT INTO portal_settings (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at"
    ).run("important_notices", JSON.stringify(next), now);
  },

  async getStudentCgpa(studentId: string): Promise<StudentCgpaData | null> {
    const db = getSqlite();
    const row = db
      .prepare("SELECT value FROM portal_settings WHERE key = ?")
      .get(`cgpa_${studentId}`) as { value: string } | undefined;
    if (!row) return null;
    return JSON.parse(row.value) as StudentCgpaData;
  },

  async saveStudentCgpa(studentId: string, data: StudentCgpaData): Promise<StudentCgpaData> {
    const db = getSqlite();
    const now = new Date().toISOString();
    const next: StudentCgpaData = { ...data, updatedAt: now };
    db.prepare(
      "INSERT INTO portal_settings (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at"
    ).run(`cgpa_${studentId}`, JSON.stringify(next), now);
    return next;
  },

  async listPushSubscriptions() {
    const db = getSqlite();
    const row = db
      .prepare("SELECT value FROM portal_settings WHERE key = ?")
      .get("push_subscriptions") as { value: string } | undefined;
    if (!row) return [];
    const parsed = JSON.parse(row.value);
    return Array.isArray(parsed)
      ? (parsed as import("@/lib/types").PushSubscriptionRecord[])
      : [];
  },

  async upsertPushSubscription(
    sub: Omit<import("@/lib/types").PushSubscriptionRecord, "updatedAt">
  ): Promise<void> {
    const db = getSqlite();
    const now = new Date().toISOString();
    const current = await this.listPushSubscriptions();
    const filtered = current.filter((item) => item.endpoint !== sub.endpoint);
    const next = [{ ...sub, updatedAt: now }, ...filtered].slice(0, 1000);
    db.prepare(
      "INSERT INTO portal_settings (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at"
    ).run("push_subscriptions", JSON.stringify(next), now);
  },

  async removePushSubscriptions(endpoints: string[]): Promise<void> {
    if (endpoints.length === 0) return;
    const db = getSqlite();
    const removeSet = new Set(endpoints);
    const current = await this.listPushSubscriptions();
    const next = current.filter((item) => !removeSet.has(item.endpoint));
    if (next.length === current.length) return;
    db.prepare(
      "INSERT INTO portal_settings (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at"
    ).run("push_subscriptions", JSON.stringify(next), new Date().toISOString());
  },

  async getVapidKeys() {
    const db = getSqlite();
    const row = db
      .prepare("SELECT value FROM portal_settings WHERE key = ?")
      .get("vapid_keys") as { value: string } | undefined;
    if (!row) return null;
    return JSON.parse(row.value) as import("@/lib/types").VapidKeysRecord;
  },

  async saveVapidKeys(keys: import("@/lib/types").VapidKeysRecord): Promise<void> {
    const db = getSqlite();
    db.prepare(
      "INSERT INTO portal_settings (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at"
    ).run("vapid_keys", JSON.stringify(keys), new Date().toISOString());
  },

  async logAudit(entry): Promise<void> {
    const db = getSqlite();
    const now = new Date().toISOString();
    db.prepare(
      "INSERT INTO audit_logs (id, actor_type, actor_id, actor_label, action, target_id, metadata, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
    ).run(
      crypto.randomUUID(),
      entry.actor_type,
      entry.actor_id,
      entry.actor_label,
      entry.action,
      entry.target_id ?? null,
      JSON.stringify(entry.metadata ?? {}),
      now
    );
  },

  async listAuditLogs(limit = 50): Promise<AuditLogRecord[]> {
    const db = getSqlite();
    const rows = db
      .prepare("SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT ?")
      .all(limit) as Record<string, unknown>[];
    return rows.map((r) => ({
      id: String(r.id),
      actor_type: r.actor_type as AuditLogRecord["actor_type"],
      actor_id: r.actor_id ? String(r.actor_id) : null,
      actor_label: String(r.actor_label),
      action: String(r.action),
      target_id: r.target_id ? String(r.target_id) : null,
      metadata: JSON.parse(String(r.metadata)),
      created_at: String(r.created_at),
    }));
  },

  async exportFullBackup(): Promise<Record<string, unknown>> {
    const db = getSqlite();
    const students = (
      db.prepare("SELECT id, matric_number, full_name, is_activated, payment_status, unique_id_code, paid_at, created_at, updated_at FROM official_students ORDER BY full_name ASC").all() as Record<string, unknown>[]
    ).map(mapStudent);
    const payments = await this.listPaymentSubmissions();
    const lectures = await this.listLectures(true);
    const config = await this.getPortalConfig();
    const auditLogs = await this.listAuditLogs(200);
    return {
      exportedAt: new Date().toISOString(),
      portal: config.portalName,
      backendMode: "local-sqlite",
      stats: await this.getDashboardStats(),
      config,
      students,
      payments,
      lectures,
      auditLogs,
    };
  },
};
