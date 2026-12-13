export function formatRupiah(value: number | string | null | undefined): string {
  const num = Number(value ?? 0);
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Number.isNaN(num) ? 0 : num);
}

export function formatDateID(date: Date | string | null | undefined): string {
  if (!date) return "-";
  const d = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(d);
}

export function formatDateTimeID(date: Date | string | null | undefined): string {
  if (!date) return "-";
  const d = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export function toDateOnlyISO(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toISOString().slice(0, 10);
}

export function toCompactDate(date: Date | string): string {
  return toDateOnlyISO(date).replace(/-/g, "");
}

export function roleLabel(role: string): string {
  switch (role) {
    case "ADMIN":
      return "Administrator";
    case "GURU_PEMBINA":
      return "Guru Pembina";
    case "SISWA_TELLER":
      return "Siswa Teller";
    default:
      return role;
  }
}

export function txTypeLabel(type: string): string {
  switch (type) {
    case "DEPOSIT":
      return "Setoran Tunai";
    case "WITHDRAWAL":
      return "Penarikan Tunai";
    case "BANK_PLACEMENT":
      return "Penempatan Bank Umum";
    case "BANK_WITHDRAWAL":
      return "Penarikan Bank Umum";
    case "REKTUP_TRANSFER":
      return "Pemindahan Rektup";
    case "REVERSAL":
      return "Jurnal Balik";
    default:
      return type;
  }
}
