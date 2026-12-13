import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth";
import {
  BankingError,
  postRektupTransferToSuspense,
  postWithdrawal,
} from "@/lib/accounting";

export async function POST(request: Request) {
  const auth = await requireApiAuth({
    roles: ["SISWA_TELLER"],
    permission: "teller.withdrawal",
  });
  if (!auth.user) return auth.response;

  try {
    const body = await request.json();

    if (body.mode === "REKTUP_TO_SUSPENSE") {
      const result = await postRektupTransferToSuspense({
        savingAccountId: Number(body.savingAccountId),
        description: String(body.description ?? ""),
        tellerId: auth.user.id,
      });
      return NextResponse.json(result, { status: 201 });
    }

    const result = await postWithdrawal({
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
    console.error("Withdrawal error:", err);
    return NextResponse.json({ error: "Gagal memproses penarikan tunai." }, { status: 500 });
  }
}
