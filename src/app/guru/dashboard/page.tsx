"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { RotateCcw } from "lucide-react";
import {
  BankBuildingIcon,
  CashStackIcon,
  CustomersGroupIcon,
  VaultIcon,
} from "@/components/ui/BankIcons";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AppShell } from "@/components/AppShell";
import { PageHeader, StatCard, StatusBadge } from "@/components/ui/Primitives";
import { formatDateID, formatRupiah, txTypeLabel } from "@/lib/format";

interface GuruDash {
  summary: {
    totalDpk: number;
    cashSchool: number;
    cashBank: number;
    totalPlacements?: number;
    placementCount?: number;
    totalAssets?: number;
    suspenseRektup: number;
    totalTransactions: number;
    pendingReversals: number;
    activeAccountsCount: number;
    totalCustomers: number;
  };
  assetBreakdown?: { code: string; name: string; balance: number }[];
  monthlyTrend: { period: string; setoran: number; penarikan: number }[];
  dailyTrend: { period: string; setoran: number; penarikan: number }[];
  productBreakdown: { name: string; code: string; accounts: number; totalBalance: number }[];
  recentTransactions: {
    id: number;
    txCode: string;
    txType: string;
    amount: string;
    status: string;
    businessDate: string;
    description: string;
    savingAccount?: {
      accountNumber: string;
      customer: { fullName: string };
    } | null;
    teller: { fullName: string; userCode: string };
  }[];
}

const PIE_COLORS = ["#0F766E", "#14B8A6", "#EAB308", "#0B3B36"];
const ASSET_BAR_COLORS = [
  "bg-tosca",
  "bg-amber-400",
  "bg-emerald-500",
  "bg-sky-500",
  "bg-teal-400",
  "bg-indigo-400",
];
const ASSET_DOT_COLORS = [
  "#0F766E",
  "#FBBF24",
  "#10B981",
  "#0EA5E9",
  "#2DD4BF",
  "#818CF8",
];

