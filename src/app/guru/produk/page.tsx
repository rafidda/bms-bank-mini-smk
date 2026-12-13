"use client";

import React, { useEffect, useState } from "react";
import { Lock, Plus, Unlock } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { AlertBanner, Modal, PageHeader, StatusBadge } from "@/components/ui/Primitives";
import { formatRupiah } from "@/lib/format";

interface ProductRow {
  id: number;
  code: string;
  productSeqCode: string;
  name: string;
  minInitialDeposit: string;
  minBalance: string;
  allowWithdrawal: boolean;
  isActive: boolean;
  description: string | null;
  sbbAccount: { id: number; code: string; name: string };
  _count: { savingAccounts: number };
}

export default function GuruProductsPage() {
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [sbbs, setSbbs] = useState<{ id: number; code: string; name: string }[]>([]);
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [form, setForm] = useState({
    code: "",
    name: "",
    sbbAccountId: "",
    minInitialDeposit: "10000",
    minBalance: "10000",
    allowWithdrawal: true,
    description: "",
  });

  async function loadData() {
    const res = await fetch("/api/guru/products", { cache: "no-store" });
    const d = await res.json();
    if (res.ok) {
      setProducts(d.products || []);
      setSbbs(d.liabilitySbbs || []);
      if (!form.sbbAccountId && d.liabilitySbbs?.length > 0) {
        setForm((prev) => ({ ...prev, sbbAccountId: String(d.liabilitySbbs[0].id) }));
      }
    }
  }

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    const res = await fetch("/api/guru/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        sbbAccountId: Number(form.sbbAccountId),
        minInitialDeposit: Number(form.minInitialDeposit),
        minBalance: Number(form.minBalance),
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      setMsg({ type: "error", text: d.error || "Gagal membuat produk." });
      return;
    }
    setMsg({
      type: "success",
      text: `Produk ${d.product.name} (kode urut rekening: ${d.product.productSeqCode}) berhasil dibuat.`,
    });
    setOpen(false);
    await loadData();
  }

  async function toggleWithdrawal(p: ProductRow) {
    setMsg(null);
    const res = await fetch("/api/guru/products", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: p.id, allowWithdrawal: !p.allowWithdrawal }),
    });
    if (res.ok) {
      setMsg({
        type: "success",
        text: `Penarikan produk ${p.name} sekarang ${!p.allowWithdrawal ? "Dibuka" : "Dikunci"}.`,
      });
      await loadData();
    }
  }

  return (
    <AppShell allowedRoles={["GURU_PEMBINA"]}>
      <PageHeader
        title="Produk Tabungan"
        subtitle="Kelola jenis tabungan, kode urut rekening, saldo minimal, dan status penarikan"
        action={
          <button
            onClick={() => setOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-tosca hover:bg-tosca-hover text-white text-sm font-semibold"
          >
            <Plus className="w-4 h-4" />
            Tambah Produk
          </button>
        }
      />

      {msg && <AlertBanner type={msg.type} message={msg.text} onClose={() => setMsg(null)} />}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {products.map((p) => (
          <div key={p.id} className="bg-white border border-mist rounded-xl p-6 flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-xs font-mono text-tosca font-semibold">
                    {p.code} · Kode Rekening: {p.productSeqCode}
                  </div>
                  <h3 className="text-base font-semibold text-slate-900 mt-0.5">
                    {p.name}
                  </h3>
                </div>
                <StatusBadge
                  status={p.allowWithdrawal ? "ACTIVE" : "PENDING"}
                  label={p.allowWithdrawal ? "Bebas Tarik" : "Penarikan Terkunci"}
                />
              </div>

              {p.description && (
                <p className="text-xs text-slate-500 mt-2">{p.description}</p>
              )}

              <div className="mt-4 grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-cloud text-xs">
                <div>
                  <span className="text-slate-500 block">Akun SBB Tertaut</span>
                  <span className="font-semibold text-slate-900 font-mono">
                    {p.sbbAccount.code} · {p.sbbAccount.name}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Jumlah Rekening</span>
                  <span className="font-semibold text-slate-900 tabular-nums">
                    {p._count.savingAccounts} rekening
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Min. Setoran Awal</span>
                  <span className="font-semibold text-slate-900 tabular-nums">
                    {formatRupiah(p.minInitialDeposit)}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Saldo Mengendap Min.</span>
                  <span className="font-semibold text-slate-900 tabular-nums">
                    {formatRupiah(p.minBalance)}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-2 border-t border-mist">
              <button
                onClick={() => toggleWithdrawal(p)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border border-mist bg-white hover:bg-tosca-pastel text-slate-700"
              >
                {p.allowWithdrawal ? (
                  <>
                    <Lock className="w-3.5 h-3.5" /> Kunci Penarikan
                  </>
                ) : (
                  <>
                    <Unlock className="w-3.5 h-3.5" /> Buka Penarikan Umum
                  </>
                )}
              </button>
            </div>
          </div>
        ))}
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title="Tambah Produk Tabungan Baru">
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Kode Produk</label>
              <input
                type="text"
                required
                placeholder="TAB-PRAKERIN"
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-mist text-sm font-mono uppercase"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Akun SBB Tertaut</label>
              <select
                value={form.sbbAccountId}
                onChange={(e) => setForm({ ...form, sbbAccountId: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-mist text-sm bg-white"
              >
                {sbbs.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.code} — {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Produk</label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-mist text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Min. Setoran Awal (Rp)</label>
              <input
                type="number"
                min={0}
                value={form.minInitialDeposit}
                onChange={(e) => setForm({ ...form, minInitialDeposit: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-mist text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Saldo Mengendap Min. (Rp)</label>
              <input
                type="number"
                min={0}
                value={form.minBalance}
                onChange={(e) => setForm({ ...form, minBalance: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-mist text-sm tabular-nums"
              />
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={form.allowWithdrawal}
              onChange={(e) => setForm({ ...form, allowWithdrawal: e.target.checked })}
              className="rounded text-tosca"
            />
            Boleh ditarik sewaktu-waktu
          </label>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Deskripsi</label>
            <input
              type="text"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-mist text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setOpen(false)} className="px-4 py-2 rounded-lg text-sm text-slate-600 hover:bg-slate-100">Batal</button>
            <button type="submit" className="px-4 py-2 rounded-lg text-sm font-semibold bg-tosca hover:bg-tosca-hover text-white">Simpan Produk</button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
