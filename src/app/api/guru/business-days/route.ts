import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { getSbbBalanceByCode } from "@/lib/accounting";

export async function GET() {
  const auth = await requireApiAuth({
    roles: ["GURU_PEMBINA"],
    permission: "guru.business_days",
  });
  if (!auth.user) return auth.response;

  const days = await prisma.businessDay.findMany({
    orderBy: { businessDate: "desc" },
    include: {
      openedBy: { select: { userCode: true, fullName: true } },
      closedBy: { select: { userCode: true, fullName: true } },
      _count: { select: { transactions: true } },
    },
  });

  return NextResponse.json({ days });
}

export async function POST(request: Request) {
  const auth = await requireApiAuth({
    roles: ["GURU_PEMBINA"],
    permission: "guru.business_days",
  });
  if (!auth.user) return auth.response;

  try {
    const existingOpen = await prisma.businessDay.findFirst({ where: { status: "OPEN" } });
    if (existingOpen) {
      return NextResponse.json(
        { error: "Masih terdapat hari operasional berstatus OPEN." },
        { status: 409 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const sbb101 = await getSbbBalanceByCode("101");
    const lastDay = await prisma.businessDay.findFirst({ orderBy: { businessDate: "desc" } });
    let nextDate = body.businessDate ? new Date(`${body.businessDate}T00:00:00Z`) : new Date();
    if (!body.businessDate && lastDay) {
      nextDate = new Date(lastDay.businessDate);
      nextDate.setUTCDate(nextDate.getUTCDate() + 1);
    }

    const created = await prisma.businessDay.create({
      data: {
        businessDate: nextDate,
        status: "OPEN",
        openingCashBalance: sbb101.balance,
        openedById: auth.user.id,
      },
    });

    return NextResponse.json({ day: created }, { status: 201 });
  } catch (err) {
    console.error("Open business day error:", err);
    return NextResponse.json({ error: "Gagal membuka hari operasional." }, { status: 500 });
  }
}
