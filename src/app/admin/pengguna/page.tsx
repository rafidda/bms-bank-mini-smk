"use client";

import React, { useEffect, useState } from "react";
import { BellRing, KeyRound, Pencil, Plus, Power, RefreshCw, X } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { AlertBanner, Modal, PageHeader, StatusBadge } from "@/components/ui/Primitives";
import { formatDateID, formatDateTimeID, roleLabel } from "@/lib/format";

interface UserRow {
  id: number;
  userCode: string;
  username: string;
  fullName: string;
  role: "ADMIN" | "GURU_PEMBINA" | "SISWA_TELLER";
  nisNip: string | null;
  isActive: boolean;
  mustChangePassword: boolean;
  validFrom: string | null;
  validUntil: string | null;
  lastLoginAt: string | null;
  createdBy: { userCode: string; fullName: string } | null;
  updatedBy: { userCode: string; fullName: string } | null;
}

interface PendingResetReq {
  logId: number;
  userId: number;
  userCode: string;
  username: string;
  fullName: string;
  role: string;
  note: string;
  createdAt: string;
}

export default function AdminUsersPage() {
  const [users, setUsers] = useState<UserRow[]>([]);
  const [resetRequests, setResetRequests] = useState<PendingResetReq[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({
    username: "",
    fullName: "",
    role: "SISWA_TELLER",
    nisNip: "",
    password: "",
    validFrom: "2026-07-01",
    validUntil: "2027-06-30",
  });

  const [editUser, setEditUser] = useState<UserRow | null>(null);
  const [editForm, setEditForm] = useState({
    fullName: "",
    nisNip: "",
    validFrom: "",
    validUntil: "",
  });

  const [resetTarget, setResetTarget] = useState<UserRow | null>(null);
  const [newResetPwd, setNewResetPwd] = useState("BmsReset123!");

  async function loadUsers() {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/users", { cache: "no-store" });
      const data = await res.json();
      if (res.ok) {
        setUsers(data.users || []);
        setResetRequests(data.pendingResetRequests || []);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadUsers();
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    const res = await fetch("/api/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const data = await res.json();
    if (!res.ok) {
      setMsg({ type: "error", text: data.error || "Gagal menambah user." });
      return;
    }
    setMsg({
      type: "success",
      text: `Akun ${data.user.userCode} (${data.user.username}) berhasil dibuat.`,
    });
    setAddOpen(false);
    setForm({
      username: "",
      fullName: "",
      role: "SISWA_TELLER",
      nisNip: "",
      password: "",
      validFrom: "2026-07-01",
      validUntil: "2027-06-30",
    });
    await loadUsers();
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editUser) return;
    setMsg(null);
    const res = await fetch(`/api/admin/users/${editUser.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName: editForm.fullName,
        nisNip: editForm.nisNip,
        validFrom: editForm.validFrom || null,
        validUntil: editForm.validUntil || null,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMsg({ type: "error", text: data.error || "Gagal mengubah akun." });
      return;
    }
    setMsg({ type: "success", text: `Data akun ${editUser.userCode} diperbarui.` });
    setEditUser(null);
    await loadUsers();
  }

  async function toggleActive(u: UserRow) {
    setMsg(null);
    const res = await fetch(`/api/admin/users/${u.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !u.isActive }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMsg({ type: "error", text: data.error || "Gagal mengubah status." });
      return;
    }
    setMsg({
      type: "success",
      text: `Akun ${u.userCode} sekarang berstatus ${!u.isActive ? "Aktif" : "Non-Aktif"}.`,
    });
    await loadUsers();
  }

  async function handleResetPwd(e: React.FormEvent) {
    e.preventDefault();
    if (!resetTarget) return;
    setMsg(null);
    const res = await fetch(`/api/admin/users/${resetTarget.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ resetPassword: newResetPwd }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMsg({ type: "error", text: data.error || "Gagal reset password." });
      return;
    }
    setMsg({
      type: "success",
      text: `Password ${resetTarget.username} di-reset menjadi '${newResetPwd}'. Serahkan kepada pengguna (wajib ganti saat login).`,
    });
    setResetTarget(null);
    await loadUsers();
  }

  async function handleDismissResetReq(req: PendingResetReq) {
    setMsg(null);
    const res = await fetch(`/api/admin/users/${req.userId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ dismissResetRequest: true }),
    });
    if (res.ok) {
      setMsg({
        type: "success",
        text: `Notifikasi permintaan reset untuk ${req.fullName} (@${req.username}) telah diabaikan.`,
      });
      await loadUsers();
    }
  }

  function generateRandomTempPwd() {
    const suffix = Math.floor(1000 + Math.random() * 9000);
    setNewResetPwd(`Bms#${suffix}!`);
  }

  function getStatusLabel(u: UserRow): { code: string; label: string } {
    if (!u.isActive) return { code: "INACTIVE", label: "Non-Aktif" };
    if (u.validUntil && new Date() > new Date(u.validUntil)) {
      return { code: "EXPIRED", label: "Masa Aktif Habis" };
    }
    return { code: "ACTIVE", label: "Aktif" };
  }

  return (
    <AppShell allowedRoles={["ADMIN"]}>
      <PageHeader
        title="Manajemen Pengguna"
        subtitle="Kelola akun, masa aktif, reset password, dan status non-aktif pengguna"
        action={
          <button
            onClick={() => setAddOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-tosca hover:bg-tosca-hover text-white text-sm font-semibold"
          >
            <Plus className="w-4 h-4" />
            Tambah Pengguna
          </button>
        }
      />

      {msg && <AlertBanner type={msg.type} message={msg.text} onClose={() => setMsg(null)} />}

      {resetRequests.length > 0 && (
        <div className="mb-5 bg-butter-pastel/80 border border-butter-border rounded-xl overflow-hidden">
          <div className="px-5 py-3 border-b border-butter-border/70 flex items-center justify-between">
            <div className="flex items-center gap-2 text-butter-text font-semibold text-sm">
              <BellRing className="w-4 h-4" />
              <span>Permintaan Reset Password Masuk ({resetRequests.length})</span>
            </div>
            <span className="text-[11px] font-medium text-butter-text/80">
              Verifikasi pengguna lalu buat password sementara
            </span>
          </div>
          <div className="divide-y divide-butter-border/50 bg-white/85">
            {resetRequests.map((req) => {
              const matchedUser = users.find((u) => u.id === req.userId || u.userCode === req.userCode);
              return (
                <div
                  key={req.logId}
                  className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-semibold text-slate-900">{req.fullName}</span>
                      <span className="text-xs font-mono text-slate-500">
                        {req.userCode} · @{req.username}
                      </span>
                      <span className="text-[11px] px-2 py-0.5 rounded-full bg-cloud border border-mist text-slate-600 font-medium">
                        {roleLabel(req.role)}
                      </span>
                    </div>
                    <div className="text-xs text-slate-600 mt-0.5">
                      Catatan: &ldquo;{req.note}&rdquo; · <span className="text-slate-400">{formatDateTimeID(req.createdAt)}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {matchedUser && (
                      <button
                        type="button"
                        onClick={() => {
                          setResetTarget(matchedUser);
                          setNewResetPwd("BmsReset123!");
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-tosca hover:bg-tosca-hover text-white text-xs font-semibold"
                      >
                        <KeyRound className="w-3.5 h-3.5" />
                        Buat Password Sementara
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDismissResetReq(req)}
                      title="Abaikan permintaan"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-mist hover:bg-rose-50 hover:text-rose-700 text-slate-600 text-xs font-medium"
                    >
                      <X className="w-3.5 h-3.5" />
                      Abaikan
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="bg-white border border-mist rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-cloud border-b border-mist text-xs uppercase text-slate-500">
              <tr>
                <th className="text-left px-5 py-3">Kode &amp; Nama</th>
                <th className="text-left px-4 py-3">Peran</th>
                <th className="text-left px-4 py-3">Masa Aktif</th>
                <th className="text-left px-4 py-3">Status</th>
                <th className="text-left px-4 py-3">Diubah Terakhir</th>
                <th className="text-right px-5 py-3">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-mist">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-slate-400">
                    Memuat data pengguna...
                  </td>
                </tr>
              ) : (
                users.map((u) => {
                  const st = getStatusLabel(u);
                  return (
                    <tr key={u.id} className="hover:bg-cloud/50">
                      <td className="px-5 py-3.5">
                        <div className="font-semibold text-slate-900">{u.fullName}</div>
                        <div className="text-xs text-slate-500 font-mono">
                          {u.userCode} · @{u.username}
                          {u.nisNip ? ` · ${u.nisNip}` : ""}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs font-medium text-slate-700">
                        {roleLabel(u.role)}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600">
                        {u.validFrom ? formatDateID(u.validFrom) : "—"} s.d.{" "}
                        {u.validUntil ? formatDateID(u.validUntil) : "Tak Terbatas"}
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusBadge status={st.code} label={st.label} />
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-500">
                        {u.updatedBy ? `${u.updatedBy.fullName} (${u.updatedBy.userCode})` : "Sistem"}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => {
                              setEditUser(u);
                              setEditForm({
                                fullName: u.fullName,
                                nisNip: u.nisNip ?? "",
                                validFrom: u.validFrom ? u.validFrom.slice(0, 10) : "",
                                validUntil: u.validUntil ? u.validUntil.slice(0, 10) : "",
                              });
                            }}
                            title="Edit & Masa Aktif"
                            className="p-1.5 rounded-lg border border-mist text-slate-600 hover:bg-tosca-pastel hover:text-tosca"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => {
                              setResetTarget(u);
                              setNewResetPwd("BmsReset123!");
                            }}
                            title="Reset Password"
                            className="p-1.5 rounded-lg border border-mist text-slate-600 hover:bg-butter-pastel hover:text-butter-text"
                          >
                            <KeyRound className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => toggleActive(u)}
                            title={u.isActive ? "Non-aktifkan akun" : "Aktifkan kembali"}
                            className={`p-1.5 rounded-lg border ${
                              u.isActive
                                ? "border-rose-200 text-rose-700 hover:bg-rose-50"
                                : "border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                            }`}
                          >
                            <Power className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Tambah User */}
      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Tambah Pengguna Baru">
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Username</label>
              <input
                type="text"
                required
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-mist text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Peran</label>
              <select
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-mist text-sm bg-white"
              >
                <option value="SISWA_TELLER">Siswa Teller</option>
                <option value="GURU_PEMBINA">Guru Pembina</option>
                <option value="ADMIN">Administrator</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Lengkap</label>
            <input
              type="text"
              required
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-mist text-sm"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">NIS / NIP</label>
              <input
                type="text"
                value={form.nisNip}
                onChange={(e) => setForm({ ...form, nisNip: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-mist text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Password Awal</label>
              <input
                type="password"
                required
                minLength={8}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-mist text-sm"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Aktif Mulai</label>
              <input
                type="date"
                value={form.validFrom}
                onChange={(e) => setForm({ ...form, validFrom: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-mist text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Berakhir Pada</label>
              <input
                type="date"
                value={form.validUntil}
                onChange={(e) => setForm({ ...form, validUntil: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-mist text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setAddOpen(false)} className="px-4 py-2 rounded-lg text-sm text-slate-600 hover:bg-slate-100">Batal</button>
            <button type="submit" className="px-4 py-2 rounded-lg text-sm font-semibold bg-tosca hover:bg-tosca-hover text-white">Simpan Akun</button>
          </div>
        </form>
      </Modal>

      {/* Modal Edit & Masa Aktif */}
      <Modal open={Boolean(editUser)} onClose={() => setEditUser(null)} title={`Edit Akun · ${editUser?.userCode}`}>
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Lengkap</label>
            <input
              type="text"
              required
              value={editForm.fullName}
              onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-mist text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">NIS / NIP</label>
            <input
              type="text"
              value={editForm.nisNip}
              onChange={(e) => setEditForm({ ...editForm, nisNip: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-mist text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Masa Aktif Mulai</label>
              <input
                type="date"
                value={editForm.validFrom}
                onChange={(e) => setEditForm({ ...editForm, validFrom: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-mist text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Masa Aktif Berakhir</label>
              <input
                type="date"
                value={editForm.validUntil}
                onChange={(e) => setEditForm({ ...editForm, validUntil: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-mist text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setEditUser(null)} className="px-4 py-2 rounded-lg text-sm text-slate-600 hover:bg-slate-100">Batal</button>
            <button type="submit" className="px-4 py-2 rounded-lg text-sm font-semibold bg-tosca hover:bg-tosca-hover text-white">Simpan Perubahan</button>
          </div>
        </form>
      </Modal>

      {/* Modal Reset Password */}
      <Modal open={Boolean(resetTarget)} onClose={() => setResetTarget(null)} title={`Reset Password · ${resetTarget?.username}`}>
        <form onSubmit={handleResetPwd} className="space-y-4">
          <p className="text-xs text-slate-600">
            Tetapkan password default atau ketik manual. Pengguna wajib mengganti password ini saat login berikutnya.
          </p>
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-semibold text-slate-700">
                Password Sementara (min. 8 karakter)
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setNewResetPwd("BmsReset123!")}
                  className="text-[11px] font-semibold text-tosca hover:underline"
                >
                  Pakai Default
                </button>
                <span className="text-slate-300">·</span>
                <button
                  type="button"
                  onClick={generateRandomTempPwd}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 hover:text-tosca"
                >
                  <RefreshCw className="w-3 h-3" />
                  Acak
                </button>
              </div>
            </div>
            <input
              type="text"
              required
              minLength={8}
              value={newResetPwd}
              onChange={(e) => setNewResetPwd(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-mist text-sm font-mono"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setResetTarget(null)} className="px-4 py-2 rounded-lg text-sm text-slate-600 hover:bg-slate-100">Batal</button>
            <button type="submit" className="px-4 py-2 rounded-lg text-sm font-semibold bg-tosca hover:bg-tosca-hover text-white">Reset Password</button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
