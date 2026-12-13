import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth";
import { BankingError } from "@/lib/accounting";
import { executeDailyClosing, getClosingSummary } from "@/lib/closing";
import { getClientIp } from "@/lib/audit";

export async function GET() {
  const auth = await requireApiAuth({
    roles: ["SISWA_TELLER"],
    permission: "teller.closing",
  });
  if (!auth.user) return auth.response;

  try {
    const summary = await getClosingSummary();
    return NextResponse.json(summary);
  } catch (err) {
    if (err instanceof BankingError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
    }
    return NextResponse.json({ error: "Gagal memuat ringkasan closing." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const auth = await requireApiAuth({
    roles: ["SISWA_TELLER"],
    permission: "teller.closing",
  });
  if (!auth.user) return auth.response;

  try {
    const body = await request.json();
    const res = await executeDailyClosing({
      physicalCashCount: Number(body.physicalCashCount),
      closingNotes: String(body.closingNotes ?? ""),
      userId: auth.user.id,
      ipAddress: getClientIp(request),
    });

    return NextResponse.json({
      ok: true,
      message: `Closing harian selesai. Tanggal operasional maju ke ${res.nextDay.businessDate.toISOString().slice(0, 10)}. Auto-backup tersimpan: ${res.backupCode}.`,
      ...res,
    });
  } catch (err) {
    if (err instanceof BankingError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
    }
    console.error("Closing error:", err);
    return NextResponse.json({ error: "Gagal mengeksekusi closing harian." }, { status: 500 });
  }
}
