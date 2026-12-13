import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";

/**
 * Rekening Koran Nasabah (dengan perhitungan Saldo Pindahan / Brought Forward).
 * Dapat diakses oleh Guru Pembina maupun Siswa Teller (ditolak untuk Admin — Chinese Wall).
 */
export async function GET(request: Request) {
  const auth = await requireApiAuth({
    roles: ["GURU_PEMBINA", "SISWA_TELLER"],
  });
  if (!auth.user) return auth.response;

  const { searchParams } = new URL(request.url);
  const accountIdParam = searchParams.get("accountId");

  // Bila tanpa accountId, kembalikan daftar rekening untuk dipilih
  if (!accountIdParam) {
    const accounts = await prisma.savingAccount.findMany({
      orderBy: { accountNumber: "asc" },
      include: {
        customer: { select: { fullName: true, identityNumber: true, classOrUnit: true } },
        product: { select: { name: true, code: true } },
      },
    });
    return NextResponse.json({ accounts });
  }

  const accountId = Number(accountIdParam);
  const startStr = searchParams.get("startDate") || "2026-07-01";
  const endStr = searchParams.get("endDate") || "2026-12-31";
  const startDate = new Date(`${startStr}T00:00:00Z`);
  const endDate = new Date(`${endStr}T23:59:59Z`);

  const account = await prisma.savingAccount.findUnique({
    where: { id: accountId },
    include: {
      customer: {
        select: { fullName: true, identityNumber: true, classOrUnit: true, cifNumber: true },
      },
      product: { select: { name: true, code: true } },
    },
  });

  if (!account) {
    return NextResponse.json({ error: "Rekening tidak ditemukan." }, { status: 404 });
  }

  // Ambil seluruh transaksi rekening ini secara kronologis
  const allTxs = await prisma.transaction.findMany({
    where: { savingAccountId: account.id },
    orderBy: [{ businessDate: "asc" }, { id: "asc" }],
    include: {
      teller: { select: { fullName: true, userCode: true } },
    },
  });

  // Hitung Saldo Pindahan (mutasi sebelum startDate) dan mutasi dalam periode
  let broughtForwardBalance = 0;
  let running = 0;
  let totalCredit = 0;
  let totalDebit = 0;

  const periodRows: {
    id: number;
    date: string;
    txCode: string;
    txType: string;
    description: string;
    debit: number;
    credit: number;
    runningBalance: number;
    status: string;
    tellerName: string;
  }[] = [];

  for (const tx of allTxs) {
    const amt = Number(tx.amount);
    const balAfter = tx.balanceAfter !== null ? Number(tx.balanceAfter) : null;
    const balBefore = tx.balanceBefore !== null ? Number(tx.balanceBefore) : null;

    // Tentukan apakah mutasi menambah (Kredit nasabah) atau mengurangi (Debit nasabah)
    let credit = 0;
    let debit = 0;
    if (balBefore !== null && balAfter !== null) {
      if (balAfter >= balBefore) credit = balAfter - balBefore;
      else debit = balBefore - balAfter;
    } else if (tx.txType === "DEPOSIT") {
      credit = amt;
    } else {
      debit = amt;
    }

    if (tx.businessDate < startDate) {
      broughtForwardBalance += credit - debit;
      running = broughtForwardBalance;
    } else if (tx.businessDate <= endDate) {
      running += credit - debit;
      totalCredit += credit;
      totalDebit += debit;
      periodRows.push({
        id: tx.id,
        date: tx.businessDate.toISOString(),
        txCode: tx.txCode,
        txType: tx.txType,
        description: tx.description,
        debit,
        credit,
        runningBalance: running,
        status: tx.status,
        tellerName: tx.teller.fullName,
      });
    }
  }

  return NextResponse.json({
    account: {
      id: account.id,
      accountNumber: account.accountNumber,
      customerName: account.customer.fullName,
      identityNumber: account.customer.identityNumber,
      classOrUnit: account.customer.classOrUnit,
      productName: account.product.name,
      status: account.status,
      currentBalance: Number(account.balance),
    },
    startDate: startStr,
    endDate: endStr,
    broughtForwardBalance,
    totalCredit,
    totalDebit,
    closingBalance: running,
    rows: periodRows,
  });
}
