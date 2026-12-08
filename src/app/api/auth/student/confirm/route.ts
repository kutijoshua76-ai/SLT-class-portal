import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { hashPassword, setSessionCookie, verifyPassword } from "@/lib/auth/session";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      studentId?: string;
      action?: "activate" | "login";
      password?: string;
      rememberMe?: boolean;
    };

    const { studentId, action, password, rememberMe = true } = body;
    if (!studentId || !action || !password) {
      return NextResponse.json(
        { error: "Student selection and password are required." },
        { status: 400 }
      );
    }

    if (password.length < 4) {
      return NextResponse.json(
        { error: "Password must be at least 4 characters long." },
        { status: 400 }
      );
    }

    const db = getDb();
    const student = await db.getStudentWithAuthById(studentId);
    if (!student) {
      return NextResponse.json(
        { error: "Student record not found on the official class list." },
        { status: 404 }
      );
    }

    if (action === "activate") {
      if (student.is_activated && student.password_hash) {
        return NextResponse.json(
          { error: "This account already has a password. Please sign in with your password." },
          { status: 409 }
        );
      }

      const passwordHash = await hashPassword(password);
      const updated = await db.activateStudentPassword(student.id, passwordHash);

      await setSessionCookie(
        {
          sub: updated.id,
          type: "STUDENT",
          matric_number: updated.matric_number,
          full_name: updated.full_name,
        },
        rememberMe
      );

      await db.logAudit({
        actor_type: "STUDENT",
        actor_id: updated.id,
        actor_label: `${updated.full_name} (${updated.matric_number})`,
        action: "STUDENT_ACCOUNT_ACTIVATED",
        target_id: updated.id,
      });

      return NextResponse.json({ student: updated });
    }

    // Login path
    if (!student.is_activated || !student.password_hash) {
      return NextResponse.json(
        { error: "Please create a password first to activate your profile." },
        { status: 400 }
      );
    }

    const valid = await verifyPassword(password, student.password_hash);
    if (!valid) {
      return NextResponse.json(
        { error: "Incorrect password. If you forgot your password, contact the Class Governor (08051250703) to reset it." },
        { status: 401 }
      );
    }

    await setSessionCookie(
      {
        sub: student.id,
        type: "STUDENT",
        matric_number: student.matric_number,
        full_name: student.full_name,
      },
      rememberMe
    );

    const safeStudent = await db.getStudentById(student.id);
    return NextResponse.json({ student: safeStudent });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Authentication failed" },
      { status: 500 }
    );
  }
}
