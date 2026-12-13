"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Plus, Search, ShieldAlert, Wallet } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { AlertBanner, Modal, PageHeader, StatusBadge } from "@/components/ui/Primitives";
import { PaginationBar } from "@/components/PaginationBar";
import { formatRupiah } from "@/lib/format";

interface AccountItem {
  id: number;
  accountNumber: string;
  balance: string;
  status: "ACTIVE" | "FROZEN" | "PENDING_CLOSE" | "CLOSED";
  specialWithdrawalAllowed: boolean;
  specialWithdrawalReason: string | null;
  closeReason: string | null;
  product: { id: number; code: string; name: string; allowWithdrawal: boolean };
}

interface CustomerRow {
  id: number;
  cifNumber: string;
  identityNumber: string;
  fullName: string;
  customerType: string;
  classOrUnit: string;
  phone: string | null;
  savingAccounts: AccountItem[];
}

export default function GuruCustomersPage() {
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [products, setProducts] = useState<{ id: number; name: string; productSeqCode: string }[]>([]);
  const [search, setSearch] = useState("");
  const [classFilter, setClassFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 12;

  const [msg, setMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [addCustOpen, setAddCustOpen] = useState(false);
  const [custForm, setCustForm] = useState({
    identityNumber: "",
    fullName: "",
    customerType: "SISWA",
    classOrUnit: "",
    phone: "",
    address: "",
    productId: "",
  });

  const [openAccTarget, setOpenAccTarget] = useState<CustomerRow | null>(null);
  const [openAccProdId, setOpenAccProdId] = useState("");
  const [manageAcc, setManageAcc] = useState<(AccountItem & { customerName: string }) | null>(null);
  const [specialReason, setSpecialReason] = useState("");
  const [closeReason, setCloseReason] = useState("");

  async function loadData() {
    const res = await fetch("/api/guru/customers", { cache: "no-store" });
    const d = await res.json();
    if (res.ok) {
      setCustomers(d.customers || []);
      setProducts(d.products || []);
      if (d.products?.length > 0 && !custForm.productId) {
        setCustForm((prev) => ({ ...prev, productId: String(d.products[0].id) }));
        setOpenAccProdId(String(d.products[0].id));
      }
    }
  }

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const classOptions = useMemo(
    () => Array.from(new Set(customers.map((c) => c.classOrUnit))).sort(),
    [customers]
  );

  // Flatten ke baris tabel rekening agar ringan untuk ratusan/ribuan nasabah tahunan
  const flattenedRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const rows: { customer: CustomerRow; account: AccountItem }[] = [];
    for (const c of customers) {
      if (classFilter && c.classOrUnit !== classFilter) continue;
      if (typeFilter && c.customerType !== typeFilter) continue;
      for (const acc of c.savingAccounts) {
        if (statusFilter && acc.status !== statusFilter) continue;
        if (q) {
          const hit =
            c.fullName.toLowerCase().includes(q) ||
            c.identityNumber.toLowerCase().includes(q) ||
            c.cifNumber.toLowerCase().includes(q) ||
            c.classOrUnit.toLowerCase().includes(q) ||
            acc.accountNumber.toLowerCase().includes(q) ||
            acc.product.name.toLowerCase().includes(q);
          if (!hit) continue;
        }
        rows.push({ customer: c, account: acc });
      }
    }
    return rows;
  }, [customers, search, classFilter, typeFilter, statusFilter]);

  const pagedRows = flattenedRows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  async function handleCreateCustomer(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    const res = await fetch("/api/guru/customers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...custForm,
        productId: custForm.productId ? Number(custForm.productId) : null,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      setMsg({ type: "error", text: d.error || "Gagal mendaftarkan nasabah." });
      return;
    }
    setMsg({
      type: "success",
      text: `Nasabah ${d.customer.fullName} (${d.customer.cifNumber}) terdaftar${
        d.account ? ` dengan No. Rekening ${d.account.accountNumber}` : ""
      }.`,
    });
    setAddCustOpen(false);
    setCustForm({
      identityNumber: "",
      fullName: "",
      customerType: "SISWA",
      classOrUnit: "",
      phone: "",
      address: "",
      productId: products[0] ? String(products[0].id) : "",
    });
    await loadData();
  }

  async function handleOpenAccount(e: React.FormEvent) {
    e.preventDefault();
    if (!openAccTarget) return;
    setMsg(null);
    const res = await fetch("/api/guru/accounts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        customerId: openAccTarget.id,
        productId: Number(openAccProdId),
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      setMsg({ type: "error", text: d.error || "Gagal membuka rekening." });
      return;
    }
    setMsg({ type: "success", text: `Rekening baru ${d.account.accountNumber} berhasil dibuka.` });
    setOpenAccTarget(null);
    await loadData();
  }

  async function updateAccount(payload: Record<string, unknown>, successText: string) {
    if (!manageAcc) return;
    setMsg(null);
    const res = await fetch("/api/guru/accounts", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accountId: manageAcc.id, ...payload }),
    });
    const d = await res.json();
    if (!res.ok) {
      setMsg({ type: "error", text: d.error || "Gagal memperbarui rekening." });
      return;
    }
    setMsg({ type: "success", text: successText });
    setManageAcc(null);
    setSpecialReason("");
    setCloseReason("");
    await loadData();
  }

  return (
    <AppShell allowedRoles={["GURU_PEMBINA"]}>
      <PageHeader
        title="Nasabah & Rekening"
        subtitle="Kelola data nasabah, pembukaan rekening otomatis, izin penarikan khusus, dan Rektup"
        action={
          <button
            onClick={() => setAddCustOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-tosca hover:bg-tosca-hover text-white text-sm font-semibold"
          >
            <Plus className="w-4 h-4" />
            Daftar Nasabah Baru
          </button>
        }
      />

      {msg && <AlertBanner type={msg.type} message={msg.text} onClose={() => setMsg(null)} />}

      {/* Filter Bar Ringan */}
      <div className="bg-white border border-mist rounded-xl p-4 mb-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative lg:col-span-2">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Cari nama, NIS/NIP, CIF, no. rekening..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-mist text-sm focus:outline-none focus:border-tosca"
          />
        </div>
        <select
          value={classFilter}
          onChange={(e) => {
            setClassFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 rounded-lg border border-mist bg-white text-xs text-slate-700"
        >
          <option value="">Semua Kelas / Unit</option>
          {classOptions.map((cl) => (
            <option key={cl} value={cl}>{cl}</option>
          ))}
        </select>
        <select
          value={typeFilter}
          onChange={(e) => {
            setTypeFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 rounded-lg border border-mist bg-white text-xs text-slate-700"
        >
          <option value="">Semua Kategori</option>
          <option value="SISWA">SISWA</option>
          <option value="GURU">GURU</option>
          <option value="STAF">STAF</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 rounded-lg border border-mist bg-white text-xs text-slate-700"
        >
          <option value="">Semua Status Rekening</option>
          <option value="ACTIVE">ACTIVE</option>
          <option value="FROZEN">FROZEN</option>
          <option value="PENDING_CLOSE">PENDING_CLOSE</option>
          <option value="CLOSED">CLOSED (Rektup)</option>
        </select>
      </div>

      {/* Tabel Nasabah & Rekening Ber-Pagination */}
      <div className="bg-white border border-mist rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-cloud border-b border-mist text-xs uppercase text-slate-500">
              <tr>
                <th className="text-left px-4 py-3">No. Rekening</th>
                <th className="text-left px-3 py-3">Nasabah &amp; NIS/NIP</th>
                <th className="text-left px-3 py-3">Kelas / Unit</th>
                <th className="text-left px-3 py-3">Produk</th>
                <th className="text-right px-3 py-3">Saldo</th>
                <th className="text-left px-3 py-3">Status</th>
                <th className="text-right px-4 py-3">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-mist">
              {pagedRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-8 text-center text-slate-400">
                    Tidak ada data nasabah atau rekening yang cocok.
                  </td>
                </tr>
              ) : (
                pagedRows.map(({ customer: c, account: acc }) => (
                  <tr key={acc.id} className="hover:bg-cloud/50 transition-colors">
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-900 whitespace-nowrap">
                      {acc.accountNumber}
                    </td>
                    <td className="px-3 py-3">
                      <div className="font-semibold text-slate-900 text-xs">{c.fullName}</div>
                      <div className="text-[11px] text-slate-500 font-mono">
                        {c.identityNumber} · {c.cifNumber}
                      </div>
                    </td>
                    <td className="px-3 py-3 text-xs text-slate-700 whitespace-nowrap">
                      {c.classOrUnit}
                    </td>
                    <td className="px-3 py-3 text-xs text-slate-700">{acc.product.name}</td>
                    <td className="px-3 py-3 text-right font-semibold tabular-nums text-emeraldDeep whitespace-nowrap">
                      {formatRupiah(acc.balance)}
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-1 flex-wrap">
                        <StatusBadge status={acc.status} />
                        {acc.specialWithdrawalAllowed && (
                          <StatusBadge status="PENDING" label="Izin Khusus" />
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          onClick={() => setOpenAccTarget(c)}
                          title="Buka Rekening Produk Lain"
                          className="p-1.5 rounded-lg border border-mist bg-cloud hover:bg-tosca-pastel text-tosca"
                        >
                          <Wallet className="w-3.5 h-3.5" />
                        </button>
                        {acc.status !== "CLOSED" && (
                          <button
                            onClick={() => {
                              setManageAcc({ ...acc, customerName: c.fullName });
                              setSpecialReason(acc.specialWithdrawalReason ?? "");
                              setCloseReason(acc.closeReason ?? "");
                            }}
                            className="px-2.5 py-1 rounded-lg text-xs font-medium bg-white border border-mist hover:bg-tosca-pastel text-slate-700"
                          >
                            Kelola
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <PaginationBar
          page={page}
          totalItems={flattenedRows.length}
          pageSize={PAGE_SIZE}
          onPageChange={setPage}
        />
      </div>

      {/* Modal Daftar Nasabah Baru */}
      <Modal open={addCustOpen} onClose={() => setAddCustOpen(false)} title="Registrasi Nasabah Baru (SMK Islamiyah)">
        <form onSubmit={handleCreateCustomer} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">NIS / NIP</label>
              <input
                type="text"
                required
                value={custForm.identityNumber}
                onChange={(e) => setCustForm({ ...custForm, identityNumber: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-mist text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Kategori</label>
              <select
                value={custForm.customerType}
                onChange={(e) => setCustForm({ ...custForm, customerType: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-mist text-sm bg-white"
              >
                <option value="SISWA">SISWA</option>
                <option value="GURU">GURU</option>
                <option value="STAF">STAF</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Lengkap</label>
            <input
              type="text"
              required
              value={custForm.fullName}
              onChange={(e) => setCustForm({ ...custForm, fullName: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-mist text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Kelas / Unit</label>
              <input
                type="text"
                required
                placeholder="XI AKL 1"
                value={custForm.classOrUnit}
                onChange={(e) => setCustForm({ ...custForm, classOrUnit: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-mist text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">No. Telepon</label>
              <input
                type="text"
                value={custForm.phone}
                onChange={(e) => setCustForm({ ...custForm, phone: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-mist text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Produk Rekening Awal (Format: 01[KodeProduk]-2026-XXX)
            </label>
            <select
              value={custForm.productId}
              onChange={(e) => setCustForm({ ...custForm, productId: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-mist text-sm bg-white"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  [{p.productSeqCode}] {p.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setAddCustOpen(false)} className="px-4 py-2 rounded-lg text-sm text-slate-600 hover:bg-slate-100">Batal</button>
            <button type="submit" className="px-4 py-2 rounded-lg text-sm font-semibold bg-tosca hover:bg-tosca-hover text-white">Simpan Nasabah</button>
          </div>
        </form>
      </Modal>

      {/* Modal Buka Rekening Tambahan */}
      <Modal open={Boolean(openAccTarget)} onClose={() => setOpenAccTarget(null)} title={`Buka Rekening · ${openAccTarget?.fullName}`}>
        <form onSubmit={handleOpenAccount} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Pilih Produk Tabungan</label>
            <select
              value={openAccProdId}
              onChange={(e) => setOpenAccProdId(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-mist text-sm bg-white"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  [{p.productSeqCode}] {p.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setOpenAccTarget(null)} className="px-4 py-2 rounded-lg text-sm text-slate-600 hover:bg-slate-100">Batal</button>
            <button type="submit" className="px-4 py-2 rounded-lg text-sm font-semibold bg-tosca hover:bg-tosca-hover text-white">Buka Rekening</button>
          </div>
        </form>
      </Modal>

      {/* Modal Kelola Rekening */}
      <Modal
        open={Boolean(manageAcc)}
        onClose={() => setManageAcc(null)}
        title={`Kelola Rekening · ${manageAcc?.accountNumber}`}
      >
        {manageAcc && (
          <div className="space-y-5">
            <div className="p-3.5 rounded-xl bg-cloud border border-mist text-xs space-y-1">
              <div className="font-semibold text-slate-900">{manageAcc.customerName}</div>
              <div className="text-slate-600">{manageAcc.product.name}</div>
              <div className="text-sm font-bold text-emeraldDeep tabular-nums">
                Saldo: {formatRupiah(manageAcc.balance)}
              </div>
            </div>

            <div className="p-4 rounded-xl border border-butter-border bg-butter-pastel/40 space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-butter-text">
                <ShieldAlert className="w-4 h-4" />
                <span>Izin Penarikan Kondisi Khusus (1x Transaksi)</span>
              </div>
              <input
                type="text"
                value={specialReason}
                onChange={(e) => setSpecialReason(e.target.value)}
                placeholder="Alasan kondisi khusus (misal: pindah sekolah / keperluan mendesak)"
                className="w-full px-3 py-2 rounded-lg border border-mist bg-white text-xs"
              />
              <div className="flex gap-2">
                <button
                  onClick={() =>
                    updateAccount(
                      { specialWithdrawalAllowed: true, specialWithdrawalReason: specialReason },
                      `Izin penarikan khusus diaktifkan untuk ${manageAcc.accountNumber}.`
                    )
                  }
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-tosca text-white"
                >
                  Aktifkan Izin Khusus
                </button>
                {manageAcc.specialWithdrawalAllowed && (
                  <button
                    onClick={() =>
                      updateAccount({ specialWithdrawalAllowed: false }, `Izin penarikan khusus dicabut.`)
                    }
                    className="px-3 py-1.5 rounded-lg text-xs font-medium bg-white border border-mist text-slate-700"
                  >
                    Cabut Izin
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-3 pt-2 border-t border-mist">
              <label className="block text-xs font-semibold text-slate-700">
                Alasan Penutupan Rekening / Rektup
              </label>
              <input
                type="text"
                value={closeReason}
                onChange={(e) => setCloseReason(e.target.value)}
                placeholder="Misal: Siswa telah lulus tahun ajaran 2026"
                className="w-full px-3 py-2 rounded-lg border border-mist text-xs"
              />
              <div className="flex flex-wrap gap-2">
                {manageAcc.status !== "ACTIVE" && (
                  <button
                    onClick={() => updateAccount({ status: "ACTIVE" }, "Rekening diaktifkan.")}
                    className="px-3 py-2 rounded-lg text-xs font-semibold bg-emerald-600 text-white"
                  >
                    Aktifkan
                  </button>
                )}
                {manageAcc.status === "ACTIVE" && (
                  <button
                    onClick={() => updateAccount({ status: "FROZEN" }, "Rekening dibekukan.")}
                    className="px-3 py-2 rounded-lg text-xs font-semibold bg-amber-600 text-white"
                  >
                    Bekukan
                  </button>
                )}
                {Number(manageAcc.balance) > 0 && manageAcc.status !== "PENDING_CLOSE" && (
                  <button
                    onClick={() =>
                      updateAccount(
                        { status: "PENDING_CLOSE", closeReason },
                        "Status diubah ke PENDING_CLOSE untuk penyelesaian Rektup oleh Siswa Teller."
                      )
                    }
                    className="px-3 py-2 rounded-lg text-xs font-semibold bg-rose-700 text-white"
                  >
                    Instruksikan Rektup (Pending Close)
                  </button>
                )}
                {Number(manageAcc.balance) === 0 && (
                  <button
                    onClick={() =>
                      updateAccount(
                        { status: "CLOSED", closeReason },
                        `Rekening ${manageAcc.accountNumber} resmi ditutup (Rektup).`
                      )
                    }
                    className="px-3 py-2 rounded-lg text-xs font-semibold bg-rose-700 text-white"
                  >
                    Finalisasi Rektup (Saldo Rp 0)
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </AppShell>
  );
}
