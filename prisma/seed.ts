import { PrismaClient, UserRole } from "@prisma/client";
import bcrypt from "bcryptjs";
import crypto from "crypto";

const prisma = new PrismaClient();

// PRNG deterministik agar seed selalu konsisten dan 100% balance
let seedState = 20261213;
function rand() {
  seedState = (seedState * 1664525 + 1013904223) % 4294967296;
  return seedState / 4294967296;
}
function randInt(min: number, max: number) {
  return Math.floor(rand() * (max - min + 1)) + min;
}
function pick<T>(arr: T[]): T {
  return arr[Math.floor(rand() * arr.length)];
}

const PERMISSIONS_DATA = [
  { code: "common.user_guide", name: "Panduan Pengguna", module: "Edukasi", menuGroup: "Umum", description: "Akses panduan operasional sesuai peran" },
  { code: "common.backup_create", name: "Backup Snapshot Harian", module: "Keamanan", menuGroup: "Recovery", description: "Membuat snapshot backup harian dan mengunduh arsip JSON" },
  { code: "recovery.restore", name: "Restore Data Sistem", module: "Keamanan", menuGroup: "Recovery", description: "Memulihkan database dari snapshot atau file JSON (Khusus Guru & Admin)" },

  { code: "admin.dashboard", name: "Dashboard Sistem", module: "Administrasi", menuGroup: "Admin", description: "Ringkasan akun, masa aktif, dan status backup" },
  { code: "admin.users", name: "Manajemen Pengguna", module: "Administrasi", menuGroup: "Admin", description: "Kelola akun, masa aktif, non-aktifkan user, dan reset sandi" },
  { code: "admin.permissions", name: "Hak Akses & Kontrol Menu", module: "Administrasi", menuGroup: "Admin", description: "Pengaturan izin menu per peran dan per pengguna" },
  { code: "admin.audit_logs", name: "Audit Log Sistem", module: "Administrasi", menuGroup: "Admin", description: "Pemantauan aktivitas keamanan dan perubahan akun" },

  { code: "guru.dashboard", name: "Dashboard Keuangan", module: "Pengawasan", menuGroup: "Guru", description: "Ringkasan posisi kas, DPK, penempatan bank, dan tren" },
  { code: "guru.sbb", name: "Master SBB (Neraca)", module: "Master Keuangan", menuGroup: "Guru", description: "Kelola akun Sub Buku Bank format Neraca" },
  { code: "guru.products", name: "Produk Tabungan", module: "Master Keuangan", menuGroup: "Guru", description: "Kelola produk tabungan dan aturan penarikan" },
  { code: "guru.customers", name: "Nasabah & Rekening", module: "Master Nasabah", menuGroup: "Guru", description: "Registrasi nasabah, pembukaan rekening, izin khusus, dan Rektup" },
  { code: "guru.reversals", name: "Persetujuan Jurnal Balik", module: "Pengawasan", menuGroup: "Guru", description: "Otorisasi permintaan jurnal balik dari Siswa Teller" },
  { code: "guru.business_days", name: "Hari Operasional & Closing", module: "Operasional", menuGroup: "Guru", description: "Monitoring closing harian dan pengelolaan tanggal operasional" },
  { code: "guru.reports", name: "Laporan Lengkap & Ekspor", module: "Pelaporan", menuGroup: "Guru", description: "Laporan transaksi, kas, neraca SBB, kinerja teller, dan ekspor PDF/Excel" },

  { code: "teller.dashboard", name: "Dashboard Teller", module: "Operasional", menuGroup: "Teller", description: "Ringkasan aktivitas loket harian dan neraca kas teller" },
  { code: "teller.lookup", name: "Cek Saldo Nasabah", module: "Layanan Loket", menuGroup: "Teller", description: "Pencarian rekening dan informasi saldo read-only" },
  { code: "teller.deposit", name: "Setoran Tunai", module: "Transaksi", menuGroup: "Teller", description: "Eksekusi setoran tunai nasabah dan cetak slip PDF" },
  { code: "teller.withdrawal", name: "Penarikan Tunai", module: "Transaksi", menuGroup: "Teller", description: "Eksekusi penarikan tunai, penarikan khusus, dan rektup saldo" },
  { code: "teller.bank_transfer", name: "Kas Bank Umum", module: "Manajemen Kas", menuGroup: "Teller", description: "Penempatan dan penarikan kas sekolah ke/dari Bank Umum" },
  { code: "teller.reversals", name: "Ajukan Jurnal Balik", module: "Koreksi", menuGroup: "Teller", description: "Pengajuan permintaan jurnal balik ke Guru Pembina" },
  { code: "teller.reports", name: "Laporan Teller", module: "Pelaporan", menuGroup: "Teller", description: "Mutasi harian pribadi teller dan rekening koran loket" },
  { code: "teller.closing", name: "Closing Harian", module: "Tutup Buku", menuGroup: "Teller", description: "Hitung fisik kas dan tutup buku hari operasional" },
];

const DEFAULT_ROLE_PERMS: Record<UserRole, string[]> = {
  ADMIN: [
    "common.user_guide",
    "common.backup_create",
    "recovery.restore",
    "admin.dashboard",
    "admin.users",
    "admin.permissions",
    "admin.audit_logs",
  ],
  GURU_PEMBINA: [
    "common.user_guide",
    "common.backup_create",
    "recovery.restore",
    "guru.dashboard",
    "guru.sbb",
    "guru.products",
    "guru.customers",
    "guru.reversals",
    "guru.business_days",
    "guru.reports",
  ],
  SISWA_TELLER: [
    "common.user_guide",
    "common.backup_create",
    "teller.dashboard",
    "teller.lookup",
    "teller.deposit",
    "teller.withdrawal",
    "teller.bank_transfer",
    "teller.reversals",
    "teller.reports",
    "teller.closing",
  ],
};

