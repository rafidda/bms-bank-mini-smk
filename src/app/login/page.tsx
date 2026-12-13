"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, HelpCircle, KeyRound, Lock, ShieldAlert, ShieldCheck, User } from "lucide-react";
import { AlertBanner, Modal } from "@/components/ui/Primitives";
import { useSession } from "@/components/SessionContext";

export default function LoginPage() {
  const router = useRouter();
  const { refreshSession } = useSession();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Modal Break-Glass Admin Recovery
  const [recoveryOpen, setRecoveryOpen] = useState(false);
  const [recUser, setRecUser] = useState("admin");
  const [recKey, setRecKey] = useState("");
  const [recPass, setRecPass] = useState("");
  const [recMsg, setRecMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [recLoading, setRecLoading] = useState(false);

  // Modal Lupa Password (Guru / Siswa -> Notifikasi Administrator)
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotId, setForgotId] = useState("");
  const [forgotNote, setForgotNote] = useState("");
  const [forgotMsg, setForgotMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [forgotLoading, setForgotLoading] = useState(false);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Login gagal.");
        setLoading(false);
        return;
      }

      await refreshSession();

      if (data.user.mustChangePassword) {
        router.replace("/keamanan");
        return;
      }

      const role = data.user.role;
      if (role === "ADMIN") router.replace("/admin/dashboard");
      else if (role === "GURU_PEMBINA") router.replace("/guru/dashboard");
      else router.replace("/teller/dashboard");
    } catch {
      setError("Gagal terhubung ke server.");
      setLoading(false);
    }
  }

  async function handleAdminRecovery(e: React.FormEvent) {
    e.preventDefault();
    setRecMsg(null);
    setRecLoading(true);
    try {
      const res = await fetch("/api/auth/admin-recovery", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: recUser,
          recoveryKey: recKey,
          newPassword: recPass,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setRecMsg({ type: "error", text: data.error || "Pemulihan gagal." });
      } else {
        setRecMsg({ type: "success", text: data.message });
        setRecKey("");
        setRecPass("");
      }
    } catch {
      setRecMsg({ type: "error", text: "Kesalahan jaringan." });
    } finally {
      setRecLoading(false);
    }
  }

  async function handleForgotPassword(e: React.FormEvent) {
    e.preventDefault();
    setForgotMsg(null);
    setForgotLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          identifier: forgotId,
          note: forgotNote,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setForgotMsg({ type: "error", text: data.error || "Permintaan gagal dikirim." });
      } else {
        setForgotMsg({ type: "success", text: data.message });
        setForgotId("");
        setForgotNote("");
      }
    } catch {
      setForgotMsg({ type: "error", text: "Gagal terhubung ke server." });
    } finally {
      setForgotLoading(false);
    }
  }

  return (
    <div className="min-h-screen login-bg flex flex-col justify-between px-4 sm:px-6 relative overflow-hidden">
      <div className="flex-1 flex items-center justify-center py-8 w-full relative z-10">
        <div className="max-w-4xl w-full mx-auto bg-white border border-mist rounded-2xl shadow-lg overflow-hidden grid grid-cols-1 lg:grid-cols-12">
          {/* Kiri: Visual Foto Siswa Sekolah Islami & Identitas Dual Logo */}
          <div className="lg:col-span-6 relative min-h-[390px] sm:min-h-[430px] lg:min-h-[540px] flex flex-col justify-between p-4 sm:p-6 lg:p-7 text-white overflow-hidden">
            <img
              src="/images/login-hero.jpg"
              alt="Kegiatan Belajar Siswa SMK XYZ"
              className="absolute inset-0 w-full h-full object-cover object-[50%_28%]"
            />
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background:
                  "linear-gradient(180deg, rgba(11,59,54,0.82) 0%, rgba(11,59,54,0.22) 28%, rgba(11,59,54,0.05) 50%, rgba(11,59,54,0.26) 72%, rgba(11,59,54,0.88) 100%)",
                boxShadow: "inset 0 0 65px rgba(11,59,54,0.45)",
              }}
            />

            {/* Dual Logo Resmi: SMK XYZ + BMS dengan pill semi-transparan */}
            <div className="relative z-10 inline-flex items-center gap-2.5 sm:gap-3 bg-[#0B3B36]/42 backdrop-blur-md border border-white/20 rounded-xl sm:rounded-2xl p-2 sm:p-3 self-start shadow-md">
              <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-lg sm:rounded-xl bg-white p-1 shadow-sm flex items-center justify-center shrink-0">
                <img
                  src="/images/smk-xyz-logo.jpg"
                  alt="Logo SMK XYZ"
                  className="w-full h-full object-contain"
                />
              </div>
              <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-lg sm:rounded-xl bg-white p-1 shadow-sm flex items-center justify-center shrink-0">
                <img
                  src="/images/bms-logo.jpg"
                  alt="Logo BMS"
                  className="w-full h-full object-contain"
                />
              </div>
              <div className="pr-1">
                <div className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-widest text-teal-100 drop-shadow-sm">
                  SMK XYZ
                </div>
                <div className="text-xs sm:text-sm font-bold text-white leading-tight drop-shadow-sm">
                  Akuntansi &amp; Keuangan Lembaga
                </div>
              </div>
            </div>

            {/* Blok Judul dengan Background Semi-Transparan (Frosted Glass) */}
            <div className="relative z-10 mt-24 sm:mt-28 lg:mt-0 bg-[#0B3B36]/45 backdrop-blur-md border border-white/20 rounded-xl sm:rounded-2xl p-4 sm:p-5 shadow-lg space-y-1.5 sm:space-y-2">
              <h1 className="text-xl sm:text-[26px] font-bold tracking-tight leading-snug text-white drop-shadow-sm">
                BMS — Bank Mini SMK
              </h1>
              <p className="text-xs sm:text-sm text-white/95 leading-relaxed drop-shadow-sm">
                Sistem Informasi Bank Mini untuk mendukung praktik transaksi perbankan siswa/siswi SMK.
              </p>
              <div className="pt-1 flex items-center gap-2 text-[11px] text-amber-200 font-medium drop-shadow-sm">
                <ShieldCheck className="w-4 h-4 text-amber-300 shrink-0" />
                <span>Akses Terbatas · Pencatatan Transaksi Terverifikasi</span>
              </div>
            </div>
          </div>

          {/* Kanan: Form Autentikasi dengan 2 Watermark Logo Oversize Sejajar di Bawah */}
          <div className="lg:col-span-6 p-7 sm:p-9 flex flex-col justify-center bg-white relative overflow-hidden">
            <div
              aria-hidden="true"
              className="pointer-events-none select-none absolute inset-x-0 -bottom-20 flex items-end justify-center gap-4 opacity-[0.08]"
            >
              <img
                src="/images/smk-xyz-logo.jpg"
                alt=""
                className="w-64 h-64 sm:w-72 sm:h-72 object-contain mix-blend-multiply shrink-0"
              />
              <img
                src="/images/bms-logo.jpg"
                alt=""
                className="w-64 h-64 sm:w-72 sm:h-72 object-contain mix-blend-multiply shrink-0"
              />
            </div>
            <div className="relative z-10">
              <div className="mb-7">
                <h2 className="text-xl font-bold text-slate-900 tracking-tight">
                  Masuk ke Portal
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Gunakan akun resmi yang terdaftar pada BMS.
                </p>
              </div>

              {error && (
                <AlertBanner type="error" message={error} onClose={() => setError(null)} />
              )}

              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Username
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      autoComplete="username"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="Masukkan username"
                      className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-mist bg-cloud/40 focus:bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-tosca/25 focus:border-tosca transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type={showPwd ? "text" : "password"}
                      required
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Masukkan password"
                      className="w-full pl-10 pr-10 py-2.5 rounded-lg border border-mist bg-cloud/40 focus:bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-tosca/25 focus:border-tosca transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPwd(!showPwd)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    >
                      {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 px-4 rounded-lg bg-tosca hover:bg-tosca-hover text-white font-semibold text-sm transition-colors disabled:opacity-60 shadow-sm"
                >
                  {loading ? "Memverifikasi..." : "Masuk ke Sistem"}
                </button>
              </form>

              <div className="mt-8 pt-5 border-t border-mist flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-500">
                <button
                  type="button"
                  onClick={() => {
                    setForgotId(username);
                    setForgotMsg(null);
                    setForgotOpen(true);
                  }}
                  className="text-slate-600 hover:text-tosca hover:underline font-medium inline-flex items-center gap-1 text-left"
                >
                  <HelpCircle className="w-3.5 h-3.5 text-tosca" />
                  Lupa password? Hubungi Administrator
                </button>
                <button
                  type="button"
                  onClick={() => setRecoveryOpen(true)}
                  className="text-tosca hover:underline font-medium inline-flex items-center gap-1"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  Pemulihan Admin
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <footer className="py-4 text-center text-[11px] text-slate-500/90 relative z-10">
        &copy; 2026 BMS — Bank Mini SMK
      </footer>

      {/* Modal Pengajuan Lupa Password ke Administrator */}
      <Modal
        open={forgotOpen}
        onClose={() => {
          setForgotOpen(false);
          setForgotMsg(null);
        }}
        title="Ajukan Reset Password ke Administrator"
      >
        {forgotMsg && (
          <AlertBanner
            type={forgotMsg.type}
            message={forgotMsg.text}
            onClose={() => setForgotMsg(null)}
          />
        )}
        <form onSubmit={handleForgotPassword} className="space-y-4">
          <p className="text-xs text-slate-600 leading-relaxed">
            Masukkan username atau kode akun Anda (Guru Pembina / Siswa Teller). Notifikasi akan langsung masuk ke portal Administrator untuk dibuatkan password sementara.
          </p>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Username atau Kode User
            </label>
            <input
              type="text"
              required
              value={forgotId}
              onChange={(e) => setForgotId(e.target.value)}
              placeholder="Contoh: teller.siswa1 atau TLR-001"
              className="w-full px-3 py-2 rounded-lg border border-mist text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Catatan / Keterangan (Opsional)
            </label>
            <input
              type="text"
              value={forgotNote}
              onChange={(e) => setForgotNote(e.target.value)}
              placeholder="Contoh: Lupa password setelah libur sekolah"
              className="w-full px-3 py-2 rounded-lg border border-mist text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setForgotOpen(false)}
              className="px-4 py-2 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-100"
            >
              Tutup
            </button>
            <button
              type="submit"
              disabled={forgotLoading}
              className="px-4 py-2 rounded-lg text-sm font-semibold bg-tosca hover:bg-tosca-hover text-white disabled:opacity-60"
            >
              {forgotLoading ? "Mengirim..." : "Kirim Permintaan ke Admin"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Pemulihan Darurat Administrator */}
      <Modal
        open={recoveryOpen}
        onClose={() => {
          setRecoveryOpen(false);
          setRecMsg(null);
        }}
        title="Pemulihan Darurat Administrator (Break-Glass)"
      >
        {recMsg && (
          <AlertBanner
            type={recMsg.type}
            message={recMsg.text}
            onClose={() => setRecMsg(null)}
          />
        )}
        <form onSubmit={handleAdminRecovery} className="space-y-4">
          <div className="p-3 rounded-lg bg-butter-pastel/70 border border-butter-border text-xs text-butter-text flex items-start gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              Khusus akun Administrator menggunakan Master Recovery Key yang disimpan oleh Pimpinan/IT Sekolah.
            </span>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Username Administrator
            </label>
            <input
              type="text"
              required
              value={recUser}
              onChange={(e) => setRecUser(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-mist text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Master Recovery Key
            </label>
            <input
              type="password"
              required
              autoComplete="off"
              value={recKey}
              onChange={(e) => setRecKey(e.target.value)}
              placeholder="Masukkan Master Recovery Key"
              className="w-full px-3 py-2 rounded-lg border border-mist text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Password Baru (min. 8 karakter)
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={recPass}
              onChange={(e) => setRecPass(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-mist text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setRecoveryOpen(false)}
              className="px-4 py-2 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-100"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={recLoading}
              className="px-4 py-2 rounded-lg text-sm font-semibold bg-tosca hover:bg-tosca-hover text-white disabled:opacity-60"
            >
              {recLoading ? "Memproses..." : "Pulihkan Password"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
