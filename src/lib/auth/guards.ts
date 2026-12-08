import { getServerSession } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import type { AdminPermissions, AdminRecord } from "@/lib/types";

export async function requireAdminSession(
  requiredPermission?: keyof AdminPermissions | "GOVERNOR_ONLY"
): Promise<{ admin: AdminRecord } | { error: string; status: number }> {
  const session = await getServerSession();
  if (!session || session.type !== "ADMIN") {
    return { error: "Unauthorized. Governor Portal login required.", status: 401 };
  }

  const db = getDb();
  const admin = await db.getAdminById(session.sub);
  if (!admin || !admin.is_active) {
    return { error: "Admin account is inactive or no longer exists.", status: 403 };
  }

  if (requiredPermission === "GOVERNOR_ONLY" && admin.role !== "GOVERNOR") {
    return { error: "Master Class Governor privileges required.", status: 403 };
  }

  if (
    requiredPermission &&
    requiredPermission !== "GOVERNOR_ONLY" &&
    admin.role !== "GOVERNOR" &&
    !admin.permissions[requiredPermission]
  ) {
    return { error: `Missing permission: ${requiredPermission}`, status: 403 };
  }

  return { admin };
}