const STUDENT_NAMES = [
  "Ahmad Fauzan", "Siti Nurhaliza", "Muhammad Rifqi", "Putri Ramadhani", "Nabila Azzahra",
  "Fajar Ramadhan", "Aisyah Humaira", "Reza Mahendra", "Zahra Kamila", "Ilham Saputra",
  "Khairunnisa Dewi", "Farhan Hidayat", "Salma Salsabila", "Aditya Pratama", "Bunga Citra",
  "Daffa Kurniawan", "Nadia Rahmawati", "Rian Firmansyah", "Lutfia Hasanah", "Fikri Hakim",
  "Amira Kusuma", "Galih Setiawan", "Syifa Maulida", "Bayu Nugroho", "Intan Permatasari",
  "Rafiq Al-Ghifari", "Tiara Melati", "Yoga Pradana", "Aulia Rahma", "Kevin Oktavian",
  "Hafizh Abdullah", "Mutiara Safitri", "Rangga Wijaya", "Cindy Oktaviani", "Alif Ramadhan",
  "Salsabila Putri", "Deni Kurnia", "Nurul Hikmah",
];

const CLASSES = ["X AKL 1", "X AKL 2", "XI AKL 1", "XI AKL 2", "XII AKL 1", "XII AKL 2", "XII MP 1"];

const STAFF_SEEDS = [
  { nis: "22230098", name: "Dimas Alfarizi (Alumni)", type: "SISWA" as const, unit: "Lulusan 2026" },
  { nis: "22230099", name: "Rina Oktavia (Alumni)", type: "SISWA" as const, unit: "Lulusan 2026" },
  { nis: "198207152008011002", name: "Hendra Wijaya, S.E.", type: "GURU" as const, unit: "Guru Produktif AKL" },
  { nis: "198709222012012005", name: "Drs. Abdul Halim", type: "GURU" as const, unit: "Wakil Kepala Sekolah" },
  { nis: "199105142016022003", name: "Fitriani, S.Pd.", type: "GURU" as const, unit: "Guru Ekonomi Bisnis" },
  { nis: "199003112015022001", name: "Laila Kartika, S.Pd.", type: "STAF" as const, unit: "Tata Usaha" },
  { nis: "199311022018011007", name: "Bambang Sutrisno", type: "STAF" as const, unit: "Sarana & Prasarana" },
];

