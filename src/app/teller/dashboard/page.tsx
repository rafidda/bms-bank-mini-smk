"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Building2 } from "lucide-react";
import {
  CashStackIcon,
  DepositFlowIcon,
  ReversalShieldIcon,
  WithdrawFlowIcon,
} from "@/components/ui/BankIcons";
import { AppShell } from "@/components/AppShell";
import { PageHeader, StatCard, StatusBadge } from "@/components/ui/Primitives";
import { SbbBalanceItem, SbbBalanceSheet } from "@/components/SbbBalanceSheet";
import { formatDateTimeID, formatRupiah, txTypeLabel } from "@/lib/format";

interface TellerDash {
  cashSchool: number;
  cashBank: number;
  totalPlacements?: number;
  placementCount?: number;
  sbbBalances: SbbBalanceItem[];
  myStats: {
    txCount: number;
    depositTotal: number;
    withdrawalTotal: number;
    pendingReversals: number;
  };
  pendingCloseAccounts: {
    id: number;
    accountNumber: string;
    balance: string;
    customer: { fullName: string; classOrUnit: string };
    product: { name: string };
  }[];
  recentTransactions: {
    id: number;
    txCode: string;
    txType: string;
    amount: string;
    status: string;
    description: string;
    createdAt: string;
    savingAccount?: {
      accountNumber: string;
      customer: { fullName: string };
    } | null;
  }[];
}

export default function TellerDashboardPage() {
  const [data, setData] = useState<TellerDash | null>(null);

  useEffect(() => {
    fetch("/api/teller/dashboard", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setData(d))
      .catch(() => {});
  }, []);

  return (
    <AppShell allowedRoles={["SISWA_TELLER"]}>
      <PageHeader
        title="Dashboard Teller"
        subtitle="Posisi kas loket, balancing neraca SBB, dan ringkasan transaksi Anda hari ini"
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard
          label="Kas Fisik Loket (101)"
          value={formatRupiah(data?.cashSchool)}
          subtext={`Penempatan SBB (${data?.placementCount ?? 1} akun): ${formatRupiah(data?.totalPlacements ?? data?.cashBank)}`}
          icon={<CashStackIcon className="w-6 h-6" />}
          tone="tosca"
        />
        <StatCard
          label="Setoran Anda Hari Ini"
          value={formatRupiah(data?.myStats.depositTotal)}
          subtext={`Total transaksi Anda: ${data?.myStats.txCount ?? 0}`}
          icon={<DepositFlowIcon className="w-6 h-6" />}
          tone="emerald"
        />
        <StatCard
          label="Penarikan Anda Hari Ini"
          value={formatRupiah(data?.myStats.withdrawalTotal)}
          subtext="Mutasi keluar loket"
          icon={<WithdrawFlowIcon className="w-6 h-6" />}
          tone="coral"
        />
        <StatCard
          label="Jurnal Balik Pending"
          value={data?.myStats.pendingReversals ?? 0}
          subtext="Menunggu verifikasi Guru"
          icon={<ReversalShieldIcon className="w-6 h-6" />}
          tone="butter"
        />
      </div>

      {data && data.pendingCloseAccounts.length > 0 && (
        <div className="mb-6 bg-butter-pastel/70 border border-butter-border rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-sm text-butter-text">
            <strong>{data.pendingCloseAccounts.length} rekening</strong> berstatus <strong>PENDING_CLOSE (Rektup)</strong> menunggu penyelesaian di loket.
          </div>
          <Link
            href="/teller/penarikan"
            className="shrink-0 px-3.5 py-2 rounded-lg bg-white border border-butter-border text-xs font-semibold text-butter-text"
          >
            Buka Menu Penarikan
          </Link>
        </div>
      )}

      {/* Balancing Neraca SBB untuk Siswa Teller */}
      {data?.sbbBalances && data.sbbBalances.length > 0 && (
        <div className="mb-6">
          <SbbBalanceSheet
            accounts={data.sbbBalances}
            compact
            title="Posisi Neraca SBB"
          />
        </div>
      )}

      <div className="bg-white border border-mist rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-mist flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">
            Transaksi Anda Hari Ini
          </h2>
          <Link href="/teller/laporan" className="text-xs font-semibold text-tosca hover:underline inline-flex items-center gap-1">
            <Building2 className="w-3.5 h-3.5" />
            Lihat Laporan Teller
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-cloud border-b border-mist text-xs uppercase text-slate-500">
              <tr>
                <th className="text-left px-5 py-3">Kode &amp; Waktu</th>
                <th className="text-left px-4 py-3">Jenis</th>
                <th className="text-left px-4 py-3">Nasabah / Keterangan</th>
                <th className="text-right px-4 py-3">Nominal</th>
                <th className="text-left px-5 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-mist">
              {!data || data.recentTransactions.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-slate-400">
                    Belum ada transaksi pada hari operasional ini.
                  </td>
                </tr>
              ) : (
                data.recentTransactions.map((t) => (
                  <tr key={t.id} className="hover:bg-cloud/50">
                    <td className="px-5 py-3">
                      <div className="font-mono text-xs font-semibold">{t.txCode}</div>
                      <div className="text-[11px] text-slate-500">{formatDateTimeID(t.createdAt)}</div>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={t.txType} label={txTypeLabel(t.txType)} />
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700">
                      {t.savingAccount
                        ? `${t.savingAccount.accountNumber} · ${t.savingAccount.customer.fullName}`
                        : t.description}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums">
                      {formatRupiah(t.amount)}
                    </td>
                    <td className="px-5 py-3">
                      <StatusBadge status={t.status} />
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
