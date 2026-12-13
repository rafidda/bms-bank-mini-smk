"use client";

import React, { useMemo, useState } from "react";
import { BookOpen, ChevronRight, HelpCircle, Layers, ShieldCheck } from "lucide-react";
import { AppShell, ClientUser } from "@/components/AppShell";
import { useSession } from "@/components/SessionContext";
import { PageHeader } from "@/components/ui/Primitives";
import { roleLabel } from "@/lib/format";

interface GuideTopic {
  id: string;
  group: "Panduan Menu" | "Prinsip & Keamanan" | "Akuntansi SBB";
  title: string;
  summary: string;
  points: string[];
}

function getTopicsForRole(role: ClientUser["role"]): GuideTopic[] {
  const roleMenus: Record<ClientUser["role"], GuideTopic[]> = {
    ADMIN: [
      {
        id: "admin-users",
        group: "Panduan Menu",
        title: "Manajemen Pengguna & Masa Aktif",
        summary: "Mengelola siklus hidup akun pengguna internal BMS SMK Islamiyah.",
        points: [
          "Tambahkan akun baru untuk Guru Pembina atau Siswa Teller; sistem otomatis menerbitkan kode permanen (ADM-XXX / GRU-XXX / TLR-XXX).",
          "Atur Masa Aktif (Aktif Mulai s.d. Berakhir Pada) untuk akun siswa praktik per semester. Akun yang melewati tanggal berakhir otomatis ditolak saat login.",
          "Akun tidak dapat dihapus (No Hard Delete) demi menjaga jejak audit; gunakan tombol Non-Aktifkan apabila pengguna sudah tidak bertugas.",
          "Setiap perubahan biodata, status, maupun masa aktif mencatat siapa yang mengubah pada Audit Log Sistem.",
        ],
      },
      {
        id: "admin-rbac",
        group: "Panduan Menu",
        title: "Hak Akses & Kontrol Menu Dinamis",
        summary: "Mengendalikan akses menu per peran maupun pengecualian khusus per pengguna.",
        points: [
          "Tab Matriks Peran menampilkan toggle kontrol untuk Guru Pembina dan Siswa Teller, sementara hak akses inti Administrator dikunci agar tidak menonaktifkan kontrol sistem.",
          "Tab Kontrol Per Pengguna memungkinkan pembatasan fitur spesifik bagi siswa tertentu (misalnya teller baru hanya dibuka akses Cek Saldo dan Setoran Tunai terlebih dahulu).",
          "Setiap perubahan langsung berdampak pada sidebar menu dan proteksi API server-side.",
        ],
      },
      {
        id: "admin-password",
        group: "Panduan Menu",
        title: "Lupa Password & Pemulihan Darurat Admin",
        summary: "Prosedur reset sandi untuk Guru/Siswa serta pemulihan Break-Glass khusus Administrator.",
        points: [
          "Guru Pembina atau Siswa Teller yang lupa password melapor ke Administrator -> Admin klik tombol Reset Password -> pengguna otomatis diminta mengganti password saat login berikutnya.",
          "Jika Administrator lupa password, gunakan tombol Pemulihan Admin di halaman Login memakai Master Recovery Key (disimpan offline oleh Pimpinan/IT Sekolah) atau jalankan skrip server 'npm run reset-admin'.",
        ],
      },
      {
        id: "admin-backup",
        group: "Panduan Menu",
        title: "Backup & Restore Data + Audit Log",
        summary: "Pengamanan arsip database harian dan pemantauan keamanan.",
        points: [
          "Snapshot backup dilengkapi verifikasi checksum SHA-256 dan dapat diunduh dalam format .json.",
          "Setiap proses Restore otomatis membuat Safety Snapshot (PRE_RESTORE) terlebih dahulu sebelum memulihkan data.",
          "Administrator tetap menerapkan Chinese Wall: tidak melihat saldo kas maupun mutasi nominal nasabah.",
        ],
      },
    ],
    GURU_PEMBINA: [
      {
        id: "guru-sbb",
        group: "Panduan Menu",
        title: "Master SBB (Neraca) & Produk Tabungan",
        summary: "Mengatur akun Sub Buku Bank standar neraca dan jenis tabungan sekolah.",
        points: [
          "Halaman Master SBB menampilkan Neraca 2 sisi: Kiri (AKTIVA: 101 Kas Sekolah, 102 Penempatan Bank Umum) dan Kanan (PASIVA: 201 Tabungan Umum, 202 Study Tour, 203 Prakerin, 204 Qurban, 209 Tampungan Rektup).",
          "Setiap produk tabungan memiliki 2 digit kode urut produk (01, 02, 03, 04) yang otomatis membentuk nomor rekening siswa.",
          "Produk khusus seperti Study Tour, Prakerin, dan Qurban dapat dikunci penarikannya secara massal, dan dibuka sewaktu jadwal kegiatan tiba.",
        ],
      },
      {
        id: "guru-nasabah",
        group: "Panduan Menu",
        title: "Nasabah, Izin Tarik Khusus & Rektup",
        summary: "Pendaftaran nasabah (CIF), pembukaan rekening otomatis, dan penutupan rekening.",
        points: [
          "Format nomor rekening otomatis: [2 digit Kode Sekolah][2 digit Kode Produk]-[4 digit Tahun Ajaran]-[3 digit Urut], contoh 0101-2026-001.",
          "Untuk kondisi mendesak pada produk terkunci (misal siswa pindah atau batal ikut Study Tour), aktifkan Izin Penarikan Khusus (1x transaksi) pada tombol Kelola rekening.",
          "Penutupan rekening (Rektup) mensyaratkan saldo Rp 0. Jika alumni masih memiliki sisa saldo, ubah status ke PENDING_CLOSE agar Teller menarik lunas atau memindahkannya ke SBB 209 Tampungan.",
        ],
      },
      {
        id: "guru-reversal",
        group: "Panduan Menu",
        title: "Persetujuan Jurnal Balik (Reversal)",
        summary: "Otorisasi Maker-Checker atas permintaan koreksi dari Siswa Teller.",
        points: [
          "Verifikasi alasan kesalahan dan kecocokan slip fisik sebelum menekan Setujui Jurnal Balik.",
          "Saat disetujui, sistem otomatis menerbitkan transaksi pembalik dengan posisi Debit/Kredit terbalik dan menandai transaksi asal REVERSED tanpa menghapusnya.",
          "Jurnal Balik Pasca-Closing (kondisi sangat khusus) diposting pada tanggal operasional OPEN hari ini sehingga laporan closing lama tetap utuh.",
        ],
      },
      {
        id: "guru-laporan",
        group: "Panduan Menu",
        title: "Hari Operasional, Laporan & Arsip PDF",
        summary: "Pemantauan closing harian dan pencetakan arsip fisik bertanda tangan.",
        points: [
          "Menu Laporan Lengkap menyediakan tab Transaksi & Rekening Koran, Neraca Saldo SBB, Kinerja Praktik Siswa Teller, dan Audit Jurnal Balik.",
          "Ekspor PDF otomatis menyertakan Kop BMS SMK Islamiyah dan blok tanda tangan fisik Guru Pembina serta Petugas Teller untuk arsip sekolah.",
          "Guru Pembina juga berwenang melakukan Backup dan Restore data.",
        ],
      },
    ],
    SISWA_TELLER: [
      {
        id: "teller-transaksi",
        group: "Panduan Menu",
        title: "Setoran Tunai, Penarikan & Cek Saldo",
        summary: "Pelayanan loket harian menggunakan pencarian rekening langsung.",
        points: [
          "Ketik nama nasabah, nomor rekening (0101-...), atau NIS pada kotak pencarian di atas daftar rekening lalu klik rekening yang dituju (mudah membedakan nasabah yang memiliki 2+ rekening).",
          "Periksa pratinjau Jurnal Otomatis (Debit/Kredit SBB) di sisi kanan sebelum menekan tombol Posting, lalu unduh Slip Bukti Transaksi PDF.",
          "Pada rekening berstatus PENDING_CLOSE (instruksi Rektup dari Guru), Anda dapat menarik lunas atau memindahkan sisa saldo ke SBB 209 Tampungan.",
        ],
      },
      {
        id: "teller-kasbank",
        group: "Panduan Menu",
        title: "Kas Bank Umum (SBB 101 ↔ 102)",
        summary: "Menjaga keamanan kas fisik agar tidak menumpuk di brankas sekolah.",
        points: [
          "Gunakan Penempatan Kas (101 → 102) saat menyetor kelebihan uang tunai ke Bank Umum mitra, dan Penarikan Suplai (102 → 101) bila kas loket membutuhkan tambahan uang tunai.",
          "Wajib mencantumkan Nomor Bukti Setor/Tarik resmi dari Bank Umum.",
          "Pantau widget Neraca SBB Ringkas untuk melihat keseimbangan posisi Kas & Bank terhadap total tabungan nasabah.",
        ],
      },
      {
        id: "teller-reversal",
        group: "Panduan Menu",
        title: "Ajukan Jurnal Balik (Normal & Pasca-Closing)",
        summary: "Prosedur resmi koreksi kesalahan input transaksi.",
        points: [
          "Transaksi yang sudah tersimpan tidak dapat dihapus. Pilih transaksi yang keliru pada menu Ajukan Jurnal Balik dan tulis alasan spesifik.",
          "Untuk kesalahan yang baru disadari beberapa hari/minggu setelah hari di-closing, centang opsi Kondisi Sangat Khusus Pasca-Closing dan isi alasan audit detail minimal 20 karakter.",
          "Koordinasikan dengan Guru Pembina agar permintaan segera diverifikasi.",
        ],
      },
      {
        id: "teller-closing",
        group: "Panduan Menu",
        title: "Closing Harian, Cash Count & Backup Data",
        summary: "Penutupan operasional akhir hari dan pencadangan data harian.",
        points: [
          "Pastikan seluruh permintaan Jurnal Balik berstatus PENDING sudah diproses Guru Pembina sebelum Closing.",
          "Hitung uang fisik di laci/brankas, masukkan pada kolom Cash Count, cetak Berita Acara Cash Count PDF untuk ditandatangani Pembimbing, lalu klik Proses Closing.",
          "Closing otomatis mengunci tanggal lama, memajukan tanggal operasional, dan membuat Snapshot Backup Harian. Anda juga dapat menekan Backup Data kapan saja untuk berjaga-jaga (Restore hanya oleh Guru & Admin).",
        ],
      },
    ],
  };

  const sharedTopics: GuideTopic[] = [
    {
      id: "prinsip-keamanan",
      group: "Prinsip & Keamanan",
      title: "Mengapa Sistem Dirancang Seperti Ini?",
      summary: "Rasional tata kelola keamanan dan pemisahan tugas (Segregation of Duties) BMS.",
      points: [
        "Mengapa User tidak bisa dihapus? Karena setiap transaksi dan data master terhubung ke pelaku; menonaktifkan akun menjaga jejak audit permanen.",
        "Mengapa tidak ada registrasi akun mandiri? Karena BMS mengelola uang asli internal sekolah sehingga seluruh akun wajib diterbitkan Administrator.",
        "Mengapa Siswa Teller tidak bisa mendaftarkan nasabah? Untuk mencegah risiko fraud pembuatan nasabah/rekening fiktif oleh pemegang kas tunai.",
        "Mengapa transaksi wajib Jurnal Balik (tidak bisa dihapus)? Standar perbankan (Immutable Ledger) mewajibkan setiap mutasi kas tetap tercatat dan koreksi disetujui Supervisor (Guru Pembina).",
        "Mengapa Siswa Teller boleh Backup tetapi tidak boleh Restore? Agar siswa bisa mencadangkan data harian untuk berjaga-jaga, namun tidak bisa menimpa ulang database untuk menghilangkan jejak transaksi.",
      ],
    },
    {
      id: "akuntansi-sbb",
      group: "Akuntansi SBB",
      title: "Konsep Neraca SBB & SBB 209 Tampungan",
      summary: "Hubungan keseimbangan Aktiva (Kiri) dan Pasiva (Kanan) pada Bank Mini SMK.",
      points: [
        "Persamaan Dasar Neraca Bank Mini: TOTAL AKTIVA (101 Kas Sekolah + 102 Penempatan Bank Umum) = TOTAL PASIVA (201 Tabungan Umum + 202 Study Tour + 203 Prakerin + 204 Qurban + 209 Tampungan Rektup).",
        "Setoran Tunai: Debit 101 Kas Bank Mini, Kredit 20x SBB Produk Tabungan (Aktiva & Pasiva sama-sama bertambah).",
        "Penarikan Tunai: Debit 20x SBB Produk Tabungan, Kredit 101 Kas Bank Mini (Aktiva & Pasiva sama-sama berkurang).",
        "Penempatan Kas ke Bank Umum: Debit 102 Penempatan Bank, Kredit 101 Kas Sekolah (total Aktiva tetap seimbang, hanya berpindah lokasi penyimpanan).",
        "SBB 209 Tampungan Rektup: Menampung sisa saldo siswa lulus yang rekeningnya ditutup (Rektup) sehingga hak dana siswa tetap tercatat rapi sebagai kewajiban bank sekolah.",
      ],
    },
  ];

  return [...roleMenus[role], ...sharedTopics];
}

