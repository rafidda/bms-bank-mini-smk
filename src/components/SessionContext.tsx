"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowDownLeft,
  ArrowUpRight,
  BookOpen,
  Building2,
  CalendarClock,
  CheckSquare,
  DatabaseBackup,
  FileBarChart2,
  KeyRound,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  RotateCcw,
  ScrollText,
  Search,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import { formatDateID, roleLabel } from "@/lib/format";

export interface ClientUser {
  id: number;
  userCode: string;
  username: string;
  fullName: string;
  role: "ADMIN" | "GURU_PEMBINA" | "SISWA_TELLER";
  nisNip: string | null;
  mustChangePassword: boolean;
  permissions: string[];
}

interface SessionContextValue {
  user: ClientUser | null;
  openDay: { id: number; businessDate: string; status: string } | null;
  loading: boolean;
  refreshSession: () => Promise<void>;
}

const SessionContext = createContext<SessionContextValue>({
  user: null,
  openDay: null,
  loading: true,
  refreshSession: async () => {},
});

export function useSession() {
  return useContext(SessionContext);
}

interface NavItem {
  label: string;
  href: string;
  icon: React.ReactNode;
  permission?: string;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

function getNavGroups(role: ClientUser["role"]): NavGroup[] {
  if (role === "ADMIN") {
    return [
      {
        title: "Utama",
        items: [
          { label: "Dashboard Sistem", href: "/admin/dashboard", icon: <LayoutDashboard className="w-4 h-4" />, permission: "admin.dashboard" },
        ],
      },
      {
        title: "Tata Kelola Akses",
        items: [
          { label: "Manajemen Pengguna", href: "/admin/pengguna", icon: <Users className="w-4 h-4" />, permission: "admin.users" },
          { label: "Hak Akses & Menu", href: "/admin/hak-akses", icon: <ShieldCheck className="w-4 h-4" />, permission: "admin.permissions" },
          { label: "Audit Log Sistem", href: "/admin/audit-log", icon: <ScrollText className="w-4 h-4" />, permission: "admin.audit_logs" },
        ],
      },
      {
        title: "Utilitas & Bantuan",
        items: [
          { label: "Backup & Restore", href: "/backup", icon: <DatabaseBackup className="w-4 h-4" />, permission: "common.backup_create" },
          { label: "Panduan Pengguna", href: "/panduan", icon: <BookOpen className="w-4 h-4" />, permission: "common.user_guide" },
          { label: "Keamanan Akun", href: "/keamanan", icon: <KeyRound className="w-4 h-4" /> },
        ],
      },
    ];
  }

  if (role === "GURU_PEMBINA") {
    return [
      {
        title: "Utama",
        items: [
          { label: "Dashboard Keuangan", href: "/guru/dashboard", icon: <LayoutDashboard className="w-4 h-4" />, permission: "guru.dashboard" },
        ],
      },
      {
        title: "Master Bank Mini",
        items: [
          { label: "Master SBB (Neraca)", href: "/guru/sbb", icon: <Layers className="w-4 h-4" />, permission: "guru.sbb" },
          { label: "Produk Tabungan", href: "/guru/produk", icon: <Package className="w-4 h-4" />, permission: "guru.products" },
          { label: "Nasabah & Rekening", href: "/guru/nasabah", icon: <Users className="w-4 h-4" />, permission: "guru.customers" },
        ],
      },
      {
        title: "Pengawasan & Laporan",
        items: [
          { label: "Persetujuan Jurnal Balik", href: "/guru/jurnal-balik", icon: <RotateCcw className="w-4 h-4" />, permission: "guru.reversals" },
          { label: "Hari Operasional", href: "/guru/operasional", icon: <CalendarClock className="w-4 h-4" />, permission: "guru.business_days" },
          { label: "Laporan Lengkap", href: "/guru/laporan", icon: <FileBarChart2 className="w-4 h-4" />, permission: "guru.reports" },
        ],
      },
      {
        title: "Utilitas & Bantuan",
        items: [
          { label: "Backup & Restore", href: "/backup", icon: <DatabaseBackup className="w-4 h-4" />, permission: "common.backup_create" },
          { label: "Panduan Pengguna", href: "/panduan", icon: <BookOpen className="w-4 h-4" />, permission: "common.user_guide" },
          { label: "Keamanan Akun", href: "/keamanan", icon: <KeyRound className="w-4 h-4" /> },
        ],
      },
    ];
  }

  return [
    {
      title: "Utama",
      items: [
        { label: "Dashboard Teller", href: "/teller/dashboard", icon: <LayoutDashboard className="w-4 h-4" />, permission: "teller.dashboard" },
        { label: "Cek Saldo Nasabah", href: "/teller/cek-saldo", icon: <Search className="w-4 h-4" />, permission: "teller.lookup" },
      ],
    },
    {
      title: "Layanan Transaksi",
      items: [
        { label: "Setoran Tunai", href: "/teller/setoran", icon: <ArrowDownLeft className="w-4 h-4" />, permission: "teller.deposit" },
        { label: "Penarikan Tunai", href: "/teller/penarikan", icon: <ArrowUpRight className="w-4 h-4" />, permission: "teller.withdrawal" },
        { label: "Kas Bank Umum", href: "/teller/kas-bank", icon: <Building2 className="w-4 h-4" />, permission: "teller.bank_transfer" },
        { label: "Ajukan Jurnal Balik", href: "/teller/jurnal-balik", icon: <RotateCcw className="w-4 h-4" />, permission: "teller.reversals" },
      ],
    },
    {
      title: "Pelaporan & Tutup Buku",
      items: [
        { label: "Laporan Teller", href: "/teller/laporan", icon: <FileBarChart2 className="w-4 h-4" />, permission: "teller.reports" },
        { label: "Closing Harian", href: "/teller/closing", icon: <CheckSquare className="w-4 h-4" />, permission: "teller.closing" },
      ],
    },
    {
      title: "Utilitas & Bantuan",
      items: [
        { label: "Backup Data", href: "/backup", icon: <DatabaseBackup className="w-4 h-4" />, permission: "common.backup_create" },
        { label: "Panduan Pengguna", href: "/panduan", icon: <BookOpen className="w-4 h-4" />, permission: "common.user_guide" },
        { label: "Keamanan Akun", href: "/keamanan", icon: <KeyRound className="w-4 h-4" /> },
      ],
    },
  ];
}

export function PersistentPortalLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<ClientUser | null>(null);
  const [openDay, setOpenDay] = useState<{ id: number; businessDate: string; status: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);

