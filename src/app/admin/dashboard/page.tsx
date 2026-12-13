"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { BellRing, ShieldCheck } from "lucide-react";
import {
  BackupCloudIcon,
  ClockAlertIcon,
  CustomersGroupIcon,
  VaultIcon,
} from "@/components/ui/BankIcons";
import { AppShell } from "@/components/AppShell";
import { PageHeader, StatCard, StatusBadge } from "@/components/ui/Primitives";
import { formatDateTimeID, roleLabel } from "@/lib/format";

interface AdminDashData {
  stats: {
    totalUsers: number;
    activeUsers: number;
    inactiveUsers: number;
    expiredUsers: number;
    byRole: { ADMIN: number; GURU_PEMBINA: number; SISWA_TELLER: number };
    totalBackups: number;
  };
  latestBackup: {
    backupCode: string;
    backupType: string;
    sizeBytes: number;
    createdAt: string;
    createdBy: { fullName: string; role: string } | null;
  } | null;
  pendingResetRequests?: {
    logId: number;
    userId: number;
    userCode: string;
    username: string;
    fullName: string;
    role: string;
    note: string;
    createdAt: string;
  }[];
  recentLogs: {
    id: number;
    action: string;
    targetType: string;
    targetId: string | null;
    ipAddress: string | null;
    createdAt: string;
    user: { userCode: string; fullName: string; role: string } | null;
  }[];
}

export default function AdminDashboardPage() {
  const [data, setData] = useState<AdminDashData | null>(null);

  useEffect(() => {
    fetch("/api/admin/dashboard", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setData(d))
      .catch(() => {});
  }, []);

  return (
    <AppShell allowedRoles={["ADMIN"]}>
      <PageHeader
        title="Dashboard Sistem"
        subtitle="Ringkasan akun pengguna, masa aktif, backup, dan aktivitas keamanan"
      />

      {data && (data.pendingResetRequests?.length ?? 0) > 0 && (
        <div className="mb-6 bg-butter-pastel/85 border border-butter-border rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
              <BellRing className="w-5 h-5" />
            </div>
            <div className="text-xs sm:text-sm text-butter-text">
              <div className="font-bold">
                {data.pendingResetRequests!.length} Permintaan Reset Password Menunggu
              </div>
              <div className="text-xs mt-0.5 opacity-90">
                Pengaju:{" "}
                {data.pendingResetRequests!
                  .map((r) => `${r.fullName} (@${r.username})`)
                  .join(", ")}
              </div>
            </div>
          </div>
          <Link
            href="/admin/pengguna"
            className="shrink-0 px-4 py-2 rounded-lg bg-emeraldDeep hover:bg-tosca text-white text-xs font-semibold transition-colors text-center"
          >
            Proses Reset Password →
          </Link>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard
          label="Total Pengguna"
          value={data?.stats.totalUsers ?? 0}
          subtext={`Admin ${data?.stats.byRole.ADMIN ?? 0} · Guru ${data?.stats.byRole.GURU_PEMBINA ?? 0} · Teller ${data?.stats.byRole.SISWA_TELLER ?? 0}`}
          icon={<CustomersGroupIcon className="w-6 h-6" />}
          tone="tosca"
        />
        <StatCard
          label="Akun Aktif"
          value={data?.stats.activeUsers ?? 0}
          subtext={`Non-aktif: ${data?.stats.inactiveUsers ?? 0}`}
          icon={<VaultIcon className="w-6 h-6" />}
          tone="emerald"
        />
        <StatCard
          label="Masa Aktif Habis"
          value={data?.stats.expiredUsers ?? 0}
          subtext="Memerlukan perpanjangan"
          icon={<ClockAlertIcon className="w-6 h-6" />}
          tone="coral"
        />
        <StatCard
          label="Snapshot Backup"
          value={data?.stats.totalBackups ?? 0}
          subtext={
            data?.latestBackup
              ? `Terakhir: ${data.latestBackup.backupCode}`
              : "Belum ada snapshot"
          }
          icon={<BackupCloudIcon className="w-6 h-6" />}
          tone="butter"
        />
      </div>

      <div className="bg-white border border-mist rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-mist flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-tosca" />
            <h2 className="text-sm font-semibold text-slate-900">
              Aktivitas Keamanan Terbaru
            </h2>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-cloud border-b border-mist text-xs uppercase text-slate-500">
              <tr>
                <th className="text-left px-5 py-3">Waktu</th>
                <th className="text-left px-4 py-3">Pelaku</th>
                <th className="text-left px-4 py-3">Aksi</th>
                <th className="text-left px-4 py-3">Target</th>
                <th className="text-left px-5 py-3">IP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-mist">
              {!data ? (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-slate-400">
                    Memuat data...
                  </td>
                </tr>
              ) : (
                data.recentLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-cloud/50">
                    <td className="px-5 py-3 text-xs text-slate-500">
                      {formatDateTimeID(log.createdAt)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-xs font-semibold text-slate-900">
                        {log.user?.fullName ?? "Sistem / Publik"}
                      </div>
                      {log.user && (
                        <div className="text-[11px] text-slate-500">
                          {log.user.userCode} · {roleLabel(log.user.role)}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={log.action} />
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-700">
                      {log.targetType} {log.targetId ? `· ${log.targetId}` : ""}
                    </td>
                    <td className="px-5 py-3 font-mono text-xs text-slate-500">
                      {log.ipAddress ?? "-"}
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
