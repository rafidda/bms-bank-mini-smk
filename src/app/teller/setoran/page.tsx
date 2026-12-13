"use client";

import React, { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { AlertBanner, PageHeader } from "@/components/ui/Primitives";
import { AccountPicker } from "@/components/AccountPicker";
import { formatRupiah } from "@/lib/format";
import { downloadTransactionSlipPdf, SlipData } from "@/lib/export-docs";

interface AccountOption {
  id: number;
  accountNumber: string;
  balance: number;
  status: string;
  customer: { fullName: string; identityNumber: string; classOrUnit: string };
  product: {
    name: string;
    minInitialDeposit: string;
    sbbAccount: { code: string; name: string };
  };
}

export default function TellerDepositPage() {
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
      const active = (d.accounts || []).filter((a: AccountOption) => a.status === "ACTIVE");
      setAccounts(active);
    }
  }

  useEffect(() => {
    loadAccounts();
  }, []);

  const selected = accounts.find((a) => String(a.id) === selectedId);
  const numAmount = Number(amount) || 0;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setSubmitting(true);
    setMsg(null);
    setLastSlip(null);
    try {
      const res = await fetch("/api/teller/deposit", {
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
        setMsg({ type: "error", text: d.error || "Gagal memproses setoran." });
        return;
      }

      setMsg({
        type: "success",
        text: `Setoran tunai ${d.transaction.txCode} sebesar ${formatRupiah(d.transaction.amount)} berhasil diposting.`,
      });
      setLastSlip({
        txCode: d.transaction.txCode,
        journalNo: d.journal.journalNo,
        txType: "DEPOSIT",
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

  return (
    <AppShell allowedRoles={["SISWA_TELLER"]}>
      <PageHeader
        title="Setoran Tunai"
        subtitle="Cari dan klik rekening nasabah aktif untuk memposting setoran tunai"
      />

      {msg && <AlertBanner type={msg.type} message={msg.text} onClose={() => setMsg(null)} />}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 bg-white border border-mist rounded-xl p-6 space-y-5"
        >
          <AccountPicker
            accounts={accounts}
            selectedId={selectedId}
            onSelect={(acc) => setSelectedId(String(acc.id))}
            label="Pilih Rekening Nasabah Aktif"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Nominal Setoran (Rp)
              </label>
              <input
                type="number"
                required
                min={1000}
                step={500}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="Contoh: 50000"
                className="w-full px-3.5 py-2.5 rounded-lg border border-mist text-sm tabular-nums font-semibold"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Keterangan Transaksi
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Contoh: Setoran rutin mingguan"
                className="w-full px-3.5 py-2.5 rounded-lg border border-mist text-sm"
              />
            </div>
          </div>

          <div className="pt-1 flex items-center gap-3">
            <button
              type="submit"
              disabled={submitting || !selected}
              className="px-5 py-2.5 rounded-lg bg-tosca hover:bg-tosca-hover text-white text-sm font-semibold disabled:opacity-50"
            >
              {submitting ? "Memposting..." : "Posting Setoran Tunai"}
            </button>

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
                <div className="flex justify-between">
                  <span className="text-slate-500">Nasabah</span>
                  <span className="font-semibold text-slate-900">{selected.customer.fullName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">No. Rekening</span>
                  <span className="font-mono font-semibold">{selected.accountNumber}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Produk</span>
                  <span className="font-medium text-slate-800">{selected.product.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Saldo Saat Ini</span>
                  <span className="tabular-nums font-semibold">{formatRupiah(selected.balance)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Estimasi Saldo Akhir</span>
                  <span className="tabular-nums font-bold text-tosca">
                    {formatRupiah(selected.balance + numAmount)}
                  </span>
                </div>
              </div>

              <div className="space-y-2 text-xs">
                <div className="font-semibold text-slate-700">Jurnal SBB (Double-Entry):</div>
                <div className="p-3 rounded-lg bg-white border border-mist space-y-1.5">
                  <div className="flex justify-between">
                    <span className="font-mono text-slate-700">101 · Kas Bank Mini</span>
                    <span className="tabular-nums font-semibold text-emerald-700">
                      D {formatRupiah(numAmount)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-mono text-slate-700">
                      {selected.product.sbbAccount.code} · {selected.product.sbbAccount.name}
                    </span>
                    <span className="tabular-nums font-semibold text-slate-800">
                      K {formatRupiah(numAmount)}
                    </span>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <p className="text-xs text-slate-500">
              Klik salah satu rekening pada daftar di kiri untuk melihat pratinjau saldo dan jurnal SBB.
            </p>
          )}
        </div>
      </div>
    </AppShell>
  );
}
