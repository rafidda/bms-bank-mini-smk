import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";

export async function GET(request: Request) {
  const auth = await requireApiAuth({
    roles: ["SISWA_TELLER"],
    permission: "teller.lookup",
  });
  if (!auth.user) return auth.response;

  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q")?.trim();
  const includeClosed = searchParams.get("includeClosed") === "1";

  const accounts = await prisma.savingAccount.findMany({
    where: {
      ...(includeClosed ? {} : { status: { not: "CLOSED" } }),
      ...(q
        ? {
            OR: [
              { accountNumber: { contains: q } },
              { customer: { fullName: { contains: q } } },
              { customer: { identityNumber: { contains: q } } },
              { customer: { cifNumber: { contains: q } } },
            ],
          }
        : {}),
    },
    orderBy: { accountNumber: "asc" },
    take: 300,
    include: {
      customer: {
        select: {
          cifNumber: true,
          identityNumber: true,
          fullName: true,
          customerType: true,
          classOrUnit: true,
          phone: true,
        },
      },
      product: {
        include: {
          sbbAccount: { select: { code: true, name: true } },
        },
      },
    },
  });

  const enriched = accounts.map((acc) => {
    const balance = Number(acc.balance);
    const minBalance =
      acc.specialWithdrawalAllowed || acc.status === "PENDING_CLOSE"
        ? 0
        : Number(acc.product.minBalance);
    const canWithdraw =
      (acc.status === "ACTIVE" || acc.status === "PENDING_CLOSE") &&
      (acc.product.allowWithdrawal ||
        acc.specialWithdrawalAllowed ||
        acc.status === "PENDING_CLOSE");
    const maxWithdrawable = canWithdraw ? Math.max(0, balance - minBalance) : 0;

    return {
      ...acc,
      balance,
      minBalanceEffective: minBalance,
      canWithdraw,
      maxWithdrawable,
    };
  });

  return NextResponse.json({ accounts: enriched });
}
