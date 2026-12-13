"use client";

import React, { useEffect, useState } from "react";
import { Check, X } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { AlertBanner, Modal, PageHeader, StatusBadge } from "@/components/ui/Primitives";
import { formatDateID, formatDateTimeID, formatRupiah, txTypeLabel } from "@/lib/format";

interface ReversalItem {
  id: number;
  requestCode: string;
  reason: string;
  isPostClosing: boolean;
  status: "PENDING" | "APPROVED" | "REJECTED";
  reviewNotes: string | null;
  requestedAt: string;
  reviewedAt: string | null;
  requestedBy: { userCode: string; fullName: string };
  reviewedBy: { userCode: string; fullName: string } | null;
  originalTx: {
    txCode: string;
    txType: string;
    amount: string;
    businessDate: string;
    description: string;
    savingAccount?: {
      accountNumber: string;
      customer: { fullName: string };
      product: { name: string };
    } | null;
  };
  reversalTx: { txCode: string; businessDate: string } | null;
}

export default function GuruReversalsPage() {
  const [requests, setRequests] = useState<ReversalItem[]>([]);
  const [msg, setMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [activeReq, setActiveReq] = useState<{ item: ReversalItem; decision: "APPROVED" | "REJECTED" } | null>(null);
  const [reviewNotes, setReviewNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function loadData() {
    const res = await fetch("/api/guru/reversals", { cache: "no-store" });
    const d = await res.json();
    if (res.ok) setRequests(d.requests || []);
  }

  useEffect(() => {
    loadData();
  }, []);

  async function handleConfirm() {
    if (!activeReq) return;
    setSubmitting(true);
    setMsg(null);
    try {
      const res = await fetch(`/api/guru/reversals/${activeReq.item.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          decision: activeReq.decision,
          reviewNotes,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        setMsg({ type: "error", text: d.error || "Gagal memproses keputusan." });
      } else {
        setMsg({
          type: "success",
          text:
            activeReq.decision === "APPROVED"
              ? `Permintaan ${activeReq.item.requestCode} disetujui. Jurnal balik otomatis telah diposting.`
              : `Permintaan ${activeReq.item.requestCode} ditolak.`,
        });
        setActiveReq(null);
        setReviewNotes("");
        await loadData();
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AppShell allowedRoles={["GURU_PEMBINA"]}>
      <PageHeader
        title="Persetujuan Jurnal Balik (Reversal)"
        subtitle="Verifikasi dan otorisasi permintaan koreksi transaksi dari Siswa Teller"
      />

      {msg && <AlertBanner type={msg.type} message={msg.text} onClose={() => setMsg(null)} />}

      <div className="space-y-4">
        {requests.length === 0 ? (
          <div className="bg-white border border-mist rounded-xl p-10 text-center text-sm text-slate-400">
            Belum ada permintaan jurnal balik.
          </div>
        ) : (
          requests.map((r) => (
            <div key={r.id} className="bg-white border border-mist rounded-xl p-5">
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-sm font-bold text-slate-900">
                      {r.requestCode}
                    </span>
                    <StatusBadge status={r.status} />
                    {r.isPostClosing && (
                      <StatusBadge status="REVERSED" label="Pasca-Closing (Khusus)" />
                    )}
                  </div>
                  <div className="text-xs text-slate-500">
                    Diajukan oleh <strong className="text-slate-700">{r.requestedBy.fullName}</strong> ({r.requestedBy.userCode}) · {formatDateTimeID(r.requestedAt)}
                  </div>
                  <div className="mt-2 p-3.5 rounded-xl bg-cloud border border-mist text-xs space-y-1">
                    <div className="font-semibold text-slate-900">
                      Transaksi Asal: <span className="font-mono">{r.originalTx.txCode}</span> ({txTypeLabel(r.originalTx.txType)} · {formatDateID(r.originalTx.businessDate)})
                    </div>
                    {r.originalTx.savingAccount && (
                      <div className="text-slate-600">
                        Nasabah: {r.originalTx.savingAccount.customer.fullName} ({r.originalTx.savingAccount.accountNumber})
                      </div>
                    )}
                    <div className="text-sm font-bold text-emeraldDeep tabular-nums">
                      Nominal: {formatRupiah(r.originalTx.amount)}
                    </div>
                    <div className="text-slate-600">Alasan Teller: {r.reason}</div>
                  </div>
                  {r.reversalTx && (
                    <div className="text-xs text-emerald-800 font-medium pt-1">
                      Jurnal Balik Terbit: <span className="font-mono">{r.reversalTx.txCode}</span> ({formatDateID(r.reversalTx.businessDate)})
                    </div>
                  )}
                  {r.reviewNotes && (
                    <div className="text-xs text-slate-500">
                      Catatan Guru ({r.reviewedBy?.fullName}): {r.reviewNotes}
                    </div>
                  )}
                </div>

                {r.status === "PENDING" && (
                  <div className="flex sm:flex-col gap-2 shrink-0">
                    <button
                      onClick={() => {
                        setActiveReq({ item: r, decision: "APPROVED" });
                        setReviewNotes("");
                      }}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-tosca hover:bg-tosca-hover text-white"
                    >
                      <Check className="w-4 h-4" />
                      Setujui Jurnal Balik
                    </button>
                    <button
                      onClick={() => {
                        setActiveReq({ item: r, decision: "REJECTED" });
                        setReviewNotes("");
                      }}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200"
                    >
                      <X className="w-4 h-4" />
                      Tolak
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      <Modal
        open={Boolean(activeReq)}
        onClose={() => setActiveReq(null)}
        title={
          activeReq?.decision === "APPROVED"
            ? `Setujui Jurnal Balik · ${activeReq.item.requestCode}`
            : `Tolak Permintaan · ${activeReq?.item.requestCode}`
        }
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Catatan Verifikasi Guru Pembina
            </label>
            <textarea
              rows={3}
              value={reviewNotes}
              onChange={(e) => setReviewNotes(e.target.value)}
              placeholder="Contoh: Diverifikasi sesuai slip fisik kas"
              className="w-full px-3.5 py-2 rounded-lg border border-mist text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button onClick={() => setActiveReq(null)} className="px-4 py-2 rounded-lg text-sm text-slate-600 hover:bg-slate-100">
              Batal
            </button>
            <button
              disabled={submitting}
              onClick={handleConfirm}
              className={`px-4 py-2 rounded-lg text-sm font-semibold text-white disabled:opacity-60 ${
                activeReq?.decision === "APPROVED"
                  ? "bg-tosca hover:bg-tosca-hover"
                  : "bg-rose-700 hover:bg-rose-800"
              }`}
            >
              {submitting ? "Memproses..." : "Konfirmasi"}
            </button>
          </div>
        </div>
      </Modal>
    </AppShell>
  );
}
