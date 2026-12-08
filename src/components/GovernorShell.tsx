"use client";

import { useState } from "react";
import type { AdminRecord, PortalConfig } from "@/lib/types";
import { GovernorView } from "./views/GovernorView";

interface GovernorShellProps {
  initialAdmin: AdminRecord | null;
  initialConfig: PortalConfig;
}

export function GovernorShell({
  initialAdmin,
  initialConfig,
}: GovernorShellProps) {
  const [admin, setAdmin] = useState<AdminRecord | null>(initialAdmin);
  const [config, setConfig] = useState<PortalConfig>(initialConfig);

  async function refreshSummary() {
    try {
      const res = await fetch("/api/portal/summary", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (data.config) setConfig(data.config);
      setAdmin(data.admin ?? null);
    } catch {
      // ignore transient error
    }
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setAdmin(null);
  }

  return (
    <GovernorView
      admin={admin}
      config={config}
      onAdminLogin={(a) => {
        setAdmin(a);
        refreshSummary();
      }}
      onLogout={handleLogout}
      onRefreshSummary={refreshSummary}
    />
  );
}
