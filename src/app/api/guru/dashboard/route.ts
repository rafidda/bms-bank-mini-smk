import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { getAllSbbBalances } from "@/lib/accounting";

export async function GET() {
  const auth = await requireApiAuth({
    roles: ["GURU_PEMBINA"],
    permission: "guru.dashboard",
  });
  if (!auth.user) return auth.response;

  const [
    sbbBalances,
    openDay,
    pendingReversals,
    activeAccountsCount,
    totalCustomers,
    recentTransactions,
    allTxsForTrend,
    productsWithSum,
  ] = await Promise.all([
    getAllSbbBalances(),
    prisma.businessDay.findFirst({
      where: { status: "OPEN" },
      orderBy: { businessDate: "desc" },
    }),
    prisma.reversalRequest.count({ where: { status: "PENDING" } }),
    prisma.savingAccount.count({ where: { status: "ACTIVE" } }),
    prisma.customer.count({ where: { isActive: true } }),
    prisma.transaction.findMany({
      take: 8,
      orderBy: { createdAt: "desc" },
      include: {
        savingAccount: {
          include: {
            customer: { select: { fullName: true } },
            product: { select: { name: true } },
          },
        },
        teller: { select: { userCode: true, fullName: true } },
      },
    }),
    prisma.transaction.findMany({
      orderBy: { businessDate: "asc" },
      select: { businessDate: true, txType: true, amount: true },
    }),
    prisma.savingProduct.findMany({
      include: {
        savingAccounts: { select: { balance: true } },
      },
      orderBy: { productSeqCode: "asc" },
    }),
  ]);

  const sbbMap = new Map(sbbBalances.map((s) => [s.code, s.balance]));
  const assetAccounts = sbbBalances.filter((s) => s.category === "ASSET");
  const cashSchool = sbbMap.get("101") ?? 0;
  const nonCashAssets = assetAccounts.filter((s) => s.code !== "101");
  const totalPlacements = nonCashAssets.reduce((sum, s) => sum + s.balance, 0);
  const totalAssets = assetAccounts.reduce((sum, s) => sum + s.balance, 0);
  const suspenseRektup = sbbMap.get("209") ?? 0;
  const totalDpk = sbbBalances
    .filter((s) => s.category === "LIABILITY")
    .reduce((sum, s) => sum + s.balance, 0);

  // Tren Bulanan (6 Bulan) & Harian (14 Hari Terakhir)
  const monthlyMap = new Map<string, { period: string; setoran: number; penarikan: number }>();
  const dailyMap = new Map<string, { period: string; setoran: number; penarikan: number }>();

  for (const tx of allTxsForTrend) {
    const iso = tx.businessDate.toISOString();
    const monthKey = iso.slice(0, 7); // YYYY-MM
    const dayKey = iso.slice(0, 10);

    if (!monthlyMap.has(monthKey)) {
      monthlyMap.set(monthKey, { period: monthKey, setoran: 0, penarikan: 0 });
    }
    if (!dailyMap.has(dayKey)) {
      dailyMap.set(dayKey, { period: dayKey.slice(5), setoran: 0, penarikan: 0 });
    }

    const m = monthlyMap.get(monthKey)!;
    const d = dailyMap.get(dayKey)!;
    if (tx.txType === "DEPOSIT") {
      m.setoran += Number(tx.amount);
      d.setoran += Number(tx.amount);
    } else if (tx.txType === "WITHDRAWAL") {
      m.penarikan += Number(tx.amount);
      d.penarikan += Number(tx.amount);
    }
  }

  const productBreakdown = productsWithSum.map((p) => ({
    name: p.name,
    code: p.code,
    accounts: p.savingAccounts.length,
    totalBalance: p.savingAccounts.reduce((s, a) => s + Number(a.balance), 0),
  }));

  return NextResponse.json({
    summary: {
      totalDpk,
      cashSchool,
      cashBank: totalPlacements,
      totalPlacements,
      placementCount: nonCashAssets.length,
      suspenseRektup,
      totalAssets,
      totalTransactions: allTxsForTrend.length,
      pendingReversals,
      activeAccountsCount,
      totalCustomers,
    },
    assetBreakdown: assetAccounts.map((a) => ({
      code: a.code,
      name: a.name,
      balance: a.balance,
    })),
    openDay,
    sbbBalances,
    monthlyTrend: Array.from(monthlyMap.values()),
    dailyTrend: Array.from(dailyMap.values()).slice(-14),
    productBreakdown,
    recentTransactions,
  });
}
