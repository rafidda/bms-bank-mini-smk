import { prisma } from "./prisma";
import { BankingError, getOpenBusinessDay, getSbbBalanceByCode } from "./accounting";
import { createBackupSnapshot } from "./backup";
import { recordAuditLog } from "./audit";

export async function getClosingSummary() {
  const openDay = await getOpenBusinessDay();
  const sbb101 = await getSbbBalanceByCode("101");

  const [todayTxs, pendingReversals] = await Promise.all([
    prisma.transaction.findMany({
      where: { businessDayId: openDay.id },
      orderBy: { createdAt: "desc" },
    }),
    prisma.reversalRequest.count({
      where: { status: "PENDING" },
    }),
  ]);

  let totalDeposit = 0;
  let totalWithdrawal = 0;
  let totalBankPlacement = 0;
  let totalBankWithdrawal = 0;
  let totalReversal = 0;

  for (const tx of todayTxs) {
    const amt = Number(tx.amount);
    if (tx.txType === "DEPOSIT") totalDeposit += amt;
    else if (tx.txType === "WITHDRAWAL") totalWithdrawal += amt;
    else if (tx.txType === "BANK_PLACEMENT") totalBankPlacement += amt;
    else if (tx.txType === "BANK_WITHDRAWAL") totalBankWithdrawal += amt;
    else if (tx.txType === "REVERSAL") totalReversal += amt;
  }

  return {
    openDay,
    systemCashBalance: sbb101.balance,
    txCount: todayTxs.length,
    totalDeposit,
    totalWithdrawal,
    totalBankPlacement,
    totalBankWithdrawal,
    totalReversal,
    pendingReversals,
  };
}

export async function executeDailyClosing(params: {
  physicalCashCount: number;
  closingNotes: string;
  userId: number;
  ipAddress?: string;
}) {
  if (!Number.isFinite(params.physicalCashCount) || params.physicalCashCount < 0) {
    throw new BankingError("Nominal hitung fisik kas tidak valid.");
  }

  const result = await prisma.$transaction(async (tx) => {
    const openDay = await getOpenBusinessDay(tx);

    const pendingCount = await tx.reversalRequest.count({
      where: { status: "PENDING" },
    });
    if (pendingCount > 0) {
      throw new BankingError(
        `Tidak dapat menutup hari operasional karena masih terdapat ${pendingCount} permintaan Jurnal Balik berstatus PENDING. Mohon koordinasikan dengan Guru Pembina untuk memprosesnya terlebih dahulu.`,
        409,
        "PENDING_REVERSALS_EXIST"
      );
    }

    const sbb101 = await getSbbBalanceByCode("101", tx);
    const systemCash = sbb101.balance;
    const variance = params.physicalCashCount - systemCash;

    if (variance !== 0 && (!params.closingNotes || params.closingNotes.trim().length < 10)) {
      throw new BankingError(
        `Terdapat selisih kas sebesar Rp ${variance.toLocaleString("id-ID")}. Wajib mengisi catatan keterangan selisih minimal 10 karakter.`
      );
    }

    const closedDay = await tx.businessDay.update({
      where: { id: openDay.id },
      data: {
        status: "CLOSED",
        systemClosingCash: systemCash,
        physicalCashCount: params.physicalCashCount,
        cashVariance: variance,
        closingNotes:
          params.closingNotes.trim() || "Tutup buku harian selesai (Balance).",
        closedById: params.userId,
        closedAt: new Date(),
      },
    });

    // Buka tanggal operasional hari berikutnya
    const nextDate = new Date(openDay.businessDate);
    nextDate.setUTCDate(nextDate.getUTCDate() + 1);

    const nextDay = await tx.businessDay.create({
      data: {
        businessDate: nextDate,
        status: "OPEN",
        openingCashBalance: systemCash,
        openedById: params.userId,
      },
    });

    return { closedDay, nextDay, variance };
  }, { maxWait: 10000, timeout: 25000 });

  // Otomatis capture Backup Harian pasca Closing!
  const backup = await createBackupSnapshot({
    backupType: "DAILY_AUTO",
    userId: params.userId,
    notes: `Auto-snapshot pasca Closing Harian ${result.closedDay.businessDate.toISOString().slice(0, 10)}`,
    ipAddress: params.ipAddress,
  });

  await recordAuditLog({
    userId: params.userId,
    action: "DAILY_CLOSING_EXECUTED",
    targetType: "BUSINESS_DAY",
    targetId: result.closedDay.businessDate.toISOString().slice(0, 10),
    ipAddress: params.ipAddress,
    metadata: {
      nextDate: result.nextDay.businessDate.toISOString().slice(0, 10),
      backupCode: backup.backupCode,
      balanced: result.variance === 0,
    },
  });

  return { ...result, backupCode: backup.backupCode };
}
