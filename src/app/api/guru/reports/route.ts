import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { getAllSbbBalances } from "@/lib/accounting";

export async function GET(request: Request) {
  const auth = await requireApiAuth({
    roles: ["GURU_PEMBINA"],
    permission: "guru.reports",
  });
  if (!auth.user) return auth.response;

  const { searchParams } = new URL(request.url);
  const startDate = searchParams.get("startDate");
  const endDate = searchParams.get("endDate");
  const txType = searchParams.get("txType") || undefined;
  const tellerId = searchParams.get("tellerId") ? Number(searchParams.get("tellerId")) : undefined;
  const accountId = searchParams.get("accountId") ? Number(searchParams.get("accountId")) : undefined;

  const dateFilter: Record<string, Date> = {};
  if (startDate) dateFilter.gte = new Date(`${startDate}T00:00:00Z`);
  if (endDate) dateFilter.lte = new Date(`${endDate}T23:59:59Z`);

  const whereTx: Record<string, unknown> = {};
  if (Object.keys(dateFilter).length > 0) whereTx.businessDate = dateFilter;
  if (txType) whereTx.txType = txType;
  if (tellerId) whereTx.tellerId = tellerId;
  if (accountId) whereTx.savingAccountId = accountId;

  const [transactions, sbbTrialBalance, tellers, accounts, reversals] = await Promise.all([
    prisma.transaction.findMany({
      where: whereTx,
      orderBy: [{ businessDate: "desc" }, { id: "desc" }],
      take: 300,
      include: {
        savingAccount: {
          include: {
            customer: { select: { fullName: true, identityNumber: true, classOrUnit: true } },
            product: { select: { name: true, code: true } },
          },
        },
        teller: { select: { id: true, userCode: true, fullName: true } },
        journalEntry: {
          include: { lines: { include: { sbbAccount: { select: { code: true, name: true } } } } },
        },
      },
    }),
    getAllSbbBalances(),
    prisma.user.findMany({
      where: { role: "SISWA_TELLER" },
      select: { id: true, userCode: true, fullName: true, isActive: true },
    }),
    prisma.savingAccount.findMany({
      orderBy: { accountNumber: "asc" },
      include: {
        customer: { select: { fullName: true, classOrUnit: true } },
        product: { select: { name: true } },
      },
    }),
    prisma.reversalRequest.findMany({
      orderBy: { requestedAt: "desc" },
      include: {
        requestedBy: { select: { userCode: true, fullName: true } },
        reviewedBy: { select: { userCode: true, fullName: true } },
        originalTx: { select: { txCode: true, amount: true, txType: true, businessDate: true } },
        reversalTx: { select: { txCode: true, businessDate: true } },
      },
    }),
  ]);

  // Agregasi kinerja per Siswa Teller
  const tellerStatsMap = new Map<
    number,
    {
      tellerId: number;
      userCode: string;
      fullName: string;
      txCount: number;
      depositTotal: number;
      withdrawalTotal: number;
      reversalCount: number;
    }
  >();

  for (const t of tellers) {
    tellerStatsMap.set(t.id, {
      tellerId: t.id,
      userCode: t.userCode,
      fullName: t.fullName,
      txCount: 0,
      depositTotal: 0,
      withdrawalTotal: 0,
      reversalCount: 0,
    });
  }

  for (const tx of transactions) {
    const stat = tellerStatsMap.get(tx.tellerId);
    if (!stat) continue;
    stat.txCount++;
    if (tx.txType === "DEPOSIT") stat.depositTotal += Number(tx.amount);
    if (tx.txType === "WITHDRAWAL") stat.withdrawalTotal += Number(tx.amount);
    if (tx.txType === "REVERSAL") stat.reversalCount++;
  }

  const grandDebit = sbbTrialBalance.reduce((s, r) => s + r.totalDebit, 0);
  const grandCredit = sbbTrialBalance.reduce((s, r) => s + r.totalCredit, 0);

  return NextResponse.json({
    transactions,
    sbbTrialBalance,
    trialBalanceSummary: {
      totalDebit: grandDebit,
      totalCredit: grandCredit,
      isBalanced: Math.abs(grandDebit - grandCredit) < 0.01,
    },
    tellerPerformance: Array.from(tellerStatsMap.values()),
    tellers,
    accounts,
    reversals,
  });
}