export default function GuruDashboardPage() {
  const [data, setData] = useState<GuruDash | null>(null);
  const [trendMode, setTrendMode] = useState<"monthly" | "daily">("monthly");

  useEffect(() => {
    fetch("/api/guru/dashboard", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setData(d))
      .catch(() => {});
  }, []);

  const assetBreakdown = data?.assetBreakdown ?? [];
  const totalPlacements = data?.summary.totalPlacements ?? data?.summary.cashBank ?? 0;
  const placementCount =
    data?.summary.placementCount ?? assetBreakdown.filter((a) => a.code !== "101").length;
  const totalAssets =
    data?.summary.totalAssets ?? (data?.summary.cashSchool ?? 0) + totalPlacements;
  const schoolPct =
    totalAssets > 0 ? Math.round(((data?.summary.cashSchool ?? 0) / totalAssets) * 100) : 0;
  const placementPct = totalAssets > 0 ? Math.max(0, 100 - schoolPct) : 0;
  const chartData = trendMode === "monthly" ? data?.monthlyTrend ?? [] : data?.dailyTrend ?? [];

  return (
    <AppShell allowedRoles={["GURU_PEMBINA"]}>
      <PageHeader
        title="Dashboard Keuangan"
        subtitle="Analisis dana tabungan 6 bulan, komposisi produk, dan sebaran aktiva SBB SMK XYZ"
        action={
          data && data.summary.pendingReversals > 0 ? (
            <Link
              href="/guru/jurnal-balik"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-butter-pastel border border-butter-border text-butter-text text-sm font-semibold hover:bg-amber-100 transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              {data.summary.pendingReversals} Jurnal Balik Menunggu
            </Link>
          ) : undefined
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard
          label="Total Dana Nasabah (DPK)"
          value={formatRupiah(data?.summary.totalDpk)}
          subtext={`Tampungan Rektup (209): ${formatRupiah(data?.summary.suspenseRektup)}`}
          icon={<VaultIcon className="w-6 h-6" />}
          tone="tosca"
        />
        <StatCard
          label="Kas Fisik Sekolah (101)"
          value={formatRupiah(data?.summary.cashSchool)}
          subtext={`${schoolPct}% dari total aktiva SBB`}
          icon={<CashStackIcon className="w-6 h-6" />}
          tone="emerald"
        />
        <StatCard
          label="Total Penempatan Aktiva"
          value={formatRupiah(totalPlacements)}
          subtext={`${placementPct}% pada ${placementCount} akun SBB penempatan`}
          icon={<BankBuildingIcon className="w-6 h-6" />}
          tone="butter"
        />
        <StatCard
          label="Nasabah / Rekening / Tx"
          value={`${data?.summary.totalCustomers ?? 0} / ${data?.summary.activeAccountsCount ?? 0}`}
          subtext={`Total ${data?.summary.totalTransactions ?? 0} transaksi tercatat`}
          icon={<CustomersGroupIcon className="w-6 h-6" />}
          tone="slate"
        />
      </div>

      {/* Distribusi Seluruh SBB Aktiva (Dinamis: 101, 102, 103, dst.) */}
      <div className="bg-white border border-mist rounded-xl p-5 mb-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-600">
            Distribusi Posisi Aktiva &amp; Penempatan SBB ({assetBreakdown.length} Akun Aktiva)
          </span>
          <span className="text-xs font-semibold text-slate-700 tabular-nums">
            Total Aktiva: {formatRupiah(totalAssets)}
          </span>
        </div>
        <div className="w-full h-3.5 rounded-full bg-cloud overflow-hidden flex">
          {assetBreakdown.map((a, idx) => {
            const pct = totalAssets > 0 ? (a.balance / totalAssets) * 100 : 0;
            if (pct <= 0) return null;
            return (
              <div
                key={a.code}
                style={{ width: `${pct}%` }}
                className={`${ASSET_BAR_COLORS[idx % ASSET_BAR_COLORS.length]} h-full transition-all duration-500`}
                title={`${a.code} ${a.name}: ${formatRupiah(a.balance)} (${pct.toFixed(1)}%)`}
              />
            );
          })}
        </div>
        {assetBreakdown.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 mt-3.5">
            {assetBreakdown.map((a, idx) => {
              const pct = totalAssets > 0 ? ((a.balance / totalAssets) * 100).toFixed(1) : "0.0";
              return (
                <div
                  key={a.code}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-cloud/70 border border-mist text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: ASSET_DOT_COLORS[idx % ASSET_DOT_COLORS.length] }}
                    />
                    <span className="font-mono font-semibold text-slate-700 shrink-0">{a.code}</span>
                    <span className="truncate text-slate-600" title={a.name}>
                      {a.name}
                    </span>
                  </div>
                  <div className="text-right shrink-0 tabular-nums">
                    <span className="font-semibold text-slate-900">{formatRupiah(a.balance)}</span>
                    <span className="text-[11px] text-slate-500 ml-1">({pct}%)</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Grafik Interaktif */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mb-6">
        <div className="lg:col-span-7 bg-white border border-mist rounded-xl p-5">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="text-sm font-semibold text-slate-900">
              Tren Setoran vs Penarikan
            </h2>
            <div className="inline-flex p-0.5 rounded-lg bg-cloud border border-mist text-xs">
              <button
                onClick={() => setTrendMode("monthly")}
                className={`px-3 py-1 rounded-md font-medium ${
                  trendMode === "monthly" ? "bg-tosca text-white" : "text-slate-600"
                }`}
              >
                6 Bulan
              </button>
              <button
                onClick={() => setTrendMode("daily")}
                className={`px-3 py-1 rounded-md font-medium ${
                  trendMode === "daily" ? "bg-tosca text-white" : "text-slate-600"
                }`}
              >
                14 Hari
              </button>
            </div>
          </div>
          <div className="h-64">
            {chartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2ECEA" />
                  <XAxis dataKey="period" tick={{ fontSize: 11, fill: "#64748B" }} />
                  <YAxis tick={{ fontSize: 11, fill: "#64748B" }} />
                  <Tooltip
                    formatter={(val: number) => formatRupiah(val)}
                    contentStyle={{
                      borderRadius: "10px",
                      border: "1px solid #DCE7E5",
                      fontSize: "12px",
                    }}
                  />
                  <Bar dataKey="setoran" name="Setoran" fill="#0F766E" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="penarikan" name="Penarikan" fill="#F43F5E" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-sm text-slate-400">
                Memuat grafik...
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-mist rounded-xl p-5 flex flex-col justify-between">
          <h2 className="text-sm font-semibold text-slate-900 mb-2">
            Komposisi Dana per Produk Tabungan
          </h2>
          <div className="h-48">
            {data && data.productBreakdown.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data.productBreakdown}
                    dataKey="totalBalance"
                    nameKey="name"
                    innerRadius={45}
                    outerRadius={75}
                    paddingAngle={3}
                  >
                    {data.productBreakdown.map((_, idx) => (
                      <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(val: number) => formatRupiah(val)} />
                </PieChart>
              </ResponsiveContainer>
            ) : null}
          </div>
          <div className="space-y-1.5 mt-2">
            {(data?.productBreakdown ?? []).map((p, idx) => (
              <div key={p.code} className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                  />
                  <span className="truncate text-slate-700">{p.name}</span>
                </div>
                <span className="font-semibold tabular-nums text-slate-900 shrink-0">
                  {formatRupiah(p.totalBalance)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Transaksi Terbaru */}
      <div className="bg-white border border-mist rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-mist flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">
            Mutasi Transaksi Terbaru
          </h2>
          <Link href="/guru/laporan" className="text-xs font-semibold text-tosca hover:underline">
            Buka Laporan Lengkap →
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-cloud border-b border-mist text-xs uppercase text-slate-500">
              <tr>
                <th className="text-left px-5 py-2.5">Kode &amp; Tgl</th>
                <th className="text-left px-3 py-2.5">Jenis</th>
                <th className="text-left px-3 py-2.5">Nasabah / Keterangan</th>
                <th className="text-left px-3 py-2.5">Teller</th>
                <th className="text-right px-5 py-2.5">Nominal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-mist">
              {(data?.recentTransactions || []).map((tx) => (
                <tr key={tx.id} className="hover:bg-cloud/50">
                  <td className="px-5 py-2.5">
                    <div className="font-mono text-xs font-semibold text-slate-900">
                      {tx.txCode}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {formatDateID(tx.businessDate)}
                    </div>
                  </td>
                  <td className="px-3 py-2.5">
                    <StatusBadge status={tx.txType} label={txTypeLabel(tx.txType)} />
                  </td>
                  <td className="px-3 py-2.5 text-xs text-slate-700 max-w-xs truncate">
                    {tx.savingAccount
                      ? `${tx.savingAccount.customer.fullName} (${tx.savingAccount.accountNumber})`
                      : tx.description}
                  </td>
                  <td className="px-3 py-2.5 text-xs text-slate-600">{tx.teller.fullName}</td>
                  <td className="px-5 py-2.5 text-right font-semibold tabular-nums text-slate-900">
                    {formatRupiah(tx.amount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
