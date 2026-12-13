"use client";

import React, { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { PageHeader, StatusBadge } from "@/components/ui/Primitives";
import { formatDateTimeID, roleLabel } from "@/lib/format";

interface AuditRow {
  id: number;
  action: string;
  targetType: string;
  targetId: string | null;
  ipAddress: string | null;
  metadataJson: string | null;
  createdAt: string;
  user: { userCode: string; username: string; fullName: string; role: string } | null;
}

export default function AdminAuditLogPage() {
  const [logs, setLogs] = useState<AuditRow[]>([]);
  const [filterAction, setFilterAction] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const qs = filterAction ? `?action=${encodeURIComponent(filterAction)}` : "";
    fetch(`/api/admin/audit-logs${qs}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setLogs(d.logs || []))
      .finally(() => setLoading(false));
  }, [filterAction]);

  return (
    <AppShell allowedRoles={["ADMIN"]}>
      <PageHeader
        title="Audit Log Sistem"
        subtitle="Rekam jejak autentikasi, perubahan akun, hak akses, dan aktivitas backup/restore"
        action={
          <select
            value={filterAction}
            onChange={(e) => setFilterAction(e.target.value)}
            className="px-3.5 py-2 rounded-lg border border-mist bg-white text-sm"
          >
            <option value="">Semua Aktivitas</option>
            <option value="LOGIN_SUCCESS">LOGIN_SUCCESS</option>
            <option value="LOGIN_FAILED">LOGIN_FAILED</option>
            <option value="LOGIN_BLOCKED">LOGIN_BLOCKED</option>
            <option value="USER_CREATED">USER_CREATED</option>
            <option value="USER_UPDATED">USER_UPDATED</option>
            <option value="PASSWORD_RESET_BY_ADMIN">PASSWORD_RESET_BY_ADMIN</option>
            <option value="BACKUP_CREATED">BACKUP_CREATED</option>
            <option value="DATA_RESTORED">DATA_RESTORED</option>
          </select>
        }
      />

      <div className="bg-white border border-mist rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-cloud border-b border-mist text-xs uppercase text-slate-500">
              <tr>
                <th className="text-left px-5 py-3">Waktu</th>
                <th className="text-left px-4 py-3">Pengguna</th>
                <th className="text-left px-4 py-3">Aksi</th>
                <th className="text-left px-4 py-3">Target</th>
                <th className="text-left px-4 py-3">Metadata</th>
                <th className="text-left px-5 py-3">IP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-mist">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-slate-400">
                    Memuat audit log...
                  </td>
                </tr>
              ) : (
                logs.map((l) => (
                  <tr key={l.id} className="hover:bg-cloud/50">
                    <td className="px-5 py-3 text-xs text-slate-500 whitespace-nowrap">
                      {formatDateTimeID(l.createdAt)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-xs font-semibold text-slate-900">
                        {l.user?.fullName ?? "Sistem / Publik"}
                      </div>
                      {l.user && (
                        <div className="text-[11px] text-slate-500">
                          {l.user.userCode} · {roleLabel(l.user.role)}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={l.action} />
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-700">
                      {l.targetType} {l.targetId ? `· ${l.targetId}` : ""}
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-slate-500 max-w-xs truncate">
                      {l.metadataJson ?? "-"}
                    </td>
                    <td className="px-5 py-3 font-mono text-xs text-slate-500">
                      {l.ipAddress ?? "-"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
