"use client";

import React, { useEffect, useState } from "react";
import { Download, FileSpreadsheet } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { PageHeader, StatusBadge } from "@/components/ui/Primitives";
import { PaginationBar } from "@/components/PaginationBar";
import { SbbBalanceItem, SbbBalanceSheet } from "@/components/SbbBalanceSheet";
import { AccountStatementView } from "@/components/AccountStatementView";
import { formatDateID, formatRupiah, txTypeLabel } from "@/lib/format";
import { exportTableToExcel, exportTableToPdf } from "@/lib/export-docs";

interface ReportPayload {
  transactions: {
    id: number;
    txCode: string;
    businessDate: string;
    txType: string;
    amount: string;
    status: string;
    isPostClosingReversal: boolean;
    description: string;
    savingAccount?: {
      accountNumber: string;
      customer: { fullName: string; classOrUnit: string };
      product: { name: string };
    } | null;
    teller: { userCode: string; fullName: string };
  }[];
  sbbTrialBalance: SbbBalanceItem[];
  trialBalanceSummary: {
    totalDebit: number;
    totalCredit: number;
    isBalanced: boolean;
  };
  tellerPerformance: {
    tellerId: number;
    userCode: string;
    fullName: string;
    txCount: number;
    depositTotal: number;
    withdrawalTotal: number;
    reversalCount: number;
  }[];
  accounts: {
    id: number;
    accountNumber: string;
    customer: { fullName: string };
    product: { name: string };
  }[];
  reversals: {
    id: number;
    requestCode: string;
    reason: string;
    isPostClosing: boolean;
    status: string;
    requestedBy: { fullName: string };
    reviewedBy: { fullName: string } | null;
    originalTx: { txCode: string; amount: string; businessDate: string };
    reversalTx: { txCode: string; businessDate: string } | null;
  }[];
}

