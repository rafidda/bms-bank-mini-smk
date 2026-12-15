"use client";

import React, { useMemo, useState } from "react";
import { BookOpen, ChevronRight, ClipboardList, Info, Lightbulb } from "lucide-react";
import { AppShell, ClientUser } from "@/components/AppShell";
import { useSession } from "@/components/SessionContext";
import { PageHeader } from "@/components/ui/Primitives";
import { roleLabel } from "@/lib/format";

interface GuideTopic {
  id: string;
  group: "Cara Penggunaan" | "Ketentuan Operasional";
  title: string;
  summary: string;
  steps: string[];
  note?: string;
}

function getTopicsForRole(role: ClientUser["role"]): GuideTopic[] {
  const roleGuides: Record<ClientUser["role"], GuideTopic[]> = {
    SISWA_TELLER: [
      {
        id: "teller-setoran",
        group: "Cara Penggunaan",
        title: "Menerima Setoran Tunai",
        summary: "Langkah mencatat setoran tabungan siswa/nasabah di loket.",
        steps: [
          "Terima slip setoran manual dan uang tunai dari nasabah, lalu hitung uang terlebih dahulu untuk memastikan jumlahnya sesuai.",
          "Buka menu Setoran Tunai, kemudian ketik nama nasabah, NIS, atau nomor rekening pada kotak pencarian dan klik rekening yang tepat.",
          "Masukkan nominal setoran sesuai uang yang diterima dan tambahkan keterangan singkat bila diperlukan.",
          "Periksa kembali nama nasabah, jenis tabungan, dan nominalnya, lalu klik Simpan Setoran.",
          "Unduh atau cetak Slip Bukti Transaksi untuk diserahkan kepada nasabah sebagai tanda terima.",
        ],
        note: "Jika satu nasabah memiliki lebih dari satu rekening (misalnya Tabungan Umum dan Study Tour), pastikan memilih produk tabungan yang sesuai dengan slip manualnya.",
      },
      {
        id: "teller-penarikan",
        group: "Cara Penggunaan",
        title: "Melayani Penarikan & Tutup Rekening",
        summary: "Langkah memproses penarikan tunai serta penyelesaian rekening yang akan ditutup.",
        steps: [
          "Periksa identitas atau buku tabungan nasabah serta slip penarikan manual yang sudah diisi.",
          "Buka menu Penarikan Tunai, cari rekening nasabah pada daftar, lalu cek saldo tersedia dan saldo mengendap minimalnya.",
          "Masukkan nominal penarikan. Sistem otomatis menahan transaksi bila nominal melebihi saldo yang boleh ditarik.",
          "Untuk tabungan kegiatan yang sedang dikunci (seperti Study Tour atau Prakerin), penarikan hanya bisa dilakukan setelah Guru Pembina mengaktifkan Izin Tarik Khusus pada rekening tersebut.",
          "Setelah disimpan, cetak Slip Bukti Penarikan, serahkan uang tunai kepada nasabah, dan minta nasabah memeriksa ulang jumlah uangnya.",
        ],
        note: "Untuk rekening berstatus Siap Ditutup (instruksi Rektup dari Guru Pembina), Anda dapat memilih penarikan lunas tunai atau pemindahan sisa saldo ke Tampungan SBB 209 agar saldo rekening menjadi Rp 0.",
      },
      {
        id: "teller-ceksaldo",
        group: "Cara Penggunaan",
        title: "Cek Saldo & Cetak Rekening Koran",
        summary: "Melayani nasabah yang ingin mengetahui saldo atau meminta riwayat transaksi.",
        steps: [
          "Buka menu Cek Saldo Nasabah, lalu ketik nama atau nomor rekening pada kolom pencarian.",
          "Klik rekening yang dimaksud untuk melihat saldo terkini beserta daftar transaksi terakhirnya.",
          "Jika nasabah membutuhkan rincian mutasi satu semester atau satu tahun ajaran, buka menu Laporan Teller lalu pilih tab Rekening Koran.",
          "Pilih rekening nasabah dan periode waktu yang diminta, lalu klik Cetak / Unduh PDF Rekening Koran.",
        ],
        note: "Transaksi yang terjadi sebelum tanggal awal periode akan dirangkum otomatis pada baris pembuka Saldo Pindahan.",
      },
      {
        id: "teller-mutasi-sbb",
        group: "Cara Penggunaan",
        title: "Mutasi Kas & Penempatan SBB",
        summary: "Mencatat penyetoran kelebihan kas loket ke bank/penempatan lain atau menarik tambahan uang tunai.",
        steps: [
          "Buka menu Mutasi Kas & SBB dan cek saldo Kas Fisik Sekolah (101) serta akun penempatan pada ringkasan neraca di bagian atas.",
          "Pilih jenis transaksi: Penempatan Dana (dari Kas 101 ke Bank/Penempatan lain), Penarikan/Pencairan (kembali ke Kas 101), atau Pemindahbukuan antar akun Aktiva.",
          "Tentukan akun SBB Sumber dan SBB Tujuan, lalu masukkan nominal mutasi sesuai bukti setor atau bukti tarik.",
          "Isi Nomor Bukti / Referensi Mutasi (wajib) dan keterangan singkat, kemudian klik Catat Mutasi SBB.",
        ],
        note: "Simpan nomor bukti transaksi bank dengan rapi agar mudah dicocokkan saat pemeriksaan harian oleh Guru Pembina.",
      },
      {
        id: "teller-reversal",
        group: "Cara Penggunaan",
        title: "Mengajukan Koreksi (Jurnal Balik)",
        summary: "Prosedur ketika terjadi salah ketik nominal atau salah memilih rekening.",
        steps: [
          "Jika transaksi sudah terlanjur tersimpan namun nominal atau rekeningnya keliru, buka menu Ajukan Jurnal Balik.",
          "Pilih kode transaksi yang ingin dikoreksi dari daftar transaksi.",
          "Tulis alasan koreksi secara jelas dan jujur (misalnya: salah ketik Rp 500.000 seharusnya Rp 50.000).",
          "Jika kesalahan baru diketahui pada transaksi hari-hari sebelumnya yang sudah tutup buku, centang opsi Kondisi Khusus Pasca-Closing lalu isi alasannya dengan lengkap.",
          "Klik Kirim Pengajuan dan informasikan kepada Guru Pembina agar segera diperiksa dan disetujui.",
        ],
        note: "Setelah disetujui Guru Pembina, saldo nasabah dan saldo kas akan otomatis kembali seperti semula, lalu Anda dapat menginput transaksi yang benar.",
      },
      {
        id: "teller-closing",
        group: "Cara Penggunaan",
        title: "Tutup Buku Harian (Closing) & Backup",
        summary: "Langkah akhir jam praktik untuk mencocokkan uang fisik dan mengamankan data.",
        steps: [
          "Pastikan seluruh transaksi hari ini sudah selesai dan tidak ada pengajuan Jurnal Balik yang masih menunggu persetujuan Guru Pembina.",
          "Hitung seluruh uang tunai fisik yang ada di laci loket dengan teliti.",
          "Buka menu Closing Harian, masukkan jumlah uang fisik pada kolom Hitung Kas Fisik (Cash Count), dan periksa apakah ada selisih dengan kas sistem.",
          "Tambahkan catatan bila diperlukan, unduh Berita Acara Closing PDF untuk ditandatangani Guru Pembina, lalu klik Proses Closing.",
          "Untuk berjaga-jaga sebelum pulang, Anda juga dapat membuka menu Backup Data dan mengunduh salinan cadangan hari ini.",
        ],
        note: "Saat Proses Closing selesai, tanggal operasional otomatis maju ke hari berikutnya dan sistem langsung menyimpan cadangan data harian.",
      },
      {
        id: "teller-aturan",
        group: "Ketentuan Operasional",
        title: "Hal Penting Selama Bertugas di Loket",
        summary: "Ringkasan kebiasaan kerja harian bagi petugas loket Bank Mini.",
        steps: [
          "Transaksi yang sudah disimpan tidak bisa diubah atau dihapus langsung; bila salah input, selalu gunakan menu Ajukan Jurnal Balik.",
          "Pendaftaran nasabah baru dan pembukaan rekening hanya dilakukan oleh Guru Pembina, bukan di loket teller.",
          "Anda dapat membuat dan mengunduh cadangan data (Backup) kapan saja, sedangkan pemulihan data (Restore) hanya dapat dilakukan oleh Guru Pembina atau Administrator.",
          "Selalu ganti password sementara pada menu Keamanan Akun bila baru menerima reset password, dan klik Keluar Sesi setelah selesai bertugas.",
        ],
      },
    ],

    GURU_PEMBINA: [
      {
        id: "guru-sbb-produk",
        group: "Cara Penggunaan",
        title: "Mengelola Master SBB & Produk Tabungan",
        summary: "Menambah atau memperbaiki nama akun SBB serta mengatur aturan penarikan produk.",
        steps: [
          "Buka menu Master SBB (Neraca) untuk melihat posisi keseimbangan Aktiva dan Pasiva secara langsung.",
          "Untuk menambah akun baru, klik Tambah Akun SBB lalu pilih kategori (Aktiva otomatis diberi kode 1xx, Pasiva otomatis 2xx), isi nama akun, dan simpan.",
          "Jika ada salah ketik pada nama atau keterangan akun SBB, klik tombol Edit di baris akun tersebut untuk memperbaikinya.",
          "Buka menu Produk Tabungan untuk menambah jenis tabungan baru atau mengatur apakah tabungan kegiatan (Study Tour, Prakerin, Qurban) sedang dikunci atau sudah dibuka penarikannya.",
        ],
        note: "Akun SBB yang sudah dibuat tidak memiliki opsi hapus agar catatan neraca dan transaksi lama tetap konsisten.",
      },
      {
        id: "guru-nasabah",
        group: "Cara Penggunaan",
        title: "Mendaftarkan Nasabah & Membuka Rekening",
        summary: "Mencatat data siswa/guru sebagai nasabah dan menerbitkan nomor rekening tabungan.",
        steps: [
          "Buka menu Nasabah & Rekening, lalu klik Daftar Nasabah Baru untuk mengisi identitas nasabah (NIS/NIP, nama lengkap, kelas/unit, dan nomor kontak).",
          "Setelah nasabah terdaftar, klik Buka Rekening pada baris nasabah yang bersangkutan, pilih produk tabungan dan tahun ajaran, lalu simpan. Nomor rekening akan terbentuk otomatis.",
          "Gunakan kotak pencarian dan filter kelas di bagian atas tabel bila jumlah nasabah sudah banyak agar lebih cepat ditemukan.",
        ],
        note: "Satu nasabah dapat memiliki lebih dari satu rekening dengan produk tabungan yang berbeda (misalnya Tabungan Umum sekaligus Tabungan Study Tour).",
      },
      {
        id: "guru-status-rektup",
        group: "Cara Penggunaan",
        title: "Blokir Rekening, Izin Tarik Khusus & Rektup",
        summary: "Menangani kebutuhan khusus rekening nasabah dan penutupan rekening siswa lulus.",
        steps: [
          "Cari rekening yang dimaksud pada menu Nasabah & Rekening, lalu klik tombol Kelola.",
          "Untuk memblokir sementara atau mengaktifkan kembali rekening, ubah status rekening sesuai kebutuhan.",
          "Jika nasabah perlu menarik dana dari tabungan yang sedang dikunci karena alasan mendesak (misalnya pindah sekolah), aktifkan Izin Penarikan Khusus (berlaku 1 kali transaksi) dan tuliskan alasannya.",
          "Untuk menutup rekening (Rektup), rekening bersaldo Rp 0 bisa langsung ditutup. Jika masih ada sisa saldo, ubah status ke Siap Ditutup agar Siswa Teller memproses penarikan lunas atau memindahkannya ke Tampungan SBB 209.",
        ],
      },
      {
        id: "guru-reversal",
        group: "Cara Penggunaan",
        title: "Memeriksa & Menyetujui Jurnal Balik",
        summary: "Meninjau permohonan koreksi transaksi yang dikirim oleh Siswa Teller.",
        steps: [
          "Buka menu Persetujuan Jurnal Balik untuk melihat daftar pengajuan koreksi yang berstatus Menunggu.",
          "Periksa kode transaksi asal, nominal, nama teller, alasan kesalahan, serta cocokkan dengan slip fisik di loket.",
          "Klik Setujui Jurnal Balik jika koreksi memang valid, atau klik Tolak disertai catatan bila pengajuan tidak sesuai.",
        ],
        note: "Jurnal balik yang disetujui otomatis membalikkan saldo rekening dan kas tanpa menghapus catatan transaksi aslinya. Untuk koreksi transaksi hari lama (pasca-closing), pencatatan pembaliknya masuk ke hari operasional aktif hari ini.",
      },
      {
        id: "guru-laporan-operasional",
        group: "Cara Penggunaan",
        title: "Hari Operasional, Laporan & Rekening Koran",
        summary: "Memantau hasil closing harian siswa serta mencetak laporan arsip sekolah.",
        steps: [
          "Buka menu Hari Operasional untuk memeriksa status tutup buku setiap tanggal, membandingkan kas sistem dengan hitung fisik siswa, mengunduh Berita Acara PDF, atau membuka hari operasional baru bila diperlukan.",
          "Buka menu Laporan Lengkap untuk melihat rekap Transaksi, Rekening Koran nasabah, Neraca SBB, Kinerja Praktik Siswa Teller, dan Riwayat Jurnal Balik.",
          "Gunakan tombol Ekspor PDF untuk mencetak arsip fisik yang sudah dilengkapi kolom tanda tangan Guru Pembina dan Petugas Teller, atau unduh Excel bila perlu pengolahan lanjutan.",
        ],
      },
      {
        id: "guru-backup",
        group: "Cara Penggunaan",
        title: "Backup & Pemulihan Data (Restore)",
        summary: "Menyimpan cadangan data pembukuan dan mengembalikannya saat kondisi darurat.",
        steps: [
          "Buka menu Backup & Restore untuk melihat daftar cadangan data otomatis harian maupun cadangan manual.",
          "Klik Buat Snapshot Backup untuk menyimpan kondisi data saat ini, atau klik Unduh agar file cadangan tersimpan di komputer sekolah.",
          "Jika suatu saat perlu mengembalikan data ke titik cadangan tertentu, pilih baris cadangan lalu klik Restore. Sistem akan otomatis menyimpan cadangan pengaman terlebih dahulu sebelum proses pemulihan berjalan.",
        ],
      },
      {
        id: "guru-aturan",
        group: "Ketentuan Operasional",
        title: "Pembagian Peran Guru Pembina & Siswa Teller",
        summary: "Batasan peran antara pembina dan petugas loket selama kegiatan praktik.",
        steps: [
          "Guru Pembina berperan mengelola data master (SBB, produk, nasabah), menyetujui koreksi, dan mengawasi laporan—sehingga tidak menginput setoran atau penarikan langsung.",
          "Pembuatan akun baru, pengaturan masa aktif siswa praktik, dan reset password ditangani melalui Administrator.",
          "Biasakan mencocokkan Berita Acara Cash Count dan menandatangani arsip laporan harian setiap selesai sesi praktik.",
        ],
      },
    ],

    ADMIN: [
      {
        id: "admin-users",
        group: "Cara Penggunaan",
        title: "Mengelola Akun & Masa Aktif Pengguna",
        summary: "Menambah akun Guru/Siswa, mengatur jadwal aktif praktik, dan menonaktifkan akun lama.",
        steps: [
          "Buka menu Manajemen Pengguna, klik Tambah Pengguna, lalu pilih peran (Guru Pembina atau Siswa Teller) dan lengkapi identitasnya. Kode pengguna akan dibuat otomatis.",
          "Atur tanggal Masa Aktif (Aktif Mulai hingga Berakhir Pada) sesuai periode semester atau jadwal piket siswa agar akses otomatis berhenti saat masa praktik selesai.",
          "Klik Edit pada pengguna jika perlu memperbarui biodata atau memperpanjang masa aktif.",
          "Untuk pengguna yang sudah tidak bertugas atau sudah lulus, gunakan tombol Non-Aktifkan. Akun tidak dihapus agar catatan transaksi dan riwayat kerjanya tetap jelas.",
        ],
      },
      {
        id: "admin-reset",
        group: "Cara Penggunaan",
        title: "Memproses Permintaan Lupa Password",
        summary: "Menindaklanjuti laporan lupa password dari Guru Pembina atau Siswa Teller.",
        steps: [
          "Setiap kali Guru atau Siswa mengajukan lupa password dari halaman Login, pemberitahuan akan muncul otomatis di Dashboard Sistem maupun di bagian atas menu Manajemen Pengguna.",
          "Pastikan pengaju benar-benar pengguna yang bersangkutan.",
          "Klik tombol Reset Password / Buat Password Sementara pada permintaan tersebut, lalu berikan password sementara secara langsung kepada pengguna.",
          "Saat pengguna masuk kembali, sistem otomatis mengarahkan mereka untuk segera mengganti password baru.",
        ],
        note: "Untuk pemulihan darurat akun Administrator sendiri, gunakan opsi Pemulihan Admin di halaman Login memakai Master Recovery Key yang Anda simpan.",
      },
      {
        id: "admin-akses",
        group: "Cara Penggunaan",
        title: "Mengatur Hak Akses Menu",
        summary: "Menyesuaikan menu yang boleh dibuka per peran atau khusus per pengguna.",
        steps: [
          "Buka menu Hak Akses & Menu.",
          "Pada tab Matriks Peran, aktifkan atau nonaktifkan menu untuk Guru Pembina maupun Siswa Teller sesuai kebutuhan praktik (akses inti Administrator tetap terkunci aktif).",
          "Pada tab Kontrol Per Pengguna, pilih satu nama pengguna bila ingin memberi pengaturan khusus (misalnya siswa baru hanya dibuka akses Cek Saldo dan Setoran Tunai terlebih dahulu).",
        ],
      },
      {
        id: "admin-log-backup",
        group: "Cara Penggunaan",
        title: "Audit Log & Backup / Restore Data",
        summary: "Memeriksa riwayat aktivitas akun serta mengamankan cadangan data berkala.",
        steps: [
          "Buka menu Audit Log Sistem untuk memantau riwayat login, perubahan akun, reset password, maupun aktivitas backup. Gunakan filter dan navigasi halaman bila data sudah banyak.",
          "Buka menu Backup & Restore untuk membuat cadangan data, mengunduh file arsip ke penyimpanan lokal, atau melakukan Restore bila diperlukan.",
        ],
        note: "Sebagai pengelola sistem, portal Administrator sengaja dipisahkan dari data saldo nasabah, kas sekolah, dan laporan keuangan demi menjaga pemisahan wewenang.",
      },
    ],
  };

  return roleGuides[role];
}

