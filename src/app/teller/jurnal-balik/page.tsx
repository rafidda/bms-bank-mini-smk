"use client";

import React, { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { AlertBanner, PageHeader, StatusBadge } from "@/components/ui/Primitives";
import { formatDateID, formatDateTimeID, formatRupiah, txTypeLabel } from "@/lib/format";

interface EligibleTx {
  id: number;
  txCode: string;
  txType: string;
  amount: string;
  businessDate: string;
  description: string;
  businessDay: { status: "OPEN" | "CLOSED" };
  savingAccount?: {
    accountNumber: string;
    customer: { fullName: string };
  } | null;
}

interface MyRequest {
  id: number;
  requestCode: string;
  reason: string;
  isPostClosing: boolean;
  status: string;
  reviewNotes: string | null;
  requestedAt: string;
  originalTx: {
    txCode: string;
    amount: string;
    savingAccount?: { customer: { fullName: string } } | null;
  };
  reversalTx: { txCode: string } | null;
}

export default function TellerReversalPage() {
  const [txs, setTxs] = useState<EligibleTx[]>([]);
  const [myReqs, setMyReqs] = useState<MyRequest[]>([]);
  const [selectedTxId, setSelectedTxId] = useState("");
  const [reason, setReason] = useState("");
  const [allowPostClosing, setAllowPostClosing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);

  async function loadData() {
    const res = await fetch("/api/teller/reversals", { cache: "no-store" });
    const d = await res.json();
    if (res.ok) {
      setTxs(d.eligibleTransactions || []);
      setMyReqs(d.myRequests || []);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  const selectedTx = txs.find((t) => String(t.id) === selectedTxId);
  const isClosedTx = selectedTx?.businessDay.status === "CLOSED";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedTx) return;
    setSubmitting(true);
    setMsg(null);
    try {
      const res = await fetch("/api/teller/reversals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          originalTxId: selectedTx.id,
          reason,
          allowPostClosing,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        setMsg({ type: "error", text: d.error || "Pengajuan jurnal balik gagal." });
        return;
      }
      setMsg({
        type: "success",
        text: `Permintaan Jurnal Balik ${d.request.requestCode} dikirim ke Guru Pembina untuk otorisasi.`,
      });
      setSelectedTxId("");
      setReason("");
      setAllowPostClosing(false);
      await loadData();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AppShell allowedRoles={["SISWA_TELLER"]}>
      <PageHeader
        title="Ajukan Jurnal Balik (Reversal)"
        subtitle="Koreksi kesalahan transaksi melalui persetujuan Guru Pembina"
      />

      {msg && <AlertBanner type={msg.type} message={msg.text} onClose={() => setMsg(null)} />}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 bg-white border border-mist rounded-xl p-6 space-y-4"
        >
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Pilih Transaksi yang Akan Dibalik
            </label>
            <select
              required
              value={selectedTxId}
              onChange={(e) => {
                setSelectedTxId(e.target.value);
                setAllowPostClosing(false);
              }}
              className="w-full px-3.5 py-2.5 rounded-lg border border-mist bg-white text-sm"
            >
              <option value="">-- Pilih Transaksi POSTED --</option>
              {txs.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.txCode} · {txTypeLabel(t.txType)} · {formatRupiah(t.amount)}
                  {t.businessDay.status === "CLOSED" ? " [SUDAH CLOSING]" : ""}
                </option>
              ))}
            </select>
          </div>

          {isClosedTx && (
            <div className="p-3.5 rounded-xl bg-butter-pastel border border-butter-border text-xs text-butter-text space-y-2">
              <div className="font-semibold">
                Transaksi pada Tanggal Sudah Di-Closing ({formatDateID(selectedTx.businessDate)})
              </div>
              <label className="flex items-start gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowPostClosing}
                  onChange={(e) => setAllowPostClosing(e.target.checked)}
                  className="mt-0.5 rounded"
                />
                <span>
                  Ajukan sebagai <strong>Kondisi Sangat Khusus Pasca-Closing</strong> (jurnal balik akan diposting pada tanggal operasional OPEN hari ini setelah disetujui Guru Pembina).
                </span>
              </label>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Alasan Kesalahan Transaksi {isClosedTx ? "(min. 20 karakter)" : "(min. 10 karakter)"}
            </label>
            <textarea
              required
              rows={4}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Jelaskan secara spesifik kesalahan nominal, jenis transaksi, atau rekening..."
              className="w-full px-3.5 py-2.5 rounded-lg border border-mist text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={submitting || !selectedTx || (isClosedTx && !allowPostClosing)}
            className="w-full py-2.5 px-4 rounded-lg bg-tosca hover:bg-tosca-hover text-white text-sm font-semibold disabled:opacity-50"
          >
            {submitting ? "Mengirim..." : "Kirim Permintaan ke Guru Pembina"}
          </button>
        </form>

        <div className="lg:col-span-7 bg-white border border-mist rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-mist">
            <h2 className="text-sm font-semibold text-slate-900">Status Pengajuan Anda</h2>
          </div>
          <div className="divide-y divide-mist">
            {myReqs.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-400">
                Belum ada pengajuan jurnal balik.
              </div>
            ) : (
              myReqs.map((r) => (
                <div key={r.id} className="p-4 flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-xs font-bold text-slate-900">
                        {r.requestCode}
                      </span>
                      <StatusBadge status={r.status} />
                      {r.isPostClosing && (
                        <StatusBadge status="REVERSED" label="Pasca-Closing" />
                      )}
                    </div>
                    <div className="text-xs text-slate-600">
                      Tx Asal: <span className="font-mono">{r.originalTx.txCode}</span> ·{" "}
                      <strong>{formatRupiah(r.originalTx.amount)}</strong>
                    </div>
                    <div className="text-xs text-slate-500">{r.reason}</div>
                    {r.reversalTx && (
                      <div className="text-xs text-emerald-700 font-medium">
                        Jurnal Balik Terbit: <span className="font-mono">{r.reversalTx.txCode}</span>
                      </div>
                    )}
                    {r.reviewNotes && (
                      <div className="text-xs text-slate-500">Catatan Guru: {r.reviewNotes}</div>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-400 shrink-0">
                    {formatDateTimeID(r.requestedAt)}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
