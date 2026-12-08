import type { PortalDatabase } from "./interface";
import { supabaseDb } from "./supabase-db";

export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() &&
      process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  );
}

export function getDb(): PortalDatabase {
  if (isSupabaseConfigured()) {
    return supabaseDb;
  }
  // Lazy-load local SQLite only when Supabase env vars are not configured
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { localSqliteDb } = require("./local-sqlite") as typeof import("./local-sqlite");
  return localSqliteDb;
}