export default function GuruReportsPage() {
  const [data, setData] = useState<ReportPayload | null>(null);
  const [tab, setTab] = useState<"transaksi" | "rekening_koran" | "neraca" | "teller" | "reversal">("transaksi");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [accountId, setAccountId] = useState("");
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 15;

  async function loadReports() {
    const params = new URLSearchParams();
    if (startDate) params.set("startDate", startDate);
    if (endDate) params.set("endDate", endDate);
    if (accountId) params.set("accountId", accountId);
    const res = await fetch(`/api/guru/reports?${params.toString()}`, { cache: "no-store" });
    const d = await res.json();
    if (res.ok) {
      setData(d);
      setPage(1);
    }
  }

  useEffect(() => {
    loadReports();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleExportPdf() {
    if (!data) return;
    const periodeLabel =
      startDate || endDate
        ? `Periode: ${startDate || "Awal"} s.d. ${endDate || "Sekarang"}`
        : `Dicetak pada ${formatDateID(new Date())}`;

    if (tab === "transaksi") {
      exportTableToPdf({
        title: "ARSIP LAPORAN TRANSAKSI BANK MINI",
        subtitle: `${periodeLabel} · Total ${data.transactions.length} transaksi (Siap Cetak & Tanda Tangan Pembimbing)`,
        headers: ["Kode", "Tanggal", "Jenis", "Rekening / Nasabah", "Nominal", "Status", "Teller"],
        rows: data.transactions.map((t) => [
          t.txCode,
          formatDateID(t.businessDate),
          txTypeLabel(t.txType),
          t.savingAccount
            ? `${t.savingAccount.accountNumber} - ${t.savingAccount.customer.fullName}`
            : t.description,
          formatRupiah(t.amount),
          t.status,
          t.teller.fullName,
        ]),
        filename: "BMS-Arsip-Laporan-Transaksi",
        withSignatures: true,
      });
    } else if (tab === "neraca") {
      exportTableToPdf({
        title: "NERACA POSISI SUB BUKU BANK (SBB)",
        subtitle: `Total Debit: ${formatRupiah(data.trialBalanceSummary.totalDebit)} | Total Kredit: ${formatRupiah(data.trialBalanceSummary.totalCredit)} (BALANCE)`,
        headers: ["Kode SBB", "Nama Akun", "Kategori", "Total Debit", "Total Kredit", "Saldo"],
        rows: data.sbbTrialBalance.map((s) => [
          s.code,
          s.name,
          s.category,
          formatRupiah(s.totalDebit),
          formatRupiah(s.totalCredit),
          formatRupiah(s.balance),
        ]),
        filename: "BMS-Neraca-Saldo-SBB",
        withSignatures: true,
      });
    } else if (tab === "teller") {
      exportTableToPdf({
        title: "LAPORAN KINERJA PRAKTIK SISWA TELLER",
        subtitle: `SMK Islamiyah — ${periodeLabel}`,
        headers: ["Kode", "Nama Siswa Teller", "Jml Transaksi", "Total Setoran", "Total Penarikan", "Jurnal Balik"],
        rows: data.tellerPerformance.map((t) => [
          t.userCode,
          t.fullName,
          t.txCount,
          formatRupiah(t.depositTotal),
          formatRupiah(t.withdrawalTotal),
          t.reversalCount,
        ]),
        filename: "BMS-Laporan-Kinerja-Teller",
        withSignatures: true,
      });
    } else {
      exportTableToPdf({
        title: "LAPORAN AUDIT JURNAL BALIK (REVERSAL)",
        subtitle: `SMK Islamiyah — ${periodeLabel}`,
        headers: ["Kode Req", "Tx Asal", "Nominal", "Jenis", "Status", "Teller", "Guru"],
        rows: data.reversals.map((r) => [
          r.requestCode,
          r.originalTx.txCode,
          formatRupiah(r.originalTx.amount),
          r.isPostClosing ? "Pasca-Closing" : "Normal",
          r.status,
          r.requestedBy.fullName,
          r.reviewedBy?.fullName ?? "-",
        ]),
        filename: "BMS-Audit-Jurnal-Balik",
        withSignatures: true,
      });
    }
  }

  function handleExportExcel() {
    if (!data) return;
    if (tab === "transaksi") {
      exportTableToExcel({
        sheetName: "Transaksi",
        headers: ["Kode", "Tanggal", "Jenis", "Rekening", "Nasabah", "Nominal", "Status", "Teller", "Keterangan"],
        rows: data.transactions.map((t) => [
          t.txCode,
          t.businessDate.slice(0, 10),
          txTypeLabel(t.txType),
          t.savingAccount?.accountNumber ?? "-",
          t.savingAccount?.customer.fullName ?? "-",
          Number(t.amount),
          t.status,
          t.teller.fullName,
          t.description,
        ]),
        filename: "BMS-Laporan-Transaksi",
      });
    } else if (tab === "neraca") {
      exportTableToExcel({
        sheetName: "Neraca Saldo SBB",
        headers: ["Kode SBB", "Nama Akun", "Kategori", "Total Debit", "Total Kredit", "Saldo"],
        rows: data.sbbTrialBalance.map((s) => [
          s.code,
          s.name,
          s.category,
          s.totalDebit ?? 0,
          s.totalCredit ?? 0,
          s.balance,
        ]),
        filename: "BMS-Neraca-Saldo-SBB",
      });
    } else if (tab === "teller") {
      exportTableToExcel({
        sheetName: "Kinerja Teller",
        headers: ["Kode", "Nama Siswa Teller", "Jml Transaksi", "Total Setoran", "Total Penarikan", "Jurnal Balik"],
        rows: data.tellerPerformance.map((t) => [
          t.userCode,
          t.fullName,
          t.txCount,
          t.depositTotal,
          t.withdrawalTotal,
          t.reversalCount,
        ]),
        filename: "BMS-Laporan-Kinerja-Teller",
      });
    } else {
      exportTableToExcel({
        sheetName: "Audit Reversal",
        headers: ["Kode Req", "Tx Asal", "Nominal", "Pasca-Closing", "Status", "Alasan", "Teller", "Guru"],
        rows: data.reversals.map((r) => [
          r.requestCode,
          r.originalTx.txCode,
          Number(r.originalTx.amount),
          r.isPostClosing ? "Ya" : "Tidak",
          r.status,
          r.reason,
          r.requestedBy.fullName,
          r.reviewedBy?.fullName ?? "-",
        ]),
        filename: "BMS-Audit-Jurnal-Balik",
      });
    }
  }

  const allTxs = data?.transactions ?? [];
  const pagedTxs = allTxs.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <AppShell allowedRoles={["GURU_PEMBINA"]}>
      <PageHeader
        title="Laporan Lengkap & Arsip Fisik"
        subtitle="Ekspor PDF resmi dilengkapi kolom tanda tangan Pembimbing & Teller untuk arsip fisik sekolah"
        action={
          tab !== "rekening_koran" ? (
            <div className="flex items-center gap-2">
              <button
                onClick={handleExportPdf}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-tosca hover:bg-tosca-hover text-white text-xs font-semibold"
              >
                <Download className="w-3.5 h-3.5" />
                Cetak Arsip PDF (TTD)
              </button>
              <button
                onClick={handleExportExcel}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-mist hover:bg-tosca-pastel text-slate-700 text-xs font-semibold"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Unduh Excel
              </button>
            </div>
          ) : undefined
        }
      />

      {tab !== "rekening_koran" && (
        <div className="bg-white border border-mist rounded-xl p-4 mb-5 flex flex-wrap gap-3 items-end">
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Dari Tanggal</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="px-3 py-2 rounded-lg border border-mist text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Sampai Tanggal</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="px-3 py-2 rounded-lg border border-mist text-xs"
            />
          </div>
          <div className="min-w-[230px]">
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Filter Rekening (Opsional)</label>
            <select
              value={accountId}
              onChange={(e) => setAccountId(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-mist text-xs bg-white"
            >
              <option value="">Semua Rekening</option>
              {(data?.accounts || []).map((a) => (
                <option key={a.id} value={a.id}>
                  {a.accountNumber} — {a.customer.fullName}
                </option>
              ))}
            </select>
          </div>
          <button
            onClick={loadReports}
            className="px-4 py-2 rounded-lg bg-emeraldDeep text-white text-xs font-semibold"
          >
            Terapkan Filter
          </button>
        </div>
      )}

      <div className="inline-flex flex-wrap p-1 rounded-xl bg-white border border-mist mb-5 gap-1">
        {(
          [
            ["transaksi", "Daftar Transaksi"],
            ["rekening_koran", "Rekening Koran (Saldo Pindahan)"],
            ["neraca", "Neraca SBB (Aktiva & Pasiva)"],
            ["teller", "Kinerja Siswa Teller"],
            ["reversal", "Audit Jurnal Balik"],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={`px-4 py-2 rounded-lg text-xs font-semibold ${
              tab === k ? "bg-tosca text-white" : "text-slate-600 hover:bg-cloud"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "transaksi" && (
        <div className="bg-white border border-mist rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-cloud border-b border-mist text-xs uppercase text-slate-500">
                <tr>
                  <th className="text-left px-4 py-3">Kode &amp; Tgl</th>
                  <th className="text-left px-3 py-3">Jenis</th>
                  <th className="text-left px-3 py-3">Rekening / Keterangan</th>
                  <th className="text-right px-3 py-3">Nominal</th>
                  <th className="text-left px-3 py-3">Status</th>
                  <th className="text-left px-4 py-3">Teller</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-mist">
                {pagedTxs.map((t) => (
                  <tr key={t.id} className="hover:bg-cloud/50">
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="font-mono text-xs font-semibold">{t.txCode}</div>
                      <div className="text-[11px] text-slate-500">{formatDateID(t.businessDate)}</div>
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <StatusBadge status={t.txType} label={txTypeLabel(t.txType)} />
                    </td>
                    <td className="px-3 py-3 text-xs">
                      {t.savingAccount && (
                        <div className="font-semibold text-slate-900">
                          {t.savingAccount.accountNumber} · {t.savingAccount.customer.fullName}
                        </div>
                      )}
                      <div className="text-slate-500">{t.description}</div>
                    </td>
                    <td className="px-3 py-3 text-right font-semibold tabular-nums whitespace-nowrap">
                      {formatRupiah(t.amount)}
                    </td>
                    <td className="px-3 py-3">
                      <StatusBadge status={t.status} />
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                      {t.teller.fullName}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <PaginationBar
            page={page}
            totalItems={allTxs.length}
            pageSize={PAGE_SIZE}
            onPageChange={setPage}
          />
        </div>
      )}

      {tab === "rekening_koran" && <AccountStatementView />}

      {tab === "neraca" && data && (
        <SbbBalanceSheet
          accounts={data.sbbTrialBalance}
          title="Neraca Posisi Keuangan SBB (Aktiva & Pasiva)"
        />
      )}

      {tab === "teller" && (
        <div className="bg-white border border-mist rounded-xl overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-cloud border-b border-mist text-xs uppercase text-slate-500">
              <tr>
                <th className="text-left px-5 py-3">Kode &amp; Siswa Teller</th>
                <th className="text-right px-4 py-3">Jumlah Tx</th>
                <th className="text-right px-4 py-3">Total Setoran</th>
                <th className="text-right px-4 py-3">Total Penarikan</th>
                <th className="text-right px-5 py-3">Jurnal Balik</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-mist">
              {(data?.tellerPerformance || []).map((t) => (
                <tr key={t.tellerId}>
                  <td className="px-5 py-3.5">
                    <div className="font-semibold text-slate-900">{t.fullName}</div>
                    <div className="text-xs font-mono text-slate-500">{t.userCode}</div>
                  </td>
                  <td className="px-4 py-3.5 text-right tabular-nums">{t.txCount}</td>
                  <td className="px-4 py-3.5 text-right tabular-nums text-emerald-700 font-medium">
                    {formatRupiah(t.depositTotal)}
                  </td>
                  <td className="px-4 py-3.5 text-right tabular-nums text-rose-700 font-medium">
                    {formatRupiah(t.withdrawalTotal)}
                  </td>
                  <td className="px-5 py-3.5 text-right tabular-nums">{t.reversalCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "reversal" && (
        <div className="bg-white border border-mist rounded-xl overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-cloud border-b border-mist text-xs uppercase text-slate-500">
              <tr>
                <th className="text-left px-5 py-3">Kode &amp; Tx Asal</th>
                <th className="text-right px-4 py-3">Nominal</th>
                <th className="text-left px-4 py-3">Status</th>
                <th className="text-left px-4 py-3">Alasan</th>
                <th className="text-left px-5 py-3">Pelaku</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-mist">
              {(data?.reversals || []).map((r) => (
                <tr key={r.id}>
                  <td className="px-5 py-3">
                    <div className="font-mono text-xs font-semibold">{r.requestCode}</div>
                    <div className="text-xs text-slate-500 font-mono">Asal: {r.originalTx.txCode}</div>
                  </td>
                  <td className="px-4 py-3 text-right font-semibold tabular-nums">
                    {formatRupiah(r.originalTx.amount)}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={r.status} />
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600 max-w-xs">{r.reason}</td>
                  <td className="px-5 py-3 text-xs text-slate-600">
                    Teller: {r.requestedBy.fullName}
                    {r.reviewedBy ? ` · Guru: ${r.reviewedBy.fullName}` : ""}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AppShell>
  );
}
