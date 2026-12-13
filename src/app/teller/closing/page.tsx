"use client";

import React, { useEffect, useState } from "react";
import { CheckSquare, Download, Wallet } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useSession } from "@/components/SessionContext";
import { AlertBanner, PageHeader, StatCard } from "@/components/ui/Primitives";
import { formatDateID, formatRupiah } from "@/lib/format";
import { exportDailyCashCountPdf } from "@/lib/export-docs";

interface ClosingSummary {
  openDay: { id: number; businessDate: string; openingCashBalance: string };
  systemCashBalance: number;
  txCount: number;
  totalDeposit: number;
  totalWithdrawal: number;
  totalBankPlacement: number;
  totalBankWithdrawal: number;
  pendingReversals: number;
}

export default function TellerClosingPage() {
  const { user, refreshSession } = useSession();
  const [summary, setSummary] = useState<ClosingSummary | null>(null);
  const [physicalCash, setPhysicalCash] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState<{ type: "success" | "error" | "warning"; text: string } | null>(null);

  async function loadSummary() {
    const res = await fetch("/api/teller/closing", { cache: "no-store" });
    const d = await res.json();
    if (res.ok) {
      setSummary(d);
      setPhysicalCash(String(d.systemCashBalance ?? 0));
    } else {
      setMsg({ type: "error", text: d.error || "Gagal memuat data closing." });
    }
  }

  useEffect(() => {
    loadSummary();
  }, []);

  const variance = summary ? (Number(physicalCash) || 0) - summary.systemCashBalance : 0;

  async function handleClosing(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setMsg(null);
    try {
      const res = await fetch("/api/teller/closing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          physicalCashCount: Number(physicalCash),
          closingNotes: notes,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        setMsg({ type: "error", text: d.error || "Closing gagal diproses." });
        return;
      }
      setMsg({ type: "success", text: d.message });
      setNotes("");
      await refreshSession();
      await loadSummary();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AppShell allowedRoles={["SISWA_TELLER"]}>
      <PageHeader
        title="Closing Harian (Tutup Buku)"
        subtitle={
          summary
            ? `Rekonsiliasi kas fisik dan penutupan tanggal operasional ${formatDateID(summary.openDay.businessDate)}`
            : "Rekonsiliasi kas fisik dan tutup buku harian"
        }
      />

      {msg && <AlertBanner type={msg.type} message={msg.text} onClose={() => setMsg(null)} />}

      {summary && summary.pendingReversals > 0 && (
        <AlertBanner
          type="warning"
          message={`Masih terdapat ${summary.pendingReversals} permintaan Jurnal Balik berstatus PENDING. Selesaikan bersama Guru Pembina sebelum melakukan Closing Harian.`}
        />
      )}

      {summary && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <StatCard
              label="Kas Awal Hari Ini"
              value={formatRupiah(summary.openDay.openingCashBalance)}
              icon={<Wallet className="w-5 h-5" />}
              tone="slate"
            />
            <StatCard
              label="Setoran Hari Ini"
              value={formatRupiah(summary.totalDeposit)}
              subtext={`Total ${summary.txCount} transaksi`}
              icon={<Wallet className="w-5 h-5" />}
              tone="emerald"
            />
            <StatCard
              label="Penarikan Hari Ini"
              value={formatRupiah(summary.totalWithdrawal)}
              subtext={`Penempatan Bank: ${formatRupiah(summary.totalBankPlacement)}`}
              icon={<Wallet className="w-5 h-5" />}
              tone="coral"
            />
            <StatCard
              label="Saldo Kas Akhir Sistem (101)"
              value={formatRupiah(summary.systemCashBalance)}
              icon={<CheckSquare className="w-5 h-5" />}
              tone="tosca"
            />
          </div>

          <form
            onSubmit={handleClosing}
            className="max-w-xl bg-white border border-mist rounded-xl p-6 space-y-4"
          >
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Hasil Hitung Fisik Uang Kas di Loket / Brankas (Rp)
              </label>
              <input
                type="number"
                required
                min={0}
                value={physicalCash}
                onChange={(e) => setPhysicalCash(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-mist text-sm tabular-nums font-semibold"
              />
            </div>

            <div
              className={`p-3.5 rounded-xl border text-sm flex justify-between items-center ${
                variance === 0
                  ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                  : "bg-rose-50 border-rose-200 text-rose-900"
              }`}
            >
              <span className="font-medium">Selisih Kas (Fisik − Sistem)</span>
              <span className="font-bold tabular-nums">
                {formatRupiah(variance)} {variance === 0 ? "(Balance)" : ""}
              </span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Catatan Closing {variance !== 0 ? "(Wajib diisi min. 10 karakter karena ada selisih)" : "(Opsional)"}
              </label>
              <textarea
                rows={3}
                required={variance !== 0}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Contoh: Hitung fisik uang pecahan sesuai dengan saldo sistem"
                className="w-full px-3.5 py-2.5 rounded-lg border border-mist text-sm"
              />
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              <button
                type="submit"
                disabled={submitting || summary.pendingReversals > 0}
                className="flex-1 py-2.5 px-4 rounded-lg bg-tosca hover:bg-tosca-hover text-white text-sm font-semibold disabled:opacity-50"
              >
                {submitting ? "Memproses Closing & Auto-Backup..." : "Proses Closing & Pindah Tanggal"}
              </button>
              <button
                type="button"
                onClick={() =>
                  exportDailyCashCountPdf({
                    businessDate: summary.openDay.businessDate,
                    openingCash: Number(summary.openDay.openingCashBalance),
                    totalDeposit: summary.totalDeposit,
                    totalWithdrawal: summary.totalWithdrawal,
                    totalBankPlacement: summary.totalBankPlacement,
                    systemCash: summary.systemCashBalance,
                    physicalCash: Number(physicalCash) || 0,
                    variance,
                    notes: notes || "Balance sesuai hitung fisik kas",
                    txCount: summary.txCount,
                    tellerName: user?.fullName,
                  })
                }
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-white border border-mist hover:bg-tosca-pastel text-tosca text-xs font-semibold"
              >
                <Download className="w-3.5 h-3.5" />
                Cetak Cash Count PDF (TTD)
              </button>
            </div>
          </form>
        </>
      )}
    </AppShell>
  );
}
