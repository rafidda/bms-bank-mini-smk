import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { BankingError, createReversalRequest } from "@/lib/accounting";
import { getClientIp, recordAuditLog } from "@/lib/audit";

export async function GET() {
  const auth = await requireApiAuth({
    roles: ["SISWA_TELLER"],
    permission: "teller.reversals",
  });
  if (!auth.user) return auth.response;

  const [eligibleTransactions, myRequests] = await Promise.all([
    prisma.transaction.findMany({
      where: {
        status: "POSTED",
        txType: { not: "REVERSAL" },
      },
      orderBy: { createdAt: "desc" },
      take: 50,
      include: {
        businessDay: { select: { status: true, businessDate: true } },
        savingAccount: {
          include: {
            customer: { select: { fullName: true } },
            product: { select: { name: true } },
          },
        },
        teller: { select: { userCode: true, fullName: true } },
      },
    }),
    prisma.reversalRequest.findMany({
      where: { requestedById: auth.user.id },
      orderBy: { requestedAt: "desc" },
      include: {
        originalTx: {
          include: {
            savingAccount: {
              include: { customer: { select: { fullName: true } } },
            },
          },
        },
        reviewedBy: { select: { userCode: true, fullName: true } },
        reversalTx: { select: { txCode: true, businessDate: true } },
      },
    }),
  ]);

  return NextResponse.json({ eligibleTransactions, myRequests });
}

export async function POST(request: Request) {
  const auth = await requireApiAuth({
    roles: ["SISWA_TELLER"],
    permission: "teller.reversals",
  });
  if (!auth.user) return auth.response;

  try {
    const body = await request.json();
    const created = await createReversalRequest({
      originalTxId: Number(body.originalTxId),
      reason: String(body.reason ?? ""),
      allowPostClosing: Boolean(body.allowPostClosing),
      requestedById: auth.user.id,
    });

    await recordAuditLog({
      userId: auth.user.id,
      action: "REVERSAL_REQUESTED",
      targetType: "REVERSAL_REQUEST",
      targetId: created.requestCode,
      ipAddress: getClientIp(request),
      metadata: {
        originalTxCode: created.originalTx.txCode,
        isPostClosing: created.isPostClosing,
      },
    });

    return NextResponse.json({ request: created }, { status: 201 });
  } catch (err) {
    if (err instanceof BankingError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
    }
    console.error("Create reversal error:", err);
    return NextResponse.json({ error: "Gagal mengajukan jurnal balik." }, { status: 500 });
  }
}