  const isPublicRoute = pathname === "/login";

  const refreshSession = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (!res.ok) {
        setUser(null);
        setOpenDay(null);
        return;
      }
      const data = await res.json();
      setUser(data.user ?? null);
      setOpenDay(data.openBusinessDay ?? null);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  // Muat sesi saat pertama kali mount atau saat kembali dari /login
  useEffect(() => {
    if (isPublicRoute) {
      setLoading(false);
      return;
    }
    if (!user) {
      refreshSession();
    }
  }, [isPublicRoute, user, refreshSession]);

  useEffect(() => {
    if (isPublicRoute || loading) return;
    if (!user) {
      router.replace("/login");
      return;
    }
    if (user.mustChangePassword && pathname !== "/keamanan") {
      router.replace("/keamanan");
    }
  }, [isPublicRoute, loading, user, pathname, router]);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    setOpenDay(null);
    router.replace("/login");
  }

  if (isPublicRoute) {
    return (
      <SessionContext.Provider value={{ user, openDay, loading, refreshSession }}>
        {children}
      </SessionContext.Provider>
    );
  }

  if (loading || !user) {
    return (
      <SessionContext.Provider value={{ user, openDay, loading, refreshSession }}>
        <div className="min-h-screen bg-cloud flex items-center justify-center">
          <div className="flex items-center gap-3 text-tosca text-sm font-medium">
            <img src="/images/bms-logo.jpg" alt="BMS" className="w-8 h-8 rounded-lg object-contain animate-pulse" />
            <span>Memuat BMS — Bank Mini SMK Islamiyah...</span>
          </div>
        </div>
      </SessionContext.Provider>
    );
  }

  const navGroups = getNavGroups(user.role)
    .map((g) => ({
      ...g,
      items: g.items.filter(
        (item) => !item.permission || user.permissions.includes(item.permission)
      ),
    }))
    .filter((g) => g.items.length > 0);

  return (
    <SessionContext.Provider value={{ user, openDay, loading, refreshSession }}>
      <div className="min-h-screen bg-cloud flex relative overflow-x-clip">
        {/* Watermark Logo Halus di Latar Belakang */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed bottom-[-40px] right-[-30px] z-0 w-[360px] h-[360px] opacity-[0.045] select-none"
        >
          <img
            src="/images/bms-logo.jpg"
            alt=""
            className="w-full h-full object-contain mix-blend-multiply"
          />
        </div>

        {/* Sidebar Persisten (Tidak Pernah Flicker!) */}
        <aside
          className={`fixed inset-y-0 left-0 z-40 w-64 bg-emeraldDeep text-teal-50 flex flex-col transition-transform duration-200 lg:translate-x-0 ${
            mobileOpen ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          <div className="h-16 px-5 flex items-center justify-between border-b border-white/10">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-white p-1 flex items-center justify-center shadow-sm">
                <img
                  src="/images/bms-logo.jpg"
                  alt="Logo BMS"
                  className="w-full h-full object-contain"
                />
              </div>
              <div>
                <div className="text-sm font-semibold tracking-tight text-white leading-tight">
                  BMS Bank Mini
                </div>
                <div className="text-[11px] text-teal-200/75 leading-tight">
                  SMK Islamiyah
                </div>
              </div>
            </div>
            <button
              onClick={() => setMobileOpen(false)}
              className="lg:hidden text-teal-200 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
            {navGroups.map((group) => (
              <div key={group.title}>
                <p className="px-3 text-[10px] font-semibold uppercase tracking-widest text-teal-200/50 mb-1.5">
                  {group.title}
                </p>
                <div className="space-y-0.5">
                  {group.items.map((item) => {
                    const active = pathname === item.href;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setMobileOpen(false)}
                        className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-150 ${
                          active
                            ? "bg-tosca text-white shadow-sm translate-x-0.5"
                            : "text-teal-100/80 hover:bg-emeraldDark hover:text-white hover:translate-x-0.5"
                        }`}
                      >
                        {item.icon}
                        <span className="truncate">{item.label}</span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>

          <div className="p-3 border-t border-white/10">
            <button
              onClick={handleLogout}
              className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium text-teal-100/80 hover:bg-rose-950/60 hover:text-rose-200 transition-colors"
            >
              <LogOut className="w-4 h-4" />
              <span>Keluar Sesi</span>
            </button>
          </div>
        </aside>

        {mobileOpen && (
          <div
            onClick={() => setMobileOpen(false)}
            className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden"
          />
        )}

        <div className="flex-1 lg:pl-64 flex flex-col min-w-0 relative z-10">
          <header className="sticky top-0 z-20 h-16 glass-header border-b border-mist px-4 sm:px-8 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setMobileOpen(true)}
                className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
              >
                <Menu className="w-5 h-5" />
              </button>
              {openDay && user.role !== "ADMIN" ? (
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-tosca-pastel border border-teal-200/80 text-xs font-medium text-emeraldDeep">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  <span>Hari Operasional: {formatDateID(openDay.businessDate)}</span>
                </div>
              ) : (
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-100 border border-slate-200 text-xs font-medium text-slate-700">
                  <span>Portal Tata Kelola Sistem</span>
                </div>
              )}
            </div>

            <div className="flex items-center gap-3">
              <div className="text-right hidden sm:block">
                <div className="text-sm font-semibold text-slate-900 leading-tight">
                  {user.fullName}
                </div>
                <div className="text-xs text-slate-500 leading-tight">
                  {roleLabel(user.role)} · {user.userCode}
                </div>
              </div>
              <div className="w-9 h-9 rounded-full bg-tosca text-white text-xs font-semibold flex items-center justify-center shadow-sm">
                {user.fullName
                  .split(" ")
                  .slice(0, 2)
                  .map((w) => w[0])
                  .join("")
                  .toUpperCase()}
              </div>
            </div>
          </header>

          <main
            key={pathname}
            className="flex-1 p-5 sm:p-8 max-w-7xl w-full mx-auto animate-page-in"
          >
            {children}
          </main>

          <footer className="py-4 px-6 text-center text-[11px] text-slate-400 border-t border-mist/60">
            &copy; 2026 BMS — Bank Mini SMK
          </footer>
        </div>
      </div>
    </SessionContext.Provider>
  );
}
