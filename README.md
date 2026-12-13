# BMS — Bank Mini SMK Islamiyah

Aplikasi *core banking mini* berbasis web untuk praktik siswa SMK Jurusan Akuntansi dan Keuangan Lembaga (AKL).

## Stack Teknologi
- **Framework:** Next.js 15 (App Router) + TypeScript
- **UI:** Tailwind CSS + Lucide Icons + Recharts
- **Database:** MySQL / MariaDB (15 Tabel 3NF via Prisma ORM)
- **Keamanan:** Bcrypt, JWT HttpOnly Cookie, Masa Aktif Akun, Dynamic RBAC & Segregation of Duties, Immutable Ledger, Backup/Restore SHA-256

## Menjalankan Lokal
```bash
npm install
npx prisma generate
npx prisma db push
npm run db:seed
npm run dev
```
