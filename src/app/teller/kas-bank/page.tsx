"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight, Download } from "lucide-react";
import { BankBuildingIcon, CashStackIcon } from "@/components/ui/BankIcons";
import { AppShell } from "@/components/AppShell";
import { AlertBanner, PageHeader, StatCard, StatusBadge } from "@/components/ui/Primitives";
import { SbbBalanceItem, SbbBalanceSheet } from "@/components/SbbBalanceSheet";
import { formatDateID, formatRupiah, txTypeLabel } from "@/lib/format";
import { downloadTransactionSlipPdf, SlipData } from "@/lib/export-docs";

interface JournalLineItem {
  debit: string;
  credit: string;
  sbbAccount: { code: string; name: string };
}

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
  journalEntry?: {
    lines: JournalLineItem[];
  } | null;
}

type TransferMode = "PLACEMENT" | "WITHDRAWAL" | "INTER_ASSET";

export default function TellerBankTransferPage() {
  const [cashSchool, setCashSchool] = useState(0);
  const [sbbBalances, setSbbBalances] = useState<SbbBalanceItem[]>([]);
  const [history, setHistory] = useState<BankHistory[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalHistory, setTotalHistory] = useState(0);

  const [mode, setMode] = useState<TransferMode>("PLACEMENT");
  const [sourceSbbCode, setSourceSbbCode] = useState("101");
  const [targetSbbCode, setTargetSbbCode] = useState("102");
  const [amount, setAmount] = useState("");
  const [referenceNo, setReferenceNo] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [lastSlip, setLastSlip] = useState<SlipData | null>(null);

  const assetAccounts = useMemo(
    () => sbbBalances.filter((s) => s.category === "ASSET"),
    [sbbBalances]
  );
  const nonCashAssets = useMemo(
    () => assetAccounts.filter((s) => s.code !== "101"),
    [assetAccounts]
  );

  const totalNonCashAsset = useMemo(
    () => nonCashAssets.reduce((sum, a) => sum + Number(a.balance || 0), 0),
    [nonCashAssets]
  );

  const loadData = useCallback(async (targetPage = 1) => {
    const res = await fetch(`/api/teller/bank-transfer?page=${targetPage}&limit=10`, {
      cache: "no-store",
    });
    const d = await res.json();
    if (res.ok) {
      setCashSchool(d.cashSchool ?? 0);
      setSbbBalances(d.sbbBalances || []);
      setHistory(d.history || []);
      if (d.pagination) {
        setPage(d.pagination.page);
        setTotalPages(d.pagination.totalPages);
        setTotalHistory(d.pagination.total);
      }
    }
  }, []);

  useEffect(() => {
    loadData(1);
  }, [loadData]);

  // Sinkronkan pilihan default sumber & tujuan saat mode mutasi berubah
  function handleModeChange(newMode: TransferMode) {
    setMode(newMode);
    const firstNonCash = nonCashAssets[0]?.code || "102";
    const secondNonCash = nonCashAssets[1]?.code || firstNonCash;
    if (newMode === "PLACEMENT") {
      setSourceSbbCode("101");
      setTargetSbbCode(firstNonCash);
    } else if (newMode === "WITHDRAWAL") {
      setSourceSbbCode(firstNonCash);
      setTargetSbbCode("101");
    } else {
      setSourceSbbCode(firstNonCash);
      setTargetSbbCode(secondNonCash !== firstNonCash ? secondNonCash : "101");
    }
  }

  const sourceAccount = assetAccounts.find((a) => a.code === sourceSbbCode);
  const targetAccount = assetAccounts.find((a) => a.code === targetSbbCode);
  const availableBalance = Number(sourceAccount?.balance ?? 0);
  const numericAmount = Number(amount);
  const isOverBalance = numericAmount > availableBalance;
  const isSameAccount = sourceSbbCode === targetSbbCode;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isSameAccount || isOverBalance) return;
    setSubmitting(true);
    setMsg(null);
    setLastSlip(null);
    try {
      const res = await fetch("/api/teller/bank-transfer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourceSbbCode,
          targetSbbCode,
          amount: numericAmount,
          referenceNo,
          description,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        setMsg({ type: "error", text: d.error || "Gagal memproses mutasi kas & SBB." });
        return;
      }
      setMsg({
        type: "success",
        text: `Mutasi ${d.transaction.txCode} (${sourceSbbCode} → ${targetSbbCode}) sebesar ${formatRupiah(d.transaction.amount)} berhasil dicatat.`,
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
      await loadData(1);
    } finally {
      setSubmitting(false);
    }
  }

  function getTransferFlow(h: BankHistory) {
    const lines = h.journalEntry?.lines || [];
    const debitLine = lines.find((l) => Number(l.debit) > 0);
    const creditLine = lines.find((l) => Number(l.credit) > 0);
    if (debitLine && creditLine) {
      return `${creditLine.sbbAccount.code} → ${debitLine.sbbAccount.code}`;
    }
    return h.txType === "BANK_PLACEMENT" ? "101 → 102" : "102 → 101";
  }

  return (
    <AppShell allowedRoles={["SISWA_TELLER"]}>
      <PageHeader
        title="Mutasi Kas & Penempatan SBB"
        subtitle="Penempatan dana, penarikan suplai kas, atau pemindahbukuan antar akun SBB Aktiva"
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
          label={`Total Penempatan / Aktiva Non-Kas (${nonCashAssets.length} SBB)`}
          value={formatRupiah(totalNonCashAsset)}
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
              Jenis Transaksi Mutasi SBB
            </label>
            <select
              value={mode}
              onChange={(e) => handleModeChange(e.target.value as TransferMode)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-mist bg-white text-sm"
            >
              <option value="PLACEMENT">Penempatan Dana (Kas 101 → Bank / Investasi)</option>
              <option value="WITHDRAWAL">Penarikan / Pencairan (Bank / Investasi → Kas 101)</option>
              <option value="INTER_ASSET">Pemindahbukuan Antar SBB Aktiva</option>
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                SBB Sumber (Kredit)
              </label>
              <select
                value={sourceSbbCode}
                disabled={mode === "PLACEMENT"}
                onChange={(e) => setSourceSbbCode(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg border border-mist bg-white disabled:bg-cloud text-xs font-medium"
              >
                {(mode === "WITHDRAWAL" ? nonCashAssets : assetAccounts).map((a) => (
                  <option key={a.code} value={a.code}>
                    {a.code} — {a.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                SBB Tujuan (Debit)
              </label>
              <select
                value={targetSbbCode}
                disabled={mode === "WITHDRAWAL"}
                onChange={(e) => setTargetSbbCode(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg border border-mist bg-white disabled:bg-cloud text-xs font-medium"
              >
                {(mode === "PLACEMENT" ? nonCashAssets : assetAccounts).map((a) => (
                  <option key={a.code} value={a.code}>
                    {a.code} — {a.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {sourceAccount && targetAccount && (
            <div className="rounded-lg bg-cloud/80 border border-mist px-3.5 py-2.5 text-xs space-y-1">
              <div className="flex items-center gap-1.5 font-semibold text-emeraldDeep">
                <span className="font-mono">{sourceAccount.code}</span>
                <ArrowRight className="w-3.5 h-3.5 text-tosca" />
                <span className="font-mono">{targetAccount.code}</span>
                <span className="font-normal text-slate-500 ml-auto">
                  Saldo Sumber: <strong className="text-slate-800">{formatRupiah(availableBalance)}</strong>
                </span>
              </div>
              {isSameAccount && (
                <p className="text-[11px] font-medium text-rose-700">
                  Akun SBB sumber dan tujuan tidak boleh sama.
                </p>
              )}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Nominal (Rp)
            </label>
            <input
              type="number"
              required
              min={10000}
              max={availableBalance}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-mist text-sm tabular-nums font-semibold"
            />
            {isOverBalance && (
              <p className="text-[11px] font-medium text-rose-700 mt-1.5">
                Nominal melebihi saldo {sourceAccount?.code} ({sourceAccount?.name}) sebesar{" "}
                {formatRupiah(availableBalance)}.
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Nomor Bukti / Referensi Mutasi (Wajib)
            </label>
            <input
              type="text"
              required
              placeholder="Contoh: BSI-20261214-001 atau INV-20261214-001"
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
              placeholder="Contoh: Penempatan dana ke Bank Syariah / Investasi"
              className="w-full px-3.5 py-2.5 rounded-lg border border-mist text-sm"
            />
          </div>

          <div className="pt-2 flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={submitting || numericAmount <= 0 || isOverBalance || isSameAccount}
              className="px-5 py-2.5 rounded-lg bg-tosca hover:bg-tosca-hover text-white text-sm font-semibold disabled:opacity-50"
            >
              {submitting ? "Memposting..." : "Catat Mutasi SBB"}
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
          <div className="px-5 py-4 border-b border-mist flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900">Riwayat Mutasi Kas &amp; SBB</h2>
            <span className="text-xs text-slate-500">Total {totalHistory} transaksi</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-cloud border-b border-mist text-xs uppercase text-slate-500">
                <tr>
                  <th className="text-left px-4 py-3">Kode &amp; Tgl</th>
                  <th className="text-left px-3 py-3">Jenis &amp; Alur SBB</th>
                  <th className="text-left px-3 py-3">No. Bukti</th>
                  <th className="text-right px-4 py-3">Nominal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-mist">
                {history.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-xs text-slate-500">
                      Belum ada riwayat mutasi kas &amp; SBB.
                    </td>
                  </tr>
                ) : (
                  history.map((h) => (
                    <tr key={h.id} className="hover:bg-cloud/40">
                      <td className="px-4 py-3">
                        <div className="font-mono text-xs font-semibold">{h.txCode}</div>
                        <div className="text-[11px] text-slate-500">{formatDateID(h.businessDate)}</div>
                      </td>
                      <td className="px-3 py-3">
                        <StatusBadge status={h.txType} label={txTypeLabel(h.txType)} />
                        <div className="font-mono text-[11px] text-slate-600 mt-1">
                          {getTransferFlow(h)}
                        </div>
                      </td>
                      <td className="px-3 py-3 font-mono text-xs text-slate-600">{h.referenceNo ?? "-"}</td>
                      <td className="px-4 py-3 text-right font-semibold tabular-nums">
                        {formatRupiah(h.amount)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="px-5 py-3 border-t border-mist bg-cloud/50 flex items-center justify-between text-xs text-slate-600">
              <span>
                Halaman <strong>{page}</strong> dari <strong>{totalPages}</strong>
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => loadData(page - 1)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-mist bg-white hover:bg-cloud disabled:opacity-40 font-medium"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  Sebelumnya
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => loadData(page + 1)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-mist bg-white hover:bg-cloud disabled:opacity-40 font-medium"
                >
                  Berikutnya
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