export default function PanduanPage() {
  const { user } = useSession();
  const topics = useMemo(() => (user ? getTopicsForRole(user.role) : []), [user]);
  const [activeId, setActiveId] = useState<string>("");

  const activeTopic =
    topics.find((t) => t.id === activeId) ?? topics[0] ?? null;

  const groups: GuideTopic["group"][] = [
    "Cara Penggunaan",
    "Ketentuan Operasional",
  ];

  return (
    <AppShell>
      <PageHeader
        title="Panduan Pengguna"
        subtitle={
          user
            ? `Petunjuk langkah penggunaan portal ${roleLabel(user.role)}`
            : "Petunjuk penggunaan aplikasi BMS"
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Daftar Topik di Kiri */}
        <aside className="lg:col-span-4 bg-white border border-mist rounded-xl p-4 space-y-5">
          {groups.map((grp) => {
            const list = topics.filter((t) => t.group === grp);
            if (list.length === 0) return null;
            return (
              <div key={grp}>
                <div className="px-2.5 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                  {grp === "Cara Penggunaan" ? (
                    <BookOpen className="w-3.5 h-3.5 text-tosca" />
                  ) : (
                    <ClipboardList className="w-3.5 h-3.5 text-tosca" />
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

        {/* Konten Langkah Penggunaan di Kanan */}
        <section className="lg:col-span-8 bg-white border border-mist rounded-xl p-6 sm:p-7 min-h-[420px]">
          {activeTopic && (
            <div key={activeTopic.id} className="animate-page-in space-y-5">
              <div className="pb-4 border-b border-mist">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-butter-pastel border border-butter-border text-butter-text text-[11px] font-semibold">
                  <Info className="w-3 h-3" />
                  {activeTopic.group}
                </span>
                <h2 className="text-xl font-bold text-slate-900 mt-2.5">
                  {activeTopic.title}
                </h2>
                <p className="text-sm text-slate-500 mt-1">{activeTopic.summary}</p>
              </div>

              <ol className="space-y-3">
                {activeTopic.steps.map((step, idx) => (
                  <li
                    key={idx}
                    className="p-4 rounded-xl bg-cloud/70 border border-mist flex items-start gap-3"
                  >
                    <span className="w-6 h-6 rounded-full bg-tosca text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                      {idx + 1}
                    </span>
                    <p className="text-sm text-slate-700 leading-relaxed">{step}</p>
                  </li>
                ))}
              </ol>

              {activeTopic.note && (
                <div className="p-4 rounded-xl bg-tosca-pastel/60 border border-teal-200/70 flex items-start gap-3">
                  <Lightbulb className="w-4 h-4 text-emeraldDeep shrink-0 mt-0.5" />
                  <p className="text-xs sm:text-sm text-emeraldDeep leading-relaxed">
                    <span className="font-semibold">Catatan: </span>
                    {activeTopic.note}
                  </p>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
