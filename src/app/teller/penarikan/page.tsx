"use client";

import React, { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { AlertBanner, PageHeader, StatusBadge } from "@/components/ui/Primitives";
import { AccountPicker } from "@/components/AccountPicker";
import { formatRupiah } from "@/lib/format";
import { downloadTransactionSlipPdf, SlipData } from "@/lib/export-docs";

interface AccountOption {
  id: number;
  accountNumber: string;
  balance: number;
  status: "ACTIVE" | "FROZEN" | "PENDING_CLOSE" | "CLOSED";
  minBalanceEffective: number;
  canWithdraw: boolean;
  maxWithdrawable: number;
  specialWithdrawalAllowed: boolean;
  specialWithdrawalReason: string | null;
  customer: { fullName: string; identityNumber: string; classOrUnit: string };
  product: {
    name: string;
    allowWithdrawal: boolean;
    sbbAccount: { code: string; name: string };
  };
}

export default function TellerWithdrawalPage() {
  const [accounts, setAccounts] = useState<AccountOption[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [lastSlip, setLastSlip] = useState<SlipData | null>(null);

  async function loadAccounts() {
    const res = await fetch("/api/teller/accounts/lookup", { cache: "no-store" });
    const d = await res.json();
    if (res.ok) {
      const eligible = (d.accounts || []).filter(
        (a: AccountOption) => a.status === "ACTIVE" || a.status === "PENDING_CLOSE"
      );
      setAccounts(eligible);
    }
  }

  useEffect(() => {
    loadAccounts();
  }, []);

  const selected = accounts.find((a) => String(a.id) === selectedId);
  const numAmount = Number(amount) || 0;
  const exceedsBalance = selected ? numAmount > selected.balance : false;
  const exceedsMaxWithdrawable = selected ? numAmount > selected.maxWithdrawable : false;
  const invalidAmount = numAmount <= 0 || exceedsBalance || exceedsMaxWithdrawable;

  async function handleWithdraw(e: React.FormEvent) {
    e.preventDefault();
    if (!selected) return;
    if (numAmount <= 0) {
      setMsg({ type: "error", text: "Nominal penarikan harus lebih dari Rp 0." });
      return;
    }
    if (exceedsBalance) {
      setMsg({
        type: "error",
        text: `Penarikan ditolak: nominal ${formatRupiah(numAmount)} melebihi saldo nasabah (${formatRupiah(selected.balance)}).`,
      });
      return;
    }
    if (exceedsMaxWithdrawable) {
      setMsg({
        type: "error",
        text: `Nominal melebihi batas maksimal tarik (${formatRupiah(selected.maxWithdrawable)}) sesuai ketentuan saldo mengendap minimal ${formatRupiah(selected.minBalanceEffective)}.`,
      });
      return;
    }
    setSubmitting(true);
    setMsg(null);
    setLastSlip(null);
    try {
      const res = await fetch("/api/teller/withdrawal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          savingAccountId: selected.id,
          amount: numAmount,
          description,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        setMsg({ type: "error", text: d.error || "Penarikan ditolak." });
        return;
      }

      setMsg({
        type: "success",
        text: `Penarikan tunai ${d.transaction.txCode} sebesar ${formatRupiah(d.transaction.amount)} berhasil diposting.`,
      });
      setLastSlip({
        txCode: d.transaction.txCode,
        journalNo: d.journal.journalNo,
        txType: "WITHDRAWAL",
        businessDate: d.transaction.businessDate,
        amount: Number(d.transaction.amount),
        description: d.transaction.description,
        accountNumber: d.account.accountNumber,
        customerName: d.account.customerName,
        productName: d.account.productName,
        balanceBefore: d.account.balanceBefore,
        balanceAfter: d.account.balanceAfter,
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
      setDescription("");
      await loadAccounts();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRektupToSuspense() {
    if (!selected) return;
    setSubmitting(true);
    setMsg(null);
    try {
      const res = await fetch("/api/teller/withdrawal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "REKTUP_TO_SUSPENSE",
          savingAccountId: selected.id,
          description: description || `Pemindahan Rektup ${selected.accountNumber} ke SBB 209`,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        setMsg({ type: "error", text: d.error || "Gagal memindahkan saldo ke SBB 209." });
        return;
      }
      setMsg({
        type: "success",
        text: `Sisa saldo dipindahkan ke SBB 209 Tampungan (${d.transaction.txCode}). Rekening kini resmi CLOSED (Rektup).`,
      });
      setSelectedId("");
      setAmount("");
      setDescription("");
      await loadAccounts();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AppShell allowedRoles={["SISWA_TELLER"]}>
      <PageHeader
        title="Penarikan Tunai"
        subtitle="Cari rekening nasabah untuk penarikan tunai, izin kondisi khusus, atau Rektup"
      />

      {msg && <AlertBanner type={msg.type} message={msg.text} onClose={() => setMsg(null)} />}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleWithdraw}
          className="lg:col-span-7 bg-white border border-mist rounded-xl p-6 space-y-5"
        >
          <AccountPicker
            accounts={accounts}
            selectedId={selectedId}
            onSelect={(acc) => setSelectedId(String(acc.id))}
            label="Pilih Rekening Nasabah"
          />

          {selected?.specialWithdrawalAllowed && (
            <div className="p-3 rounded-lg bg-butter-pastel border border-butter-border text-xs text-butter-text">
              <strong>Izin Penarikan Khusus Aktif:</strong> {selected.specialWithdrawalReason}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Nominal Penarikan (Rp)
              </label>
              <input
                type="number"
                required
                min={1000}
                max={selected?.maxWithdrawable || undefined}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="Masukkan nominal penarikan"
                className={`w-full px-3.5 py-2.5 rounded-lg border text-sm tabular-nums font-semibold focus:outline-none ${
                  exceedsBalance || exceedsMaxWithdrawable
                    ? "border-rose-400 bg-rose-50/50 text-rose-800"
                    : "border-mist bg-white text-slate-900"
                }`}
              />
              {selected && exceedsBalance && (
                <p className="text-[11px] font-medium text-rose-700 mt-1.5">
                  Nominal melebihi saldo nasabah ({formatRupiah(selected.balance)}). Penarikan diblokir.
                </p>
              )}
              {selected && !exceedsBalance && exceedsMaxWithdrawable && (
                <p className="text-[11px] font-medium text-rose-700 mt-1.5">
                  Maksimal dapat ditarik {formatRupiah(selected.maxWithdrawable)} (saldo mengendap min. {formatRupiah(selected.minBalanceEffective)}).
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Keterangan Penarikan
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Contoh: Penarikan tunai keperluan sekolah"
                className="w-full px-3.5 py-2.5 rounded-lg border border-mist text-sm"
              />
            </div>
          </div>

          <div className="pt-1 flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={submitting || !selected || !selected.canWithdraw || invalidAmount}
              className="px-5 py-2.5 rounded-lg bg-tosca hover:bg-tosca-hover text-white text-sm font-semibold disabled:opacity-50"
            >
              {submitting ? "Memposting..." : "Posting Penarikan Tunai"}
            </button>

            {selected?.status === "PENDING_CLOSE" && selected.balance > 0 && (
              <button
                type="button"
                disabled={submitting}
                onClick={handleRektupToSuspense}
                className="px-4 py-2.5 rounded-lg bg-butter-pastel border border-butter-border text-butter-text text-xs font-semibold"
              >
                Pindahkan Sisa Saldo ke SBB 209 (Rektup)
              </button>
            )}

            {lastSlip && (
              <button
                type="button"
                onClick={() => downloadTransactionSlipPdf(lastSlip)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white border border-mist hover:bg-tosca-pastel text-tosca text-sm font-semibold"
              >
                <Download className="w-4 h-4" />
                Unduh Slip PDF
              </button>
            )}
          </div>
        </form>

        <div className="lg:col-span-5 bg-cream border border-mist rounded-xl p-6 space-y-4">
          <h3 className="text-sm font-semibold text-slate-900">
            Ringkasan &amp; Pratinjau Jurnal Otomatis
          </h3>

          {selected ? (
            <>
              <div className="space-y-1.5 text-xs pb-3 border-b border-mist">
                <div className="flex justify-between items-center">
                  <span className="text-slate-500">Status Rekening</span>
                  <StatusBadge status={selected.status} />
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Nasabah</span>
                  <span className="font-semibold text-slate-900">{selected.customer.fullName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Saldo Buku</span>
                  <span className="tabular-nums font-semibold">{formatRupiah(selected.balance)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Saldo Mengendap Min.</span>
                  <span className="tabular-nums">{formatRupiah(selected.minBalanceEffective)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Maks. Dapat Ditarik</span>
                  <span className="tabular-nums font-bold text-tosca">
                    {formatRupiah(selected.maxWithdrawable)}
                  </span>
                </div>
              </div>

              {!selected.canWithdraw && (
                <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
                  Produk ini sedang dikunci penarikannya. Minta Guru Pembina mengaktifkan Izin Penarikan Khusus jika kondisi mendesak.
                </div>
              )}

              <div className="space-y-2 text-xs">
                <div className="font-semibold text-slate-700">Jurnal SBB (Double-Entry):</div>
                <div className="p-3 rounded-lg bg-white border border-mist space-y-1.5">
                  <div className="flex justify-between">
                    <span className="font-mono text-slate-700">
                      {selected.product.sbbAccount.code} · {selected.product.sbbAccount.name}
                    </span>
                    <span className="tabular-nums font-semibold text-emerald-700">
                      D {formatRupiah(numAmount)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-mono text-slate-700">101 · Kas Bank Mini</span>
                    <span className="tabular-nums font-semibold text-slate-800">
                      K {formatRupiah(numAmount)}
                    </span>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <p className="text-xs text-slate-500">
              Klik salah satu rekening pada daftar di kiri untuk melihat batas penarikan dan pratinjau jurnal SBB.
            </p>
          )}
        </div>
      </div>
    </AppShell>
  );
}
