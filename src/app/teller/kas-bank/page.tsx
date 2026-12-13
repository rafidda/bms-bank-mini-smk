"use client";

import React, { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { BankBuildingIcon, CashStackIcon } from "@/components/ui/BankIcons";
import { AppShell } from "@/components/AppShell";
import { AlertBanner, PageHeader, StatCard, StatusBadge } from "@/components/ui/Primitives";
import { SbbBalanceItem, SbbBalanceSheet } from "@/components/SbbBalanceSheet";
import { formatDateID, formatRupiah, txTypeLabel } from "@/lib/format";
import { downloadTransactionSlipPdf, SlipData } from "@/lib/export-docs";

interface BankHistory {
  id: number;
  txCode: string;
  txType: string;
  businessDate: string;
  amount: string;
  referenceNo: string | null;
  description: string;
  status: string;
  teller: { fullName: string };
}

export default function TellerBankTransferPage() {
  const [cashSchool, setCashSchool] = useState(0);
  const [cashBank, setCashBank] = useState(0);
  const [sbbBalances, setSbbBalances] = useState<SbbBalanceItem[]>([]);
  const [history, setHistory] = useState<BankHistory[]>([]);
  const [direction, setDirection] = useState<"BANK_PLACEMENT" | "BANK_WITHDRAWAL">("BANK_PLACEMENT");
  const [amount, setAmount] = useState("");
  const [referenceNo, setReferenceNo] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [lastSlip, setLastSlip] = useState<SlipData | null>(null);

  async function loadData() {
    const res = await fetch("/api/teller/bank-transfer", { cache: "no-store" });
    const d = await res.json();
    if (res.ok) {
      setCashSchool(d.cashSchool ?? 0);
      setCashBank(d.cashBank ?? 0);
      setSbbBalances(d.sbbBalances || []);
      setHistory(d.history || []);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setMsg(null);
    setLastSlip(null);
    try {
      const res = await fetch("/api/teller/bank-transfer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          direction,
          amount: Number(amount),
          referenceNo,
          description,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        setMsg({ type: "error", text: d.error || "Gagal memproses mutasi kas bank." });
        return;
      }
      setMsg({
        type: "success",
        text: `Mutasi ${d.transaction.txCode} sebesar ${formatRupiah(d.transaction.amount)} berhasil dicatat.`,
      });
      setLastSlip({
        txCode: d.transaction.txCode,
        journalNo: d.journal.journalNo,
        txType: d.transaction.txType,
        businessDate: d.transaction.businessDate,
        amount: Number(d.transaction.amount),
        referenceNo: d.transaction.referenceNo,
        description: d.transaction.description,
        journalLines: d.journal.lines.map(
          (l: { sbbAccount: { code: string; name: string }; debit: string; credit: string }) => ({
            code: l.sbbAccount.code,
            name: l.sbbAccount.name,
            debit: Number(l.debit),
            credit: Number(l.credit),
          })
        ),
      });
      setAmount("");
      setReferenceNo("");
      setDescription("");
      await loadData();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AppShell allowedRoles={["SISWA_TELLER"]}>
      <PageHeader
        title="Kas Bank Umum (SBB 101 ↔ 102)"
        subtitle="Penempatan kelebihan kas fisik sekolah ke Bank Umum atau penarikan suplai kas"
      />

      {msg && <AlertBanner type={msg.type} message={msg.text} onClose={() => setMsg(null)} />}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
        <StatCard
          label="Kas Fisik Sekolah (SBB 101)"
          value={formatRupiah(cashSchool)}
          icon={<CashStackIcon className="w-6 h-6" />}
          tone="tosca"
        />
        <StatCard
          label="Penempatan Bank Umum (SBB 102)"
          value={formatRupiah(cashBank)}
          icon={<BankBuildingIcon className="w-6 h-6" />}
          tone="butter"
        />
      </div>

      {sbbBalances.length > 0 && (
        <div className="mb-6">
          <SbbBalanceSheet
            accounts={sbbBalances}
            compact
            title="Posisi Neraca SBB"
          />
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 bg-white border border-mist rounded-xl p-6 space-y-4"
        >
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Jenis Mutasi Kas
            </label>
            <select
              value={direction}
              onChange={(e) => setDirection(e.target.value as "BANK_PLACEMENT" | "BANK_WITHDRAWAL")}
              className="w-full px-3.5 py-2.5 rounded-lg border border-mist bg-white text-sm"
            >
              <option value="BANK_PLACEMENT">Penempatan Kas Sekolah → Bank Umum (101 → 102)</option>
              <option value="BANK_WITHDRAWAL">Penarikan Suplai Bank Umum → Kas Sekolah (102 → 101)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Nominal (Rp)
            </label>
            <input
              type="number"
              required
              min={10000}
              max={direction === "BANK_PLACEMENT" ? cashSchool : cashBank}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-mist text-sm tabular-nums font-semibold"
            />
            {Number(amount) > (direction === "BANK_PLACEMENT" ? cashSchool : cashBank) && (
              <p className="text-[11px] font-medium text-rose-700 mt-1.5">
                Nominal melebihi saldo {direction === "BANK_PLACEMENT" ? "Kas Fisik Sekolah (101)" : "Bank Umum (102)"} sebesar{" "}
                {formatRupiah(direction === "BANK_PLACEMENT" ? cashSchool : cashBank)}.
              </p>
            )}
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Nomor Bukti Setor / Tarik Bank (Wajib)
            </label>
            <input
              type="text"
              required
              placeholder="Contoh: BSI-20261213-004"
              value={referenceNo}
              onChange={(e) => setReferenceNo(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-mist text-sm font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Keterangan
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Contoh: Penempatan kas akhir pekan ke BSI"
              className="w-full px-3.5 py-2.5 rounded-lg border border-mist text-sm"
            />
          </div>
          <div className="pt-2 flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={
                submitting ||
                Number(amount) <= 0 ||
                Number(amount) > (direction === "BANK_PLACEMENT" ? cashSchool : cashBank)
              }
              className="px-5 py-2.5 rounded-lg bg-tosca hover:bg-tosca-hover text-white text-sm font-semibold disabled:opacity-50"
            >
              {submitting ? "Memposting..." : "Catat Mutasi Kas Bank"}
            </button>
            {lastSlip && (
              <button
                type="button"
                onClick={() => downloadTransactionSlipPdf(lastSlip)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg bg-white border border-mist text-tosca text-xs font-semibold"
              >
                <Download className="w-3.5 h-3.5" />
                Slip PDF
              </button>
            )}
          </div>
        </form>

        <div className="lg:col-span-7 bg-white border border-mist rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-mist">
            <h2 className="text-sm font-semibold text-slate-900">Riwayat Mutasi Kas Bank Umum</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-cloud border-b border-mist text-xs uppercase text-slate-500">
                <tr>
                  <th className="text-left px-4 py-3">Kode &amp; Tgl</th>
                  <th className="text-left px-3 py-3">Jenis</th>
                  <th className="text-left px-3 py-3">No. Bukti</th>
                  <th className="text-right px-4 py-3">Nominal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-mist">
                {history.map((h) => (
                  <tr key={h.id}>
                    <td className="px-4 py-3">
                      <div className="font-mono text-xs font-semibold">{h.txCode}</div>
                      <div className="text-[11px] text-slate-500">{formatDateID(h.businessDate)}</div>
                    </td>
                    <td className="px-3 py-3">
                      <StatusBadge status={h.txType} label={txTypeLabel(h.txType)} />
                    </td>
                    <td className="px-3 py-3 font-mono text-xs text-slate-600">{h.referenceNo ?? "-"}</td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums">
                      {formatRupiah(h.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
