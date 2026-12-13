"use client";

import React, { useEffect, useState } from "react";
import { Lock } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { AlertBanner, PageHeader } from "@/components/ui/Primitives";
import { roleLabel } from "@/lib/format";

interface PermRow {
  id: number;
  code: string;
  name: string;
  module: string;
  menuGroup: string;
  description: string;
}

interface RolePermRow {
  role: "ADMIN" | "GURU_PEMBINA" | "SISWA_TELLER";
  permissionId: number;
  isAllowed: boolean;
}

interface UserOption {
  id: number;
  userCode: string;
  username: string;
  fullName: string;
  role: "ADMIN" | "GURU_PEMBINA" | "SISWA_TELLER";
}

interface OverrideRow {
  userId: number;
  permissionId: number;
  isAllowed: boolean;
}

export default function AdminPermissionsPage() {
  const [permissions, setPermissions] = useState<PermRow[]>([]);
  const [rolePerms, setRolePerms] = useState<RolePermRow[]>([]);
  const [users, setUsers] = useState<UserOption[]>([]);
  const [overrides, setOverrides] = useState<OverrideRow[]>([]);
  const [tab, setTab] = useState<"role" | "user">("role");
  const [selectedUserId, setSelectedUserId] = useState<number | "">("");
  const [msg, setMsg] = useState<{ type: "success" | "error" | "warning"; text: string } | null>(null);

  async function loadData() {
    const res = await fetch("/api/admin/permissions", { cache: "no-store" });
    const data = await res.json();
    if (res.ok) {
      setPermissions(data.permissions || []);
      setRolePerms(data.rolePermissions || []);
      setUsers(data.users || []);
      setOverrides(data.overrides || []);
      if (!selectedUserId && data.users?.length > 0) {
        const teller = data.users.find((u: UserOption) => u.role === "SISWA_TELLER");
        setSelectedUserId(teller?.id ?? data.users[0].id);
      }
    }
  }

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function isRoleAllowed(role: RolePermRow["role"], permId: number) {
    return rolePerms.find((r) => r.role === role && r.permissionId === permId)?.isAllowed ?? false;
  }

  async function toggleRolePerm(role: RolePermRow["role"], perm: PermRow, nextVal: boolean) {
    setMsg(null);
    if (role === "ADMIN") {
      setMsg({
        type: "warning",
        text: "Hak akses inti Administrator dikunci permanen agar kontrol sistem tidak dapat dimatikan.",
      });
      return;
    }
    const res = await fetch("/api/admin/permissions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "ROLE", role, permissionId: perm.id, isAllowed: nextVal }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMsg({ type: "warning", text: data.error || "Gagal menyimpan izin." });
      return;
    }
    setMsg({
      type: "success",
      text: `Izin "${perm.name}" untuk ${roleLabel(role)} kini ${nextVal ? "Aktif" : "Non-Aktif"}.`,
    });
    await loadData();
  }

  async function toggleUserOverride(user: UserOption, perm: PermRow, nextVal: boolean) {
    setMsg(null);
    if (user.role === "ADMIN") {
      setMsg({
        type: "warning",
        text: "Hak akses akun Administrator tidak dapat dinonaktifkan.",
      });
      return;
    }
    const res = await fetch("/api/admin/permissions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "USER", userId: user.id, permissionId: perm.id, isAllowed: nextVal }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMsg({ type: "warning", text: data.error || "Gagal menyimpan override." });
      return;
    }
    setMsg({
      type: "success",
      text: `Override "${perm.name}" untuk ${user.fullName} diperbarui.`,
    });
    await loadData();
  }

  const selectedUser = users.find((u) => u.id === selectedUserId);

  return (
    <AppShell allowedRoles={["ADMIN"]}>
      <PageHeader
        title="Hak Akses & Kontrol Menu"
        subtitle="Atur matriks izin peran dan kontrol menu per pengguna secara dinamis"
      />

      {msg && <AlertBanner type={msg.type} message={msg.text} onClose={() => setMsg(null)} />}

      <div className="inline-flex p-1 rounded-xl bg-white border border-mist mb-6 gap-1">
        <button
          onClick={() => setTab("role")}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            tab === "role" ? "bg-tosca text-white" : "text-slate-600 hover:bg-cloud"
          }`}
        >
          Matriks Peran
        </button>
        <button
          onClick={() => setTab("user")}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            tab === "user" ? "bg-tosca text-white" : "text-slate-600 hover:bg-cloud"
          }`}
        >
          Kontrol Per Pengguna
        </button>
      </div>

      {tab === "role" && (
        <div className="bg-white border border-mist rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-cloud border-b border-mist text-xs uppercase text-slate-500">
                <tr>
                  <th className="text-left px-5 py-3">Menu / Fitur</th>
                  <th className="text-left px-4 py-3">Modul</th>
                  <th className="text-center px-4 py-3">Administrator (Tetap)</th>
                  <th className="text-center px-4 py-3">Guru Pembina</th>
                  <th className="text-center px-4 py-3">Siswa Teller</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-mist">
                {permissions.map((p) => {
                  const adminAllowed = isRoleAllowed("ADMIN", p.id);
                  const guruAllowed = isRoleAllowed("GURU_PEMBINA", p.id);
                  const tellerAllowed = isRoleAllowed("SISWA_TELLER", p.id);
                  return (
                    <tr key={p.id} className="hover:bg-cloud/40 transition-colors">
                      <td className="px-5 py-3">
                        <div className="font-medium text-slate-900">{p.name}</div>
                        <div className="text-xs text-slate-400 font-mono">{p.code}</div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">{p.module}</td>

                      {/* Kolom Administrator: terkunci permanen */}
                      <td className="px-4 py-3 text-center">
                        <div className="inline-flex items-center gap-1.5">
                          <span
                            title="Terkunci oleh kebijakan sistem"
                            className={`inline-flex items-center w-11 h-6 rounded-full p-0.5 opacity-60 cursor-not-allowed ${
                              adminAllowed ? "bg-emeraldDeep" : "bg-slate-200"
                            }`}
                          >
                            <span
                              className={`block w-5 h-5 rounded-full bg-white shadow ${
                                adminAllowed ? "translate-x-5" : "translate-x-0"
                              }`}
                            />
                          </span>
                          <Lock className="w-3 h-3 text-slate-400" />
                        </div>
                      </td>

                      {/* Kolom Guru Pembina: semua baris memiliki toggle */}
                      <td className="px-4 py-3 text-center">
                        <button
                          type="button"
                          onClick={() => toggleRolePerm("GURU_PEMBINA", p, !guruAllowed)}
                          className={`w-11 h-6 rounded-full transition-colors p-0.5 ${
                            guruAllowed ? "bg-tosca" : "bg-slate-200 hover:bg-slate-300"
                          }`}
                        >
                          <span
                            className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                              guruAllowed ? "translate-x-5" : "translate-x-0"
                            }`}
                          />
                        </button>
                      </td>

                      {/* Kolom Siswa Teller: semua baris memiliki toggle */}
                      <td className="px-4 py-3 text-center">
                        <button
                          type="button"
                          onClick={() => toggleRolePerm("SISWA_TELLER", p, !tellerAllowed)}
                          className={`w-11 h-6 rounded-full transition-colors p-0.5 ${
                            tellerAllowed ? "bg-tosca" : "bg-slate-200 hover:bg-slate-300"
                          }`}
                        >
                          <span
                            className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                              tellerAllowed ? "translate-x-5" : "translate-x-0"
                            }`}
                          />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "user" && (
        <div className="space-y-4">
          <div className="bg-white border border-mist rounded-xl p-5 max-w-md">
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Pilih Pengguna
            </label>
            <select
              value={selectedUserId}
              onChange={(e) => setSelectedUserId(Number(e.target.value))}
              className="w-full px-3.5 py-2.5 rounded-lg border border-mist text-sm bg-white"
            >
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.userCode} — {u.fullName} ({roleLabel(u.role)})
                </option>
              ))}
            </select>
          </div>

          {selectedUser && (
            <div className="bg-white border border-mist rounded-xl overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-cloud border-b border-mist text-xs uppercase text-slate-500">
                  <tr>
                    <th className="text-left px-5 py-3">
                      Menu / Fitur ({roleLabel(selectedUser.role)})
                    </th>
                    <th className="text-left px-4 py-3">Modul</th>
                    <th className="text-center px-5 py-3">Status Akses</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-mist">
                  {permissions.map((p) => {
                    const ov = overrides.find(
                      (o) => o.userId === selectedUser.id && o.permissionId === p.id
                    );
                    const roleDef = isRoleAllowed(selectedUser.role, p.id);
                    const effective = ov ? ov.isAllowed : roleDef;
                    const isLockedAdmin = selectedUser.role === "ADMIN";
                    return (
                      <tr key={p.id} className="hover:bg-cloud/40">
                        <td className="px-5 py-3">
                          <div className="font-medium text-slate-900">{p.name}</div>
                          <div className="text-xs text-slate-400">
                            {ov ? "Override Khusus" : "Default Peran"} ·{" "}
                            <span className="font-mono">{p.code}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">{p.module}</td>
                        <td className="px-5 py-3 text-center">
                          {isLockedAdmin ? (
                            <span
                              className={`inline-flex items-center w-11 h-6 rounded-full p-0.5 opacity-60 cursor-not-allowed ${
                                effective ? "bg-emeraldDeep" : "bg-slate-200"
                              }`}
                            >
                              <span
                                className={`block w-5 h-5 rounded-full bg-white shadow ${
                                  effective ? "translate-x-5" : "translate-x-0"
                                }`}
                              />
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => toggleUserOverride(selectedUser, p, !effective)}
                              className={`w-11 h-6 rounded-full transition-colors p-0.5 ${
                                effective ? "bg-tosca" : "bg-slate-200 hover:bg-slate-300"
                              }`}
                            >
                              <span
                                className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                                  effective ? "translate-x-5" : "translate-x-0"
                                }`}
                              />
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </AppShell>
  );
}
