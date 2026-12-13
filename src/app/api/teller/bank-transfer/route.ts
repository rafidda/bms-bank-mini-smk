import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import {
  BankingError,
  getAllSbbBalances,
  getSbbBalanceByCode,
  postBankCashTransfer,
} from "@/lib/accounting";

export async function GET() {
  const auth = await requireApiAuth({
    roles: ["SISWA_TELLER"],
    permission: "teller.bank_transfer",
  });
  if (!auth.user) return auth.response;

  const [sbb101, sbb102, sbbBalances, history] = await Promise.all([
    getSbbBalanceByCode("101"),
    getSbbBalanceByCode("102"),
    getAllSbbBalances(),
    prisma.transaction.findMany({
      where: {
        txType: { in: ["BANK_PLACEMENT", "BANK_WITHDRAWAL"] },
      },
      orderBy: { createdAt: "desc" },
      take: 30,
      include: {
        teller: { select: { userCode: true, fullName: true } },
        journalEntry: {
          include: { lines: { include: { sbbAccount: { select: { code: true, name: true } } } } },
        },
      },
    }),
  ]);

  return NextResponse.json({
    cashSchool: sbb101.balance,
    cashBank: sbb102.balance,
    sbbBalances,
    history,
  });
}

export async function POST(request: Request) {
  const auth = await requireApiAuth({
    roles: ["SISWA_TELLER"],
    permission: "teller.bank_transfer",
  });
  if (!auth.user) return auth.response;

  try {
    const body = await request.json();
    const direction = body.direction as "BANK_PLACEMENT" | "BANK_WITHDRAWAL";
    if (direction !== "BANK_PLACEMENT" && direction !== "BANK_WITHDRAWAL") {
      return NextResponse.json({ error: "Jenis mutasi bank tidak valid." }, { status: 400 });
    }

    const result = await postBankCashTransfer({
      direction,
      amount: Number(body.amount),
      referenceNo: String(body.referenceNo ?? ""),
      description: String(body.description ?? ""),
      tellerId: auth.user.id,
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    if (err instanceof BankingError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
    }
    console.error("Bank transfer error:", err);
    return NextResponse.json({ error: "Gagal memproses mutasi kas bank umum." }, { status: 500 });
  }
}
