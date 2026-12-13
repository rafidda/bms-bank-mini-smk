"use client";

import React, { useEffect, useState } from "react";
import { Pencil, Plus } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { AlertBanner, Modal, PageHeader } from "@/components/ui/Primitives";
import { SbbBalanceItem, SbbBalanceSheet } from "@/components/SbbBalanceSheet";
import { formatRupiah } from "@/lib/format";

function computeNextSbbCode(rows: SbbBalanceItem[], category: string): string {
  const startNum = category === "ASSET" ? 101 : 201;
  const used = new Set(rows.map((r) => r.code));
  let candidate = startNum;
  while (used.has(String(candidate))) {
    candidate += 1;
  }
  return String(candidate);
}

export default function GuruSbbPage() {
  const [rows, setRows] = useState<SbbBalanceItem[]>([]);
  const [open, setOpen] = useState(false);
  const [editItem, setEditItem] = useState<SbbBalanceItem | null>(null);
  const [editForm, setEditForm] = useState({ name: "", description: "" });
  const [msg, setMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [form, setForm] = useState({
    code: "",
    name: "",
    category: "ASSET",
    description: "",
  });

  async function loadData() {
    const res = await fetch("/api/guru/sbb", { cache: "no-store" });
    const d = await res.json();
    if (res.ok) setRows(d.sbbAccounts || []);
  }

  useEffect(() => {
    loadData();
  }, []);

  function openCreateModal() {
    const defaultCat = "ASSET";
    setForm({
      code: computeNextSbbCode(rows, defaultCat),
      name: "",
      category: defaultCat,
      description: "",
    });
    setOpen(true);
  }

  function handleCategoryChange(newCategory: string) {
    setForm((prev) => ({
      ...prev,
      category: newCategory,
      code: computeNextSbbCode(rows, newCategory),
    }));
  }

  function openEditModal(item: SbbBalanceItem) {
    setEditItem(item);
    setEditForm({
      name: item.name,
      description: item.description || "",
    });
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    const res = await fetch("/api/guru/sbb", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const d = await res.json();
    if (!res.ok) {
      setMsg({ type: "error", text: d.error || "Gagal menambah SBB." });
      return;
    }
    setMsg({ type: "success", text: `Akun SBB ${d.sbbAccount.code} berhasil ditambahkan.` });
    setOpen(false);
    await loadData();
  }

  async function handleEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editItem) return;
    setMsg(null);
    const res = await fetch("/api/guru/sbb", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: editItem.id,
        code: editItem.code,
        name: editForm.name,
        description: editForm.description,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      setMsg({ type: "error", text: d.error || "Gagal memperbarui akun SBB." });
      return;
    }
    setMsg({ type: "success", text: `Akun SBB ${d.sbbAccount.code} berhasil diperbarui.` });
    setEditItem(null);
    await loadData();
  }

  const grandDebit = rows.reduce((s, r) => s + Number(r.totalDebit ?? 0), 0);
  const grandCredit = rows.reduce((s, r) => s + Number(r.totalCredit ?? 0), 0);

  return (
    <AppShell allowedRoles={["GURU_PEMBINA"]}>
      <PageHeader
        title="Master Sub Buku Bank (SBB)"
        subtitle="Posisi Neraca Aktiva & Pasiva serta akumulasi mutasi buku besar"
        action={
          <button
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-tosca hover:bg-tosca-hover text-white text-sm font-semibold"
          >
            <Plus className="w-4 h-4" />
            Tambah Akun SBB
          </button>
        }
      />

      {msg && <AlertBanner type={msg.type} message={msg.text} onClose={() => setMsg(null)} />}

      <div className="space-y-6">
        {/* Standar Neraca Kiri (Aktiva) vs Kanan (Pasiva) */}
        <SbbBalanceSheet
          accounts={rows}
          title="Neraca Posisi Keuangan SBB — SMK XYZ"
        />

        {/* Rincian Akumulasi Mutasi Debit & Kredit */}
        <div className="bg-white border border-mist rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-mist bg-cloud/60">
            <h3 className="text-sm font-semibold text-slate-900">
              Rincian Akumulasi Mutasi Buku Besar (Debit / Kredit)
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-cloud border-b border-mist text-xs uppercase text-slate-500">
                <tr>
                  <th className="text-left px-5 py-3">Kode</th>
                  <th className="text-left px-4 py-3">Nama Akun SBB</th>
                  <th className="text-right px-4 py-3">Akumulasi Debit</th>
                  <th className="text-right px-4 py-3">Akumulasi Kredit</th>
                  <th className="text-right px-4 py-3">Saldo Akhir</th>
                  <th className="text-center px-4 py-3">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-mist">
                {rows.map((r) => (
                  <tr key={r.code} className="hover:bg-cloud/50">
                    <td className="px-5 py-3 font-mono font-semibold text-slate-900">{r.code}</td>
                    <td className="px-4 py-3 text-slate-800">{r.name}</td>
                    <td className="px-4 py-3 text-right tabular-nums text-slate-600">
                      {formatRupiah(r.totalDebit)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-slate-600">
                      {formatRupiah(r.totalCredit)}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums text-slate-900">
                      {formatRupiah(r.balance)}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <button
                        type="button"
                        onClick={() => openEditModal(r)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-mist text-xs font-semibold text-slate-700 hover:bg-tosca-pastel/60 hover:text-emeraldDeep hover:border-tosca/40 transition-colors"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        Edit
                      </button>
                    </td>
                  </tr>
                ))}
                <tr className="bg-tosca-pastel/60 font-bold text-emeraldDeep">
                  <td colSpan={2} className="px-5 py-3">TOTAL MUTASI JURNAL</td>
                  <td className="px-4 py-3 text-right tabular-nums">{formatRupiah(grandDebit)}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{formatRupiah(grandCredit)}</td>
                  <td className="px-4 py-3 text-right">—</td>
                  <td className="px-4 py-3 text-center">—</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title="Tambah Akun SBB Baru">
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Kategori</label>
              <select
                value={form.category}
                onChange={(e) => handleCategoryChange(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-mist text-sm bg-white"
              >
                <option value="ASSET">AKTIVA / ASSET (Kode 1xx)</option>
                <option value="LIABILITY">PASIVA / LIABILITY (Kode 2xx)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Kode SBB <span className="font-normal text-tosca">(Otomatis)</span>
              </label>
              <input
                type="text"
                required
                readOnly
                value={form.code}
                className="w-full px-3 py-2 rounded-lg border border-mist bg-cloud text-slate-700 text-sm font-mono font-semibold"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Akun SBB</label>
            <input
              type="text"
              required
              placeholder="Misal: Penempatan Dana di Bank Syariah"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-mist text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Keterangan</label>
            <input
              type="text"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-mist text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setOpen(false)} className="px-4 py-2 rounded-lg text-sm text-slate-600 hover:bg-slate-100">Batal</button>
            <button type="submit" className="px-4 py-2 rounded-lg text-sm font-semibold bg-tosca hover:bg-tosca-hover text-white">Simpan SBB</button>
          </div>
        </form>
      </Modal>

      <Modal open={!!editItem} onClose={() => setEditItem(null)} title="Edit Akun SBB">
        {editItem && (
          <form onSubmit={handleEdit} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Kode SBB</label>
                <input
                  type="text"
                  readOnly
                  value={editItem.code}
                  className="w-full px-3 py-2 rounded-lg border border-mist bg-cloud text-slate-600 text-sm font-mono font-semibold"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Kategori</label>
                <input
                  type="text"
                  readOnly
                  value={editItem.category === "ASSET" ? "AKTIVA / ASSET" : "PASIVA / LIABILITY"}
                  className="w-full px-3 py-2 rounded-lg border border-mist bg-cloud text-slate-600 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Akun SBB</label>
              <input
                type="text"
                required
                value={editForm.name}
                onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-mist text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Keterangan</label>
              <input
                type="text"
                value={editForm.description}
                onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-mist text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditItem(null)} className="px-4 py-2 rounded-lg text-sm text-slate-600 hover:bg-slate-100">Batal</button>
              <button type="submit" className="px-4 py-2 rounded-lg text-sm font-semibold bg-tosca hover:bg-tosca-hover text-white">Simpan Perubahan</button>
            </div>
          </form>
        )}
      </Modal>
    </AppShell>
  );
}
