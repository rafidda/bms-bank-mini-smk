import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth";
import { BankingError, postDeposit } from "@/lib/accounting";

export async function POST(request: Request) {
  const auth = await requireApiAuth({
    roles: ["SISWA_TELLER"],
    permission: "teller.deposit",
  });
  if (!auth.user) return auth.response;

  try {
    const body = await request.json();
    const result = await postDeposit({
      savingAccountId: Number(body.savingAccountId),
      amount: Number(body.amount),
      description: String(body.description ?? ""),
      tellerId: auth.user.id,
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    if (err instanceof BankingError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
    }
    console.error("Deposit error:", err);
    return NextResponse.json({ error: "Gagal memproses setoran tunai." }, { status: 500 });
  }
}
