import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import {
  BankingError,
  getAllSbbBalances,
  getSbbBalanceByCode,
  postBankCashTransfer,
} from "@/lib/accounting";

export async function GET(request: Request) {
  const auth = await requireApiAuth({
    roles: ["SISWA_TELLER"],
    permission: "teller.bank_transfer",
  });
  if (!auth.user) return auth.response;

  const { searchParams } = new URL(request.url);
  const page = Math.max(1, Number(searchParams.get("page") || "1") || 1);
  const limit = Math.min(50, Math.max(5, Number(searchParams.get("limit") || "10") || 10));
  const skip = (page - 1) * limit;

  const whereClause = {
    txType: { in: ["BANK_PLACEMENT" as const, "BANK_WITHDRAWAL" as const] },
  };

  const [sbb101, sbb102, sbbBalances, total, history] = await Promise.all([
    getSbbBalanceByCode("101"),
    getSbbBalanceByCode("102"),
    getAllSbbBalances(),
    prisma.transaction.count({ where: whereClause }),
    prisma.transaction.findMany({
      where: whereClause,
      orderBy: { createdAt: "desc" },
      skip,
      take: limit,
      include: {
        teller: { select: { userCode: true, fullName: true } },
        journalEntry: {
          include: {
            lines: {
              include: { sbbAccount: { select: { code: true, name: true } } },
            },
          },
        },
      },
    }),
  ]);

  return NextResponse.json({
    cashSchool: sbb101.balance,
    cashBank: sbb102.balance,
    sbbBalances,
    history,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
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
    const direction = body.direction as "BANK_PLACEMENT" | "BANK_WITHDRAWAL" | undefined;
    const sourceSbbCode = typeof body.sourceSbbCode === "string" ? body.sourceSbbCode.trim() : undefined;
    const targetSbbCode = typeof body.targetSbbCode === "string" ? body.targetSbbCode.trim() : undefined;

    if (!sourceSbbCode && !targetSbbCode && direction !== "BANK_PLACEMENT" && direction !== "BANK_WITHDRAWAL") {
      return NextResponse.json({ error: "Jenis mutasi atau akun SBB tidak valid." }, { status: 400 });
    }

    const result = await postBankCashTransfer({
      direction,
      sourceSbbCode,
      targetSbbCode,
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
    return NextResponse.json({ error: "Gagal memproses mutasi kas & SBB." }, { status: 500 });
  }
}
