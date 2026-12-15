import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { getAllSbbBalances, getSbbBalanceByCode } from "@/lib/accounting";

export async function GET() {
  const auth = await requireApiAuth({
    roles: ["SISWA_TELLER"],
    permission: "teller.dashboard",
  });
  if (!auth.user) return auth.response;

  const [openDay, sbb101, sbbBalances, pendingReversalsMine, pendingCloseAccounts] =
    await Promise.all([
      prisma.businessDay.findFirst({
        where: { status: "OPEN" },
        orderBy: { businessDate: "desc" },
      }),
      getSbbBalanceByCode("101"),
      getAllSbbBalances(),
      prisma.reversalRequest.count({
        where: { requestedById: auth.user.id, status: "PENDING" },
      }),
      prisma.savingAccount.findMany({
        where: { status: "PENDING_CLOSE" },
        include: {
          customer: { select: { fullName: true, classOrUnit: true } },
          product: { select: { name: true } },
        },
      }),
    ]);

  const myTodayTxs = openDay
    ? await prisma.transaction.findMany({
        where: { businessDayId: openDay.id, tellerId: auth.user.id },
        orderBy: { createdAt: "desc" },
        include: {
          savingAccount: {
            include: {
              customer: { select: { fullName: true } },
              product: { select: { name: true } },
            },
          },
        },
      })
    : [];

  let myDepositTotal = 0;
  let myWithdrawalTotal = 0;
  for (const t of myTodayTxs) {
    if (t.txType === "DEPOSIT") myDepositTotal += Number(t.amount);
    if (t.txType === "WITHDRAWAL") myWithdrawalTotal += Number(t.amount);
  }

  const nonCashAssets = sbbBalances.filter(
    (s) => s.category === "ASSET" && s.code !== "101"
  );
  const totalPlacements = nonCashAssets.reduce((sum, s) => sum + s.balance, 0);

  return NextResponse.json({
    openDay,
    cashSchool: sbb101.balance,
    cashBank: totalPlacements,
    totalPlacements,
    placementCount: nonCashAssets.length,
    sbbBalances,
    myStats: {
      txCount: myTodayTxs.length,
      depositTotal: myDepositTotal,
      withdrawalTotal: myWithdrawalTotal,
      pendingReversals: pendingReversalsMine,
    },
    pendingCloseAccounts,
    recentTransactions: myTodayTxs.slice(0, 8),
  });
}
