import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getServerSession, hashPassword, verifyPassword } from "@/lib/auth/session";

const ALLOWED_IMAGE_MIMES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
]);
const MAX_AVATAR_BYTES = 3 * 1024 * 1024; // 3MB

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession();
    if (!session || session.type !== "STUDENT") {
      return NextResponse.json({ error: "Please sign in first." }, { status: 401 });
    }

    const db = getDb();
    const contentType = req.headers.get("content-type") || "";

    // 1. Profile Photo Upload
    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const file = formData.get("photo");
      if (!(file instanceof File)) {
        return NextResponse.json({ error: "Please select a photo file." }, { status: 400 });
      }
      if (!ALLOWED_IMAGE_MIMES.has(file.type)) {
        return NextResponse.json(
          { error: "Unsupported photo format. Use JPG, PNG, or WEBP." },
          { status: 400 }
        );
      }
      if (file.size > MAX_AVATAR_BYTES) {
        return NextResponse.json(
          { error: "Profile photo must be under 3 MB." },
          { status: 400 }
        );
      }

      const buffer = Buffer.from(await file.arrayBuffer());
      const avatarPath = await db.saveProfilePhoto(file.name, buffer, file.type);
      const updated = await db.updateStudentAvatar(session.sub, avatarPath);

      await db.logAudit({
        actor_type: "STUDENT",
        actor_id: updated.id,
        actor_label: `${updated.full_name} (${updated.matric_number})`,
        action: "PROFILE_PHOTO_UPDATED",
        target_id: updated.id,
      });

      return NextResponse.json({ student: updated });
    }

    // 2. Password Change
    const body = (await req.json()) as {
      currentPassword?: string;
      newPassword?: string;
    };

    if (!body.currentPassword || !body.newPassword) {
      return NextResponse.json(
        { error: "Current password and new password are required." },
        { status: 400 }
      );
    }

    if (body.newPassword.length < 4) {
      return NextResponse.json(
        { error: "New password must be at least 4 characters long." },
        { status: 400 }
      );
    }

    const studentAuth = await db.getStudentWithAuthById(session.sub);
    if (!studentAuth || !studentAuth.password_hash) {
      return NextResponse.json({ error: "Account not activated." }, { status: 404 });
    }

    const valid = await verifyPassword(body.currentPassword, studentAuth.password_hash);
    if (!valid) {
      return NextResponse.json(
        { error: "Current password is incorrect." },
        { status: 401 }
      );
    }

    const updated = await db.resetStudentPassword(
      studentAuth.id,
      await hashPassword(body.newPassword)
    );

    await db.logAudit({
      actor_type: "STUDENT",
      actor_id: updated.id,
      actor_label: `${updated.full_name} (${updated.matric_number})`,
      action: "STUDENT_PASSWORD_CHANGED",
      target_id: updated.id,
    });

    return NextResponse.json({ student: updated, ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update profile" },
      { status: 500 }
    );
  }
}