export default function PanduanPage() {
  const { user } = useSession();
  const topics = useMemo(() => (user ? getTopicsForRole(user.role) : []), [user]);
  const [activeId, setActiveId] = useState<string>("");

  const activeTopic =
    topics.find((t) => t.id === activeId) ?? topics[0] ?? null;

  const groups: GuideTopic["group"][] = [
    "Panduan Menu",
    "Prinsip & Keamanan",
    "Akuntansi SBB",
  ];

  return (
    <AppShell>
      <PageHeader
        title="Panduan Pengguna"
        subtitle={
          user
            ? `Dokumentasi operasional khusus ${roleLabel(user.role)} dan prinsip akuntansi BMS SMK Islamiyah`
            : "Panduan operasional BMS SMK Islamiyah"
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Sidebar Topik di Kiri */}
        <aside className="lg:col-span-4 bg-white border border-mist rounded-xl p-4 space-y-5">
          {groups.map((grp) => {
            const list = topics.filter((t) => t.group === grp);
            if (list.length === 0) return null;
            return (
              <div key={grp}>
                <div className="px-2.5 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                  {grp === "Panduan Menu" ? (
                    <BookOpen className="w-3.5 h-3.5 text-tosca" />
                  ) : grp === "Prinsip & Keamanan" ? (
                    <ShieldCheck className="w-3.5 h-3.5 text-tosca" />
                  ) : (
                    <Layers className="w-3.5 h-3.5 text-tosca" />
                  )}
                  <span>{grp}</span>
                </div>
                <div className="space-y-1">
                  {list.map((t) => {
                    const selected = activeTopic?.id === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setActiveId(t.id)}
                        className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium flex items-center justify-between gap-2 transition-colors ${
                          selected
                            ? "bg-tosca-pastel text-emeraldDeep font-semibold border border-teal-200/80"
                            : "text-slate-600 hover:bg-cloud hover:text-slate-900"
                        }`}
                      >
                        <span className="truncate">{t.title}</span>
                        <ChevronRight
                          className={`w-4 h-4 shrink-0 ${
                            selected ? "text-tosca" : "text-slate-300"
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </aside>

        {/* Konten Penjelasan di Kanan */}
        <section className="lg:col-span-8 bg-white border border-mist rounded-xl p-6 sm:p-7 min-h-[420px]">
          {activeTopic && (
            <div key={activeTopic.id} className="animate-page-in space-y-5">
              <div className="pb-4 border-b border-mist">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-butter-pastel border border-butter-border text-butter-text text-[11px] font-semibold">
                  <HelpCircle className="w-3 h-3" />
                  {activeTopic.group}
                </span>
                <h2 className="text-xl font-bold text-slate-900 mt-2.5">
                  {activeTopic.title}
                </h2>
                <p className="text-sm text-slate-500 mt-1">{activeTopic.summary}</p>
              </div>

              <div className="space-y-3">
                {activeTopic.points.map((pt, idx) => (
                  <div
                    key={idx}
                    className="p-4 rounded-xl bg-cloud/70 border border-mist flex items-start gap-3"
                  >
                    <span className="w-6 h-6 rounded-full bg-tosca text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                      {idx + 1}
                    </span>
                    <p className="text-sm text-slate-700 leading-relaxed">{pt}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