async function main() {
  console.log("Memulai seeding skala penuh (6 bulan, 550+ transaksi) BMS SMK Islamiyah...");

  // Bersihkan urutan FK
  await prisma.reversalRequest.deleteMany();
  await prisma.journalLine.deleteMany();
  await prisma.journalEntry.deleteMany();
  await prisma.transaction.deleteMany();
  await prisma.businessDay.deleteMany();
  await prisma.savingAccount.deleteMany();
  await prisma.customer.deleteMany();
  await prisma.savingProduct.deleteMany();
  await prisma.sbbAccount.deleteMany();
  await prisma.systemBackup.deleteMany();
  await prisma.auditLog.deleteMany();
  await prisma.userPermissionOverride.deleteMany();
  await prisma.rolePermission.deleteMany();
  await prisma.permission.deleteMany();
  await prisma.user.deleteMany();

  // 1. Users
  const [adminHash, guruHash, tellerHash] = await Promise.all([
    bcrypt.hash("Admin123!", 10),
    bcrypt.hash("Guru123!", 10),
    bcrypt.hash("Teller123!", 10),
  ]);

  const admin = await prisma.user.create({
    data: {
      userCode: "ADM-001",
      username: "admin",
      passwordHash: adminHash,
      fullName: "Arif Rafida Rahman",
      role: "ADMIN",
      nisNip: "ADM-2026001",
      isActive: true,
      validFrom: new Date("2026-01-01T00:00:00Z"),
      validUntil: new Date("2028-12-31T23:59:59Z"),
    },
  });

  const guru = await prisma.user.create({
    data: {
      userCode: "GRU-001",
      username: "guru.pembina",
      passwordHash: guruHash,
      fullName: "Ratna Sari, S.Pd., M.Ak.",
      role: "GURU_PEMBINA",
      nisNip: "198504122010012004",
      isActive: true,
      validFrom: new Date("2026-01-01T00:00:00Z"),
      validUntil: new Date("2028-12-31T23:59:59Z"),
      createdById: admin.id,
      updatedById: admin.id,
    },
  });

  const teller1 = await prisma.user.create({
    data: {
      userCode: "TLR-001",
      username: "teller.siswa1",
      passwordHash: tellerHash,
      fullName: "Dina Lestari",
      role: "SISWA_TELLER",
      nisNip: "24251001",
      isActive: true,
      validFrom: new Date("2026-06-01T00:00:00Z"),
      validUntil: new Date("2027-06-30T23:59:59Z"),
      createdById: admin.id,
      updatedById: admin.id,
    },
  });

  const teller2 = await prisma.user.create({
    data: {
      userCode: "TLR-002",
      username: "teller.siswa2",
      passwordHash: tellerHash,
      fullName: "Bagas Pratama",
      role: "SISWA_TELLER",
      nisNip: "24251002",
      isActive: true,
      validFrom: new Date("2026-06-01T00:00:00Z"),
      validUntil: new Date("2027-06-30T23:59:59Z"),
      createdById: admin.id,
      updatedById: admin.id,
    },
  });

  const tellerExpired = await prisma.user.create({
    data: {
      userCode: "TLR-003",
      username: "teller.expired",
      passwordHash: tellerHash,
      fullName: "Rizki Maulana (Masa Aktif Habis)",
      role: "SISWA_TELLER",
      nisNip: "23241088",
      isActive: true,
      validFrom: new Date("2025-07-01T00:00:00Z"),
      validUntil: new Date("2026-11-30T23:59:59Z"),
      createdById: admin.id,
      updatedById: admin.id,
    },
  });

  // 2. Permissions & RolePermissions
  const permMap = new Map<string, number>();
  for (const p of PERMISSIONS_DATA) {
    const created = await prisma.permission.create({ data: p });
    permMap.set(created.code, created.id);
  }

  const rolePermRows = [];
  for (const role of ["ADMIN", "GURU_PEMBINA", "SISWA_TELLER"] as UserRole[]) {
    const allowedSet = new Set(DEFAULT_ROLE_PERMS[role]);
    for (const [code, permId] of permMap.entries()) {
      rolePermRows.push({
        role,
        permissionId: permId,
        isAllowed: allowedSet.has(code),
        updatedById: admin.id,
      });
    }
  }
  await prisma.rolePermission.createMany({ data: rolePermRows });

  // 3. SBB Accounts (7 Akun standar Neraca Aktiva & Pasiva)
  const sbb101 = await prisma.sbbAccount.create({
    data: {
      code: "101",
      name: "Kas Teller / Kas Bank Mini Sekolah",
      category: "ASSET",
      normalBalance: "DEBIT",
      isSystemLocked: true,
      description: "Uang tunai fisik di loket dan brankas BMS SMK Islamiyah",
      createdById: guru.id,
    },
  });
  const sbb102 = await prisma.sbbAccount.create({
    data: {
      code: "102",
      name: "Penempatan Dana di Bank Umum",
      category: "ASSET",
      normalBalance: "DEBIT",
      isSystemLocked: true,
      description: "Dana kas sekolah yang ditempatkan pada Bank Umum mitra (BSI/BRI)",
      createdById: guru.id,
    },
  });
  const sbb201 = await prisma.sbbAccount.create({
    data: {
      code: "201",
      name: "Tabungan Umum Siswa & Warga Sekolah",
      category: "LIABILITY",
      normalBalance: "CREDIT",
      isSystemLocked: false,
      description: "Simpanan tabungan reguler siswa, guru, dan staf SMK Islamiyah",
      createdById: guru.id,
    },
  });
  const sbb202 = await prisma.sbbAccount.create({
    data: {
      code: "202",
      name: "Tabungan Khusus Study Tour",
      category: "LIABILITY",
      normalBalance: "CREDIT",
      isSystemLocked: false,
      description: "Simpanan terencana khusus kegiatan Study Tour & Kunjungan Industri",
      createdById: guru.id,
    },
  });
  const sbb203 = await prisma.sbbAccount.create({
    data: {
      code: "203",
      name: "Tabungan Persiapan Prakerin / PKL",
      category: "LIABILITY",
      normalBalance: "CREDIT",
      isSystemLocked: false,
      description: "Simpanan persiapan biaya transportasi & akomodasi Praktik Kerja Industri",
      createdById: guru.id,
    },
  });
  const sbb204 = await prisma.sbbAccount.create({
    data: {
      code: "204",
      name: "Tabungan Qurban & Sosial Islamiyah",
      category: "LIABILITY",
      normalBalance: "CREDIT",
      isSystemLocked: false,
      description: "Simpanan partisipasi ibadah Qurban dan dana sosial SMK Islamiyah",
      createdById: guru.id,
    },
  });
  const sbb209 = await prisma.sbbAccount.create({
    data: {
      code: "209",
      name: "Tampungan Dana Nasabah Lulus / Rektup",
      category: "LIABILITY",
      normalBalance: "CREDIT",
      isSystemLocked: true,
      description: "Akun tampungan liabilitas sisa saldo rekening tutup (Rektup) siswa lulus",
      createdById: guru.id,
    },
  });

  // 4. Saving Products (4 Produk)
  const prodUmum = await prisma.savingProduct.create({
    data: {
      code: "TAB-UMUM",
      productSeqCode: "01",
      name: "Tabungan Umum Siswa",
      sbbAccountId: sbb201.id,
      minInitialDeposit: 10000,
      minBalance: 10000,
      allowWithdrawal: true,
      description: "Tabungan harian bebas setor dan tarik dengan saldo mengendap minimal Rp 10.000",
      createdById: guru.id,
    },
  });
  const prodStour = await prisma.savingProduct.create({
    data: {
      code: "TAB-STOUR",
      productSeqCode: "02",
      name: "Tabungan Khusus Study Tour",
      sbbAccountId: sbb202.id,
      minInitialDeposit: 25000,
      minBalance: 25000,
      allowWithdrawal: false,
      description: "Tabungan terencana Study Tour; penarikan terkunci kecuali dibuka Guru Pembina atau kondisi khusus",
      createdById: guru.id,
    },
  });
  const prodPrakerin = await prisma.savingProduct.create({
    data: {
      code: "TAB-PRAKERIN",
      productSeqCode: "03",
      name: "Tabungan Persiapan Prakerin / PKL",
      sbbAccountId: sbb203.id,
      minInitialDeposit: 20000,
      minBalance: 20000,
      allowWithdrawal: false,
      description: "Tabungan khusus siswa kelas XI untuk persiapan Praktik Kerja Industri",
      createdById: guru.id,
    },
  });
  const prodQurban = await prisma.savingProduct.create({
    data: {
      code: "TAB-QURBAN",
      productSeqCode: "04",
      name: "Tabungan Qurban & Sosial Islamiyah",
      sbbAccountId: sbb204.id,
      minInitialDeposit: 15000,
      minBalance: 15000,
      allowWithdrawal: false,
      description: "Tabungan kolektif Qurban Idul Adha warga SMK Islamiyah",
      createdById: guru.id,
    },
  });

  // 5. Customers (45 Nasabah) & Accounts (~72 Rekening)
  const allCustDefs = [
    ...STUDENT_NAMES.map((name, i) => ({
      nis: `2526${String(i + 1).padStart(4, "0")}`,
      name,
      type: "SISWA" as const,
      unit: CLASSES[i % CLASSES.length],
    })),
    ...STAFF_SEEDS,
  ];

  const customers = [];
  for (let i = 0; i < allCustDefs.length; i++) {
    const c = allCustDefs[i];
    const created = await prisma.customer.create({
      data: {
        cifNumber: `CIF-2026-${String(i + 1).padStart(4, "0")}`,
        identityNumber: c.nis,
        fullName: c.name,
        customerType: c.type,
        classOrUnit: c.unit,
        phone: `0812100${String(10000 + i)}`,
        address: "Lingkungan SMK Islamiyah, Tangerang Selatan",
        registeredById: guru.id,
        updatedById: guru.id,
      },
    });
    customers.push(created);
  }

  interface AccTrack {
    id: number;
    accountNumber: string;
    customerName: string;
    productId: number;
    sbbId: number;
    allowWithdrawal: boolean;
    minBalance: number;
    balance: number;
    isAlumni: boolean;
  }

  const accTracks: AccTrack[] = [];
  let seq01 = 1;
  let seq02 = 1;
  let seq03 = 1;
  let seq04 = 1;

  for (let i = 0; i < customers.length; i++) {
    const c = customers[i];
    const isAlumni = c.classOrUnit.includes("Lulusan");

    // Semua nasabah punya Tabungan Umum (0101-2026-XXX)
    const acc1 = await prisma.savingAccount.create({
      data: {
        accountNumber: `0101-2026-${String(seq01++).padStart(3, "0")}`,
        schoolCode: "01",
        academicYear: "2026",
        customerId: c.id,
        productId: prodUmum.id,
        balance: 0,
        status: "ACTIVE",
        openedAt: new Date("2026-06-15T08:00:00Z"),
        openedById: guru.id,
      },
    });
    accTracks.push({
      id: acc1.id,
      accountNumber: acc1.accountNumber,
      customerName: c.fullName,
      productId: prodUmum.id,
      sbbId: sbb201.id,
      allowWithdrawal: true,
      minBalance: 10000,
      balance: 0,
      isAlumni,
    });

    // 14 siswa juga punya Tabungan Study Tour (0102-2026-XXX)
    if (!isAlumni && c.customerType === "SISWA" && i >= 2 && i < 16) {
      const isSpecialExample = seq02 === 2; // 0102-2026-002 (Putri Ramadhani) punya Izin Khusus
      const acc2 = await prisma.savingAccount.create({
        data: {
          accountNumber: `0102-2026-${String(seq02++).padStart(3, "0")}`,
          schoolCode: "01",
          academicYear: "2026",
          customerId: c.id,
          productId: prodStour.id,
          balance: 0,
          status: "ACTIVE",
          specialWithdrawalAllowed: isSpecialExample,
          specialWithdrawalReason: isSpecialExample
            ? "Izin penarikan kondisi khusus: batal ikut study tour karena keperluan keluarga"
            : null,
          specialWithdrawalById: isSpecialExample ? guru.id : null,
          openedAt: new Date("2026-06-16T08:00:00Z"),
          openedById: guru.id,
        },
      });
      accTracks.push({
        id: acc2.id,
        accountNumber: acc2.accountNumber,
        customerName: c.fullName,
        productId: prodStour.id,
        sbbId: sbb202.id,
        allowWithdrawal: false,
        minBalance: 25000,
        balance: 0,
        isAlumni: false,
      });
    }

    // 10 siswa kelas XI punya Tabungan Prakerin (0103-2026-XXX)
    if (!isAlumni && c.classOrUnit.startsWith("XI ")) {
      const acc3 = await prisma.savingAccount.create({
        data: {
          accountNumber: `0103-2026-${String(seq03++).padStart(3, "0")}`,
          schoolCode: "01",
          academicYear: "2026",
          customerId: c.id,
          productId: prodPrakerin.id,
          balance: 0,
          status: "ACTIVE",
          openedAt: new Date("2026-07-06T08:00:00Z"),
          openedById: guru.id,
        },
      });
      accTracks.push({
        id: acc3.id,
        accountNumber: acc3.accountNumber,
        customerName: c.fullName,
        productId: prodPrakerin.id,
        sbbId: sbb203.id,
        allowWithdrawal: false,
        minBalance: 20000,
        balance: 0,
        isAlumni: false,
      });
    }

    // 10 guru/staf/siswa punya Tabungan Qurban (0104-2026-XXX)
    if (c.customerType !== "SISWA" || (i < 5 && !isAlumni)) {
      const acc4 = await prisma.savingAccount.create({
        data: {
          accountNumber: `0104-2026-${String(seq04++).padStart(3, "0")}`,
          schoolCode: "01",
          academicYear: "2026",
          customerId: c.id,
          productId: prodQurban.id,
          balance: 0,
          status: "ACTIVE",
          openedAt: new Date("2026-07-13T08:00:00Z"),
          openedById: guru.id,
        },
      });
      accTracks.push({
        id: acc4.id,
        accountNumber: acc4.accountNumber,
        customerName: c.fullName,
        productId: prodQurban.id,
        sbbId: sbb204.id,
        allowWithdrawal: false,
        minBalance: 15000,
        balance: 0,
        isAlumni: false,
      });
    }
  }

  // 6. Generate 6 bulan hari kerja operasional (2026-06-15 s.d. 2026-12-13)
  const workDates: Date[] = [];
  const cursor = new Date("2026-06-15T00:00:00Z");
  const endDate = new Date("2026-12-13T00:00:00Z");
  while (cursor <= endDate) {
    const dow = cursor.getUTCDay();
    // Senin-Jumat + hari ini Minggu 13 Des 2026 sebagai hari OPEN demo
    if ((dow >= 1 && dow <= 5) || cursor.getTime() === endDate.getTime()) {
      workDates.push(new Date(cursor));
    }
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }

  // In-memory ledger builder -> batch insert ultra-cepat & 100% akurat!
  let nextTxId = 1;
  let nextJournalId = 1;
  let cash101 = 0;
  let cash102 = 0;

  const businessDayRows: {
    id: number;
    businessDate: Date;
    status: "OPEN" | "CLOSED";
    openingCashBalance: number;
    systemClosingCash: number | null;
    physicalCashCount: number | null;
    cashVariance: number | null;
    closingNotes: string | null;
    openedById: number;
    closedById: number | null;
    closedAt: Date | null;
  }[] = [];

  const txRows: {
    id: number;
    txCode: string;
    businessDayId: number;
    businessDate: Date;
    txType: "DEPOSIT" | "WITHDRAWAL" | "BANK_PLACEMENT" | "BANK_WITHDRAWAL" | "REKTUP_TRANSFER" | "REVERSAL";
    savingAccountId: number | null;
    targetSbbId: number | null;
    amount: number;
    balanceBefore: number | null;
    balanceAfter: number | null;
    referenceNo: string | null;
    description: string;
    status: "POSTED" | "REVERSED";
    isPostClosingReversal: boolean;
    reversedFromTxId: number | null;
    tellerId: number;
    createdAt: Date;
  }[] = [];

  const journalRows: {
    id: number;
    journalNo: string;
    transactionId: number;
    businessDate: Date;
    description: string;
    totalDebit: number;
    totalCredit: number;
    createdAt: Date;
  }[] = [];

  const journalLineRows: {
    journalEntryId: number;
    sbbAccountId: number;
    debit: number;
    credit: number;
    memo: string;
  }[] = [];

  const reversalRows: {
    requestCode: string;
    originalTxId: number;
    requestedById: number;
    reason: string;
    isPostClosing: boolean;
    status: "PENDING" | "APPROVED" | "REJECTED";
    reviewedById: number | null;
    reviewNotes: string | null;
    reversalTxId: number | null;
    requestedAt: Date;
    reviewedAt: Date | null;
  }[] = [];

  const activeNonAlumni = accTracks.filter((a) => !a.isAlumni);
  const alumniAccounts = accTracks.filter((a) => a.isAlumni);
  const depositNominals = [20000, 25000, 30000, 50000, 75000, 100000, 150000, 200000, 250000, 300000, 500000];
  const withdrawNominals = [20000, 30000, 50000, 75000, 100000, 150000];

  const depositNotes = [
    "Setoran rutin mingguan",
    "Setoran tabungan siswa",
    "Cicilan tabungan terencana",
    "Setoran tunai loket pagi",
    "Setoran tambahan uang saku",
  ];
  const withdrawNotes = [
    "Penarikan keperluan buku & alat tulis",
    "Penarikan biaya praktikum AKL",
    "Penarikan tunai keperluan seragam",
    "Penarikan rutin nasabah",
  ];

  function addEntry(params: {
    dayId: number;
    dayDate: Date;
    daySeq: number;
    txType: "DEPOSIT" | "WITHDRAWAL" | "BANK_PLACEMENT" | "BANK_WITHDRAWAL" | "REKTUP_TRANSFER" | "REVERSAL";
    acc?: AccTrack;
    targetSbbId?: number;
    debitSbbId: number;
    creditSbbId: number;
    amount: number;
    description: string;
    referenceNo?: string;
    tellerId: number;
    status?: "POSTED" | "REVERSED";
    reversedFromTxId?: number;
    isPostClosingReversal?: boolean;
    minuteOffset: number;
  }) {
    const tag = params.dayDate.toISOString().slice(0, 10).replace(/-/g, "");
    const suffix = String(params.daySeq).padStart(4, "0");
    const txId = nextTxId++;
    const jId = nextJournalId++;
    const createdAt = new Date(params.dayDate.getTime() + (8 * 60 + params.minuteOffset) * 60 * 1000);

    let balBefore: number | null = null;
    let balAfter: number | null = null;

    if (params.acc) {
      balBefore = params.acc.balance;
      if (params.txType === "DEPOSIT") balAfter = balBefore + params.amount;
      else if (params.txType === "WITHDRAWAL" || params.txType === "REKTUP_TRANSFER") {
        balAfter = balBefore - params.amount;
      } else if (params.txType === "REVERSAL") {
        // reversal of DEPOSIT reduces balance
        balAfter = balBefore - params.amount;
      }
      params.acc.balance = balAfter!;
    }

    if (params.debitSbbId === sbb101.id) cash101 += params.amount;
    if (params.creditSbbId === sbb101.id) cash101 -= params.amount;
    if (params.debitSbbId === sbb102.id) cash102 += params.amount;
    if (params.creditSbbId === sbb102.id) cash102 -= params.amount;

    txRows.push({
      id: txId,
      txCode: `TRX-${tag}-${suffix}`,
      businessDayId: params.dayId,
      businessDate: params.dayDate,
      txType: params.txType,
      savingAccountId: params.acc?.id ?? null,
      targetSbbId: params.targetSbbId ?? null,
      amount: params.amount,
      balanceBefore: balBefore,
      balanceAfter: balAfter,
      referenceNo: params.referenceNo ?? null,
      description: params.description.slice(0, 250),
      status: params.status ?? "POSTED",
      isPostClosingReversal: params.isPostClosingReversal ?? false,
      reversedFromTxId: params.reversedFromTxId ?? null,
      tellerId: params.tellerId,
      createdAt,
    });

    journalRows.push({
      id: jId,
      journalNo: `JRN-${tag}-${suffix}`,
      transactionId: txId,
      businessDate: params.dayDate,
      description: params.description.slice(0, 250),
      totalDebit: params.amount,
      totalCredit: params.amount,
      createdAt,
    });

    journalLineRows.push(
      {
        journalEntryId: jId,
        sbbAccountId: params.debitSbbId,
        debit: params.amount,
        credit: 0,
        memo: params.description.slice(0, 250),
      },
      {
        journalEntryId: jId,
        sbbAccountId: params.creditSbbId,
        debit: 0,
        credit: params.amount,
        memo: params.description.slice(0, 250),
      }
    );

    return txId;
  }

  let revCounter = 1;
  let bankRefCounter = 1;

  for (let dIdx = 0; dIdx < workDates.length; dIdx++) {
    const dayDate = workDates[dIdx];
    const dayId = dIdx + 1;
    const isLastDay = dIdx === workDates.length - 1;
    const openingCash = cash101;
    let daySeq = 1;

    // Hari pertama: isi setoran awal bagi alumni & beberapa rekening utama
    if (dIdx === 0) {
      for (const alum of alumniAccounts) {
        addEntry({
          dayId,
          dayDate,
          daySeq: daySeq++,
          txType: "DEPOSIT",
          acc: alum,
          debitSbbId: sbb101.id,
          creditSbbId: alum.sbbId,
          amount: 45000,
          description: `Saldo awal alumni ${alum.customerName}`,
          tellerId: teller1.id,
          minuteOffset: daySeq * 5,
        });
      }
      // Pastikan 0102-2026-001 & 0102-2026-002 punya saldo awal bagus
      for (const acc of activeNonAlumni.slice(0, 15)) {
        addEntry({
          dayId,
          dayDate,
          daySeq: daySeq++,
          txType: "DEPOSIT",
          acc,
          debitSbbId: sbb101.id,
          creditSbbId: acc.sbbId,
          amount: acc.sbbId === sbb202.id ? 350000 : 200000,
          description: `Setoran pembukaan rekening ${acc.customerName}`,
          tellerId: daySeq % 2 === 0 ? teller1.id : teller2.id,
          minuteOffset: daySeq * 5,
        });
      }
    }

    // 4-5 transaksi acak realistis per hari kerja (~550+ total selama 6 bulan!)
    const dailyCount = isLastDay ? 6 : randInt(3, 5);
    for (let k = 0; k < dailyCount; k++) {
      const tellerId = rand() < 0.55 ? teller1.id : teller2.id;
      const doWithdraw = rand() < 0.27;

      if (doWithdraw) {
        const withdrawables = activeNonAlumni.filter(
          (a) => a.allowWithdrawal && a.balance - a.minBalance >= 50000
        );
        if (withdrawables.length > 0 && cash101 >= 150000) {
          const acc = pick(withdrawables);
          const maxAmt = Math.min(acc.balance - acc.minBalance, cash101 - 50000);
          const candidates = withdrawNominals.filter((v) => v <= maxAmt);
          if (candidates.length > 0) {
            const amt = pick(candidates);
            addEntry({
              dayId,
              dayDate,
              daySeq: daySeq++,
              txType: "WITHDRAWAL",
              acc,
              debitSbbId: acc.sbbId,
              creditSbbId: sbb101.id,
              amount: amt,
              description: `${pick(withdrawNotes)} - ${acc.customerName}`,
              tellerId,
              minuteOffset: 30 + k * 25,
            });
            continue;
          }
        }
      }

      // Default: Deposit
      const acc = pick(activeNonAlumni);
      const amt = pick(depositNominals);
      addEntry({
        dayId,
        dayDate,
        daySeq: daySeq++,
        txType: "DEPOSIT",
        acc,
        debitSbbId: sbb101.id,
        creditSbbId: acc.sbbId,
        amount: amt,
        description: `${pick(depositNotes)} - ${acc.customerName}`,
        tellerId,
        minuteOffset: 30 + k * 25,
      });
    }

    // Penempatan kas ke Bank Umum secara berkala bila kas fisik > Rp 6.000.000
    if (!isLastDay && cash101 > 6000000) {
      const placeAmt = 3000000;
      addEntry({
        dayId,
        dayDate,
        daySeq: daySeq++,
        txType: "BANK_PLACEMENT",
        targetSbbId: sbb102.id,
        debitSbbId: sbb102.id,
        creditSbbId: sbb101.id,
        amount: placeAmt,
        referenceNo: `BSI-2026-${String(bankRefCounter++).padStart(4, "0")}`,
        description: "Penempatan kelebihan kas fisik sekolah ke Bank Umum mitra (BSI)",
        tellerId: teller1.id,
        minuteOffset: 360,
      });
    }

    // Rektup 2 alumni pada bulan November -> pindah saldo ke SBB 209 Tampungan
    if (dIdx === workDates.length - 18) {
      for (const alum of alumniAccounts) {
        if (alum.balance > 0) {
          addEntry({
            dayId,
            dayDate,
            daySeq: daySeq++,
            txType: "REKTUP_TRANSFER",
            acc: alum,
            targetSbbId: sbb209.id,
            debitSbbId: alum.sbbId,
            creditSbbId: sbb209.id,
            amount: alum.balance,
            referenceNo: `REKTUP-2026-${alum.id}`,
            description: `Pemindahan saldo Rektup alumni ${alum.customerName} ke SBB 209 Tampungan`,
            tellerId: teller1.id,
            minuteOffset: 380,
          });
        }
      }
    }

    // 3 Contoh Jurnal Balik APPROVED historis (Agustus, Oktober, Desember)
    if (dIdx === 35 || dIdx === 75 || dIdx === workDates.length - 2) {
      const targetAcc = activeNonAlumni[dIdx % 6];
      const wrongAmt = 500000;
      const wrongTxId = addEntry({
        dayId,
        dayDate,
        daySeq: daySeq++,
        txType: "DEPOSIT",
        acc: targetAcc,
        debitSbbId: sbb101.id,
        creditSbbId: targetAcc.sbbId,
        amount: wrongAmt,
        description: `Setoran ${targetAcc.customerName} (keliru ketik nol, seharusnya Rp 50.000)`,
        tellerId: teller2.id,
        status: "REVERSED",
        minuteOffset: 390,
      });
      const revTxId = addEntry({
        dayId,
        dayDate,
        daySeq: daySeq++,
        txType: "REVERSAL",
        acc: targetAcc,
        debitSbbId: targetAcc.sbbId,
        creditSbbId: sbb101.id,
        amount: wrongAmt,
        description: `Jurnal Balik koreksi kelebihan angka nol pada setoran ${targetAcc.customerName}`,
        tellerId: teller2.id,
        reversedFromTxId: wrongTxId,
        minuteOffset: 405,
      });
      const tag = dayDate.toISOString().slice(0, 10).replace(/-/g, "");
      reversalRows.push({
        requestCode: `REV-${tag}-${String(revCounter++).padStart(4, "0")}`,
        originalTxId: wrongTxId,
        requestedById: teller2.id,
        reason: "Salah ketik kelebihan angka nol (input Rp 500.000, uang fisik diterima Rp 50.000)",
        isPostClosing: false,
        status: "APPROVED",
        reviewedById: guru.id,
        reviewNotes: "Disetujui setelah verifikasi slip fisik kas bersama teller",
        reversalTxId: revTxId,
        requestedAt: new Date(dayDate.getTime() + 14.5 * 3600 * 1000),
        reviewedAt: new Date(dayDate.getTime() + 14.75 * 3600 * 1000),
      });
      // Input ulang setoran benar Rp 50.000
      addEntry({
        dayId,
        dayDate,
        daySeq: daySeq++,
        txType: "DEPOSIT",
        acc: targetAcc,
        debitSbbId: sbb101.id,
        creditSbbId: targetAcc.sbbId,
        amount: 50000,
        description: `Setoran koreksi benar ${targetAcc.customerName}`,
        tellerId: teller2.id,
        minuteOffset: 410,
      });
    }

    // Pada hari terakhir (OPEN): buat 2 Permintaan Jurnal Balik PENDING agar dosen bisa langsung test Approve & Reject!
    if (isLastDay) {
      const targetA = activeNonAlumni[2];
      const wrongPending1 = addEntry({
        dayId,
        dayDate,
        daySeq: daySeq++,
        txType: "DEPOSIT",
        acc: targetA,
        debitSbbId: sbb101.id,
        creditSbbId: targetA.sbbId,
        amount: 120000,
        description: `Setoran ${targetA.customerName} (keliru pilih rekening, seharusnya Study Tour)`,
        tellerId: teller1.id,
        minuteOffset: 415,
      });
      reversalRows.push({
        requestCode: "REV-20261213-0001",
        originalTxId: wrongPending1,
        requestedById: teller1.id,
        reason: "Nasabah bermaksud menyetor ke Tabungan Study Tour, namun teller keliru memilih rekening Tabungan Umum.",
        isPostClosing: false,
        status: "PENDING",
        reviewedById: null,
        reviewNotes: null,
        reversalTxId: null,
        requestedAt: new Date("2026-12-13T09:45:00Z"),
        reviewedAt: null,
      });

      const targetB = activeNonAlumni[4];
      const wrongPending2 = addEntry({
        dayId,
        dayDate,
        daySeq: daySeq++,
        txType: "DEPOSIT",
        acc: targetB,
        debitSbbId: sbb101.id,
        creditSbbId: targetB.sbbId,
        amount: 85000,
        description: `Setoran ${targetB.customerName} (selisih nominal Rp 85.000 vs fisik Rp 58.000)`,
        tellerId: teller2.id,
        minuteOffset: 425,
      });
      reversalRows.push({
        requestCode: "REV-20261213-0002",
        originalTxId: wrongPending2,
        requestedById: teller2.id,
        reason: "Angka tertukar saat input: nominal tertulis Rp 85.000 padahal uang fisik yang diterima Rp 58.000.",
        isPostClosing: false,
        status: "PENDING",
        reviewedById: null,
        reviewNotes: null,
        reversalTxId: null,
        requestedAt: new Date("2026-12-13T10:15:00Z"),
        reviewedAt: null,
      });
    }

    businessDayRows.push({
      id: dayId,
      businessDate: dayDate,
      status: isLastDay ? "OPEN" : "CLOSED",
      openingCashBalance: openingCash,
      systemClosingCash: isLastDay ? null : cash101,
      physicalCashCount: isLastDay ? null : cash101,
      cashVariance: isLastDay ? null : 0,
      closingNotes: isLastDay ? null : "Hitung fisik kas sesuai saldo sistem (Balance).",
      openedById: dIdx === 0 ? guru.id : teller1.id,
      closedById: isLastDay ? null : dIdx % 2 === 0 ? teller1.id : teller2.id,
      closedAt: isLastDay ? null : new Date(dayDate.getTime() + 15.5 * 3600 * 1000),
    });
  }

  // Batch insert ke MariaDB
  await prisma.businessDay.createMany({ data: businessDayRows });
  await prisma.transaction.createMany({ data: txRows });
  await prisma.journalEntry.createMany({ data: journalRows });
  await prisma.journalLine.createMany({ data: journalLineRows });
  await prisma.reversalRequest.createMany({ data: reversalRows });

  // Update saldo akhir seluruh rekening & status Rektup alumni
  for (const a of accTracks) {
    await prisma.savingAccount.update({
      where: { id: a.id },
      data: {
        balance: a.balance,
        ...(a.isAlumni
          ? {
              status: "CLOSED",
              closeReason: "Siswa telah lulus; sisa saldo dipindahkan ke SBB 209 Tampungan Dana Lulus",
              closedAt: new Date("2026-11-18T14:30:00Z"),
              closedById: guru.id,
            }
          : {}),
      },
    });
  }

  // 7. Buat Snapshot Backup Harian terakhir (ber-SHA-256 penuh!)
  const snapshotData = {
    version: "1.0",
    system: "BMS-SMK-ISLAMIYAH",
    capturedAt: "2026-12-12T15:30:05Z",
    businessDate: "2026-12-12",
    tables: {
      users: await prisma.user.findMany(),
      permissions: await prisma.permission.findMany(),
      rolePermissions: await prisma.rolePermission.findMany(),
      userPermissionOverrides: [],
      sbbAccounts: await prisma.sbbAccount.findMany(),
      savingProducts: await prisma.savingProduct.findMany(),
      customers: await prisma.customer.findMany(),
      savingAccounts: await prisma.savingAccount.findMany(),
      businessDays: await prisma.businessDay.findMany(),
      transactions: await prisma.transaction.findMany(),
      journalEntries: await prisma.journalEntry.findMany(),
      journalLines: await prisma.journalLine.findMany(),
      reversalRequests: await prisma.reversalRequest.findMany(),
    },
  };
  const payloadStr = JSON.stringify(snapshotData);
  const checksum = crypto.createHash("sha256").update(payloadStr).digest("hex");
  const summary = {
    users: snapshotData.tables.users.length,
    sbbAccounts: snapshotData.tables.sbbAccounts.length,
    savingProducts: snapshotData.tables.savingProducts.length,
    customers: snapshotData.tables.customers.length,
    savingAccounts: snapshotData.tables.savingAccounts.length,
    transactions: snapshotData.tables.transactions.length,
    journalEntries: snapshotData.tables.journalEntries.length,
  };

  await prisma.systemBackup.create({
    data: {
      backupCode: "BKP-20261212-001",
      backupType: "DAILY_AUTO",
      businessDate: new Date("2026-12-12T00:00:00Z"),
      recordSummaryJson: JSON.stringify(summary),
      payloadJson: payloadStr,
      checksumSha256: checksum,
      sizeBytes: Buffer.byteLength(payloadStr, "utf8"),
      notes: "Snapshot otomatis pasca Closing Harian 12 Desember 2026",
      createdById: teller1.id,
      createdAt: new Date("2026-12-12T15:30:05Z"),
    },
  });

  // 8. Audit Logs realistis (histori inisialisasi 6 bulan + aktivitas intensif 6 minggu terakhir)
  const auditRows: {
    userId: number | null;
    action: string;
    targetType: string;
    targetId: string | null;
    ipAddress: string;
    metadataJson: string;
    createdAt: Date;
  }[] = [
    { userId: admin.id, action: "SYSTEM_INITIALIZED", targetType: "SYSTEM", targetId: "BMS-V1", ipAddress: "192.168.10.5", metadataJson: JSON.stringify({ school: "SMK Islamiyah" }), createdAt: new Date("2026-06-15T07:30:00Z") },
    { userId: admin.id, action: "USER_CREATED", targetType: "USER", targetId: "GRU-001", ipAddress: "192.168.10.5", metadataJson: JSON.stringify({ username: "guru.pembina", role: "GURU_PEMBINA" }), createdAt: new Date("2026-06-15T07:45:00Z") },
    { userId: admin.id, action: "USER_CREATED", targetType: "USER", targetId: "TLR-001", ipAddress: "192.168.10.5", metadataJson: JSON.stringify({ username: "teller.siswa1", role: "SISWA_TELLER" }), createdAt: new Date("2026-06-15T07:50:00Z") },
    { userId: admin.id, action: "USER_CREATED", targetType: "USER", targetId: "TLR-002", ipAddress: "192.168.10.5", metadataJson: JSON.stringify({ username: "teller.siswa2", role: "SISWA_TELLER" }), createdAt: new Date("2026-06-15T07:55:00Z") },
    { userId: guru.id, action: "PRODUCT_CREATED", targetType: "PRODUCT", targetId: "TAB-PRAKERIN", ipAddress: "192.168.10.12", metadataJson: JSON.stringify({ productSeqCode: "03" }), createdAt: new Date("2026-07-06T08:10:00Z") },
    { userId: guru.id, action: "PRODUCT_CREATED", targetType: "PRODUCT", targetId: "TAB-QURBAN", ipAddress: "192.168.10.12", metadataJson: JSON.stringify({ productSeqCode: "04" }), createdAt: new Date("2026-07-13T08:10:00Z") },
  ];

  // Simulasi operasional 6 minggu terakhir (2 Nov s.d. 12 Des 2026)
  const sixWeekStart = new Date("2026-11-02T00:00:00Z");
  for (let offset = 0; offset <= 40; offset++) {
    const dt = new Date(sixWeekStart);
    dt.setUTCDate(dt.getUTCDate() + offset);
    if (dt.getUTCDay() === 0) continue; // Minggu libur
    const isoDay = dt.toISOString().slice(0, 10);
    const compact = isoDay.replace(/-/g, "");
    const activeTeller = offset % 2 === 0 ? teller1 : teller2;

    auditRows.push({
      userId: activeTeller.id,
      action: "LOGIN_SUCCESS",
      targetType: "USER",
      targetId: activeTeller.userCode,
      ipAddress: offset % 2 === 0 ? "192.168.10.21" : "192.168.10.22",
      metadataJson: JSON.stringify({ role: "SISWA_TELLER" }),
      createdAt: new Date(`${isoDay}T01:15:00Z`),
    });

    if (offset % 3 === 0) {
      auditRows.push({
        userId: guru.id,
        action: "LOGIN_SUCCESS",
        targetType: "USER",
        targetId: guru.userCode,
        ipAddress: "192.168.10.12",
        metadataJson: JSON.stringify({ role: "GURU_PEMBINA" }),
        createdAt: new Date(`${isoDay}T02:05:00Z`),
      });
    }

    if (offset % 5 === 0) {
      auditRows.push({
        userId: admin.id,
        action: "LOGIN_SUCCESS",
        targetType: "USER",
        targetId: admin.userCode,
        ipAddress: "192.168.10.5",
        metadataJson: JSON.stringify({ role: "ADMIN" }),
        createdAt: new Date(`${isoDay}T03:20:00Z`),
      });
    }

    if (offset === 10 || offset === 25) {
      auditRows.push({
        userId: tellerExpired.id,
        action: "LOGIN_BLOCKED",
        targetType: "USER",
        targetId: tellerExpired.userCode,
        ipAddress: "192.168.10.24",
        metadataJson: JSON.stringify({ code: "ACCOUNT_EXPIRED" }),
        createdAt: new Date(`${isoDay}T04:10:00Z`),
      });
    }

    if (offset === 14 || offset === 31) {
      auditRows.push({
        userId: activeTeller.id,
        action: "LOGIN_FAILED",
        targetType: "USER",
        targetId: activeTeller.userCode,
        ipAddress: "192.168.10.21",
        metadataJson: JSON.stringify({ reason: "INVALID_PASSWORD" }),
        createdAt: new Date(`${isoDay}T01:12:00Z`),
      });
    }

    if (offset === 18) {
      auditRows.push({
        userId: admin.id,
        action: "USER_UPDATED",
        targetType: "USER",
        targetId: "TLR-002",
        ipAddress: "192.168.10.5",
        metadataJson: JSON.stringify({ editedBy: "ADM-001", note: "Perpanjangan masa aktif semester" }),
        createdAt: new Date(`${isoDay}T05:00:00Z`),
      });
    }

    if (offset === 29) {
      auditRows.push({
        userId: admin.id,
        action: "PASSWORD_RESET_BY_ADMIN",
        targetType: "USER",
        targetId: "TLR-001",
        ipAddress: "192.168.10.5",
        metadataJson: JSON.stringify({ editedBy: "ADM-001", mustChangePassword: true }),
        createdAt: new Date(`${isoDay}T04:45:00Z`),
      });
    }

    auditRows.push({
      userId: activeTeller.id,
      action: "DAILY_CLOSING_EXECUTED",
      targetType: "BUSINESS_DAY",
      targetId: isoDay,
      ipAddress: offset % 2 === 0 ? "192.168.10.21" : "192.168.10.22",
      metadataJson: JSON.stringify({ balanced: true }),
      createdAt: new Date(`${isoDay}T08:30:00Z`),
    });

    auditRows.push({
      userId: activeTeller.id,
      action: "BACKUP_CREATED",
      targetType: "BACKUP",
      targetId: `BKP-${compact}-AUTO`,
      ipAddress: offset % 2 === 0 ? "192.168.10.21" : "192.168.10.22",
      metadataJson: JSON.stringify({ type: "DAILY_AUTO" }),
      createdAt: new Date(`${isoDay}T08:30:10Z`),
    });
  }

  await prisma.auditLog.createMany({ data: auditRows });

  console.log(
    `[SELESAI] Seed BMS 6 bulan sukses! Nasabah: ${customers.length}, Rekening: ${accTracks.length}, Hari Operasional: ${businessDayRows.length}, Transaksi: ${txRows.length}, Kas 101: Rp ${cash101.toLocaleString("id-ID")}, Bank 102: Rp ${cash102.toLocaleString("id-ID")}`
  );
}

main()
  .catch((e) => {
    console.error("Gagal seed database:", e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
