import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";

export async function GET(request: Request) {
  const auth = await requireApiAuth({
    roles: ["SISWA_TELLER"],
    permission: "teller.reports",
  });
  if (!auth.user) return auth.response;

  const { searchParams } = new URL(request.url);
  const accountId = searchParams.get("accountId") ? Number(searchParams.get("accountId")) : null;

  // Laporan terbatas Teller: hanya mutasi milik teller sendiri + rekening koran 1 rekening bila dicari
  const [myTransactions, statementTxs] = await Promise.all([
    prisma.transaction.findMany({
      where: { tellerId: auth.user.id },
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        savingAccount: {
          include: {
            customer: { select: { fullName: true } },
            product: { select: { name: true } },
          },
        },
        journalEntry: {
          include: { lines: { include: { sbbAccount: { select: { code: true, name: true } } } } },
        },
      },
    }),
    accountId
      ? prisma.transaction.findMany({
          where: { savingAccountId: accountId },
          orderBy: { createdAt: "desc" },
          take: 50,
          include: {
            teller: { select: { userCode: true, fullName: true } },
          },
        })
      : Promise.resolve([]),
  ]);

  return NextResponse.json({ myTransactions, statementTxs });
}
