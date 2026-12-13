import crypto from "crypto";
import { BackupType } from "@prisma/client";
import { prisma } from "./prisma";
import { toCompactDate } from "./format";
import { recordAuditLog } from "./audit";

export async function createBackupSnapshot(params: {
  backupType: BackupType;
  userId: number;
  notes?: string;
  ipAddress?: string;
}) {
  const openDay = await prisma.businessDay.findFirst({
    orderBy: { businessDate: "desc" },
  });
  const businessDate = openDay?.businessDate ?? new Date();

  const [
    users,
    permissions,
    rolePermissions,
    userPermissionOverrides,
    sbbAccounts,
    savingProducts,
    customers,
    savingAccounts,
    businessDays,
    transactions,
    journalEntries,
    journalLines,
    reversalRequests,
  ] = await Promise.all([
    prisma.user.findMany({ orderBy: { id: "asc" } }),
    prisma.permission.findMany({ orderBy: { id: "asc" } }),
    prisma.rolePermission.findMany({ orderBy: { id: "asc" } }),
    prisma.userPermissionOverride.findMany({ orderBy: { id: "asc" } }),
    prisma.sbbAccount.findMany({ orderBy: { id: "asc" } }),
    prisma.savingProduct.findMany({ orderBy: { id: "asc" } }),
    prisma.customer.findMany({ orderBy: { id: "asc" } }),
    prisma.savingAccount.findMany({ orderBy: { id: "asc" } }),
    prisma.businessDay.findMany({ orderBy: { id: "asc" } }),
    prisma.transaction.findMany({ orderBy: { id: "asc" } }),
    prisma.journalEntry.findMany({ orderBy: { id: "asc" } }),
    prisma.journalLine.findMany({ orderBy: { id: "asc" } }),
    prisma.reversalRequest.findMany({ orderBy: { id: "asc" } }),
  ]);

  const snapshot = {
    version: "1.0",
    system: "BMS-SMK-ISLAMIYAH",
    capturedAt: new Date().toISOString(),
    businessDate: businessDate.toISOString().slice(0, 10),
    tables: {
      users,
      permissions,
      rolePermissions,
      userPermissionOverrides,
      sbbAccounts,
      savingProducts,
      customers,
      savingAccounts,
      businessDays,
      transactions,
      journalEntries,
      journalLines,
      reversalRequests,
    },
  };

  const payloadJson = JSON.stringify(snapshot);
  const checksumSha256 = crypto
    .createHash("sha256")
    .update(payloadJson)
    .digest("hex");

  const summary = {
    users: users.length,
    sbbAccounts: sbbAccounts.length,
    savingProducts: savingProducts.length,
    customers: customers.length,
    savingAccounts: savingAccounts.length,
    transactions: transactions.length,
    journalEntries: journalEntries.length,
    reversalRequests: reversalRequests.length,
  };

  const dateTag = toCompactDate(new Date());
  const existingCount = await prisma.systemBackup.count({
    where: { backupCode: { startsWith: `BKP-${dateTag}-` } },
  });
  const backupCode = `BKP-${dateTag}-${String(existingCount + 1).padStart(3, "0")}`;

  const created = await prisma.systemBackup.create({
    data: {
      backupCode,
      backupType: params.backupType,
      businessDate,
      recordSummaryJson: JSON.stringify(summary),
      payloadJson,
      checksumSha256,
      sizeBytes: Buffer.byteLength(payloadJson, "utf8"),
      notes:
        params.notes?.trim() ||
        (params.backupType === "DAILY_AUTO"
          ? "Snapshot otomatis harian pasca Closing"
          : params.backupType === "PRE_RESTORE"
          ? "Safety snapshot otomatis sebelum proses Restore"
          : "Snapshot backup manual"),
      createdById: params.userId,
    },
    include: { createdBy: { select: { userCode: true, fullName: true, role: true } } },
  });

  await recordAuditLog({
    userId: params.userId,
    action: "BACKUP_CREATED",
    targetType: "BACKUP",
    targetId: backupCode,
    ipAddress: params.ipAddress,
    metadata: {
      backupType: params.backupType,
      sizeBytes: created.sizeBytes,
      checksum: checksumSha256.slice(0, 16),
    },
  });

  return created;
}

export async function restoreFromBackupPayload(params: {
  payloadJson: string;
  expectedChecksum?: string;
  userId: number;
  sourceLabel: string;
  ipAddress?: string;
}) {
  const actualChecksum = crypto
    .createHash("sha256")
    .update(params.payloadJson)
    .digest("hex");

  if (params.expectedChecksum && params.expectedChecksum !== actualChecksum) {
    throw new Error(
      "Verifikasi integritas SHA-256 gagal! Berkas backup rusak atau telah dimodifikasi."
    );
  }

  let parsed: {
    version?: string;
    tables?: Record<string, Record<string, unknown>[]>;
  };
  try {
    parsed = JSON.parse(params.payloadJson);
  } catch {
    throw new Error("Format berkas JSON backup tidak valid.");
  }

  const t = parsed.tables;
  if (!t || !Array.isArray(t.users) || !Array.isArray(t.sbbAccounts)) {
    throw new Error("Struktur tabel di dalam berkas backup tidak lengkap.");
  }

  // Buat Safety Backup otomatis sebelum restore!
  const preBackup = await createBackupSnapshot({
    backupType: "PRE_RESTORE",
    userId: params.userId,
    notes: `Auto safety snapshot sebelum restore dari ${params.sourceLabel}`,
    ipAddress: params.ipAddress,
  });

  const restoreDate = (v: unknown) => (v ? new Date(String(v)) : null);

  await prisma.$transaction(
    async (tx) => {
      await tx.$executeRawUnsafe("SET FOREIGN_KEY_CHECKS = 0;");
      try {
        await tx.reversalRequest.deleteMany();
        await tx.journalLine.deleteMany();
        await tx.journalEntry.deleteMany();
        await tx.transaction.deleteMany();
        await tx.businessDay.deleteMany();
        await tx.savingAccount.deleteMany();
        await tx.customer.deleteMany();
        await tx.savingProduct.deleteMany();
        await tx.sbbAccount.deleteMany();

        if (Array.isArray(t.sbbAccounts) && t.sbbAccounts.length > 0) {
          await tx.sbbAccount.createMany({
            data: t.sbbAccounts.map((r) => ({
              id: Number(r.id),
              code: String(r.code),
              name: String(r.name),
              category: r.category as never,
              normalBalance: r.normalBalance as never,
              isSystemLocked: Boolean(r.isSystemLocked),
              isActive: Boolean(r.isActive),
              description: r.description ? String(r.description) : null,
              createdById: r.createdById ? Number(r.createdById) : null,
              createdAt: restoreDate(r.createdAt) ?? new Date(),
              updatedAt: restoreDate(r.updatedAt) ?? new Date(),
            })),
          });
        }

        if (Array.isArray(t.savingProducts) && t.savingProducts.length > 0) {
          await tx.savingProduct.createMany({
            data: t.savingProducts.map((r) => ({
              id: Number(r.id),
              code: String(r.code),
              productSeqCode: String(r.productSeqCode),
              name: String(r.name),
              sbbAccountId: Number(r.sbbAccountId),
              minInitialDeposit: Number(r.minInitialDeposit),
              minBalance: Number(r.minBalance),
              allowWithdrawal: Boolean(r.allowWithdrawal),
              description: r.description ? String(r.description) : null,
              isActive: Boolean(r.isActive),
              createdById: r.createdById ? Number(r.createdById) : null,
              createdAt: restoreDate(r.createdAt) ?? new Date(),
              updatedAt: restoreDate(r.updatedAt) ?? new Date(),
            })),
          });
        }

        if (Array.isArray(t.customers) && t.customers.length > 0) {
          await tx.customer.createMany({
            data: t.customers.map((r) => ({
              id: Number(r.id),
              cifNumber: String(r.cifNumber),
              identityNumber: String(r.identityNumber),
              fullName: String(r.fullName),
              customerType: r.customerType as never,
              classOrUnit: String(r.classOrUnit),
              phone: r.phone ? String(r.phone) : null,
              address: r.address ? String(r.address) : null,
              isActive: Boolean(r.isActive),
              registeredById: r.registeredById ? Number(r.registeredById) : null,
              updatedById: r.updatedById ? Number(r.updatedById) : null,
              createdAt: restoreDate(r.createdAt) ?? new Date(),
              updatedAt: restoreDate(r.updatedAt) ?? new Date(),
            })),
          });
        }

        if (Array.isArray(t.savingAccounts) && t.savingAccounts.length > 0) {
          await tx.savingAccount.createMany({
            data: t.savingAccounts.map((r) => ({
              id: Number(r.id),
              accountNumber: String(r.accountNumber),
              schoolCode: String(r.schoolCode ?? "01"),
              academicYear: String(r.academicYear ?? "2026"),
              customerId: Number(r.customerId),
              productId: Number(r.productId),
              balance: Number(r.balance),
              status: r.status as never,
              specialWithdrawalAllowed: Boolean(r.specialWithdrawalAllowed),
              specialWithdrawalReason: r.specialWithdrawalReason ? String(r.specialWithdrawalReason) : null,
              specialWithdrawalById: r.specialWithdrawalById ? Number(r.specialWithdrawalById) : null,
              closeReason: r.closeReason ? String(r.closeReason) : null,
              closedAt: restoreDate(r.closedAt),
              closedById: r.closedById ? Number(r.closedById) : null,
              openedAt: restoreDate(r.openedAt) ?? new Date(),
              openedById: r.openedById ? Number(r.openedById) : null,
              createdAt: restoreDate(r.createdAt) ?? new Date(),
              updatedAt: restoreDate(r.updatedAt) ?? new Date(),
            })),
          });
        }

        if (Array.isArray(t.businessDays) && t.businessDays.length > 0) {
          await tx.businessDay.createMany({
            data: t.businessDays.map((r) => ({
              id: Number(r.id),
              businessDate: restoreDate(r.businessDate) ?? new Date(),
              status: r.status as never,
              openingCashBalance: Number(r.openingCashBalance),
              systemClosingCash: r.systemClosingCash !== null && r.systemClosingCash !== undefined ? Number(r.systemClosingCash) : null,
              physicalCashCount: r.physicalCashCount !== null && r.physicalCashCount !== undefined ? Number(r.physicalCashCount) : null,
              cashVariance: r.cashVariance !== null && r.cashVariance !== undefined ? Number(r.cashVariance) : null,
              closingNotes: r.closingNotes ? String(r.closingNotes) : null,
              openedById: r.openedById ? Number(r.openedById) : null,
              closedById: r.closedById ? Number(r.closedById) : null,
              closedAt: restoreDate(r.closedAt),
              createdAt: restoreDate(r.createdAt) ?? new Date(),
            })),
          });
        }

        if (Array.isArray(t.transactions) && t.transactions.length > 0) {
          await tx.transaction.createMany({
            data: t.transactions.map((r) => ({
              id: Number(r.id),
              txCode: String(r.txCode),
              businessDayId: Number(r.businessDayId),
              businessDate: restoreDate(r.businessDate) ?? new Date(),
              txType: r.txType as never,
              savingAccountId: r.savingAccountId ? Number(r.savingAccountId) : null,
              targetSbbId: r.targetSbbId ? Number(r.targetSbbId) : null,
              amount: Number(r.amount),
              balanceBefore: r.balanceBefore !== null && r.balanceBefore !== undefined ? Number(r.balanceBefore) : null,
              balanceAfter: r.balanceAfter !== null && r.balanceAfter !== undefined ? Number(r.balanceAfter) : null,
              referenceNo: r.referenceNo ? String(r.referenceNo) : null,
              description: String(r.description),
              status: r.status as never,
              isPostClosingReversal: Boolean(r.isPostClosingReversal),
              reversedFromTxId: r.reversedFromTxId ? Number(r.reversedFromTxId) : null,
              tellerId: Number(r.tellerId),
              createdAt: restoreDate(r.createdAt) ?? new Date(),
            })),
          });
        }

        if (Array.isArray(t.journalEntries) && t.journalEntries.length > 0) {
          await tx.journalEntry.createMany({
            data: t.journalEntries.map((r) => ({
              id: Number(r.id),
              journalNo: String(r.journalNo),
              transactionId: Number(r.transactionId),
              businessDate: restoreDate(r.businessDate) ?? new Date(),
              description: String(r.description),
              totalDebit: Number(r.totalDebit),
              totalCredit: Number(r.totalCredit),
              createdAt: restoreDate(r.createdAt) ?? new Date(),
            })),
          });
        }

        if (Array.isArray(t.journalLines) && t.journalLines.length > 0) {
          await tx.journalLine.createMany({
            data: t.journalLines.map((r) => ({
              id: Number(r.id),
              journalEntryId: Number(r.journalEntryId),
              sbbAccountId: Number(r.sbbAccountId),
              debit: Number(r.debit),
              credit: Number(r.credit),
              memo: r.memo ? String(r.memo) : null,
            })),
          });
        }

        if (Array.isArray(t.reversalRequests) && t.reversalRequests.length > 0) {
          await tx.reversalRequest.createMany({
            data: t.reversalRequests.map((r) => ({
              id: Number(r.id),
              requestCode: String(r.requestCode),
              originalTxId: Number(r.originalTxId),
              requestedById: Number(r.requestedById),
              reason: String(r.reason),
              isPostClosing: Boolean(r.isPostClosing),
              status: r.status as never,
              reviewedById: r.reviewedById ? Number(r.reviewedById) : null,
              reviewNotes: r.reviewNotes ? String(r.reviewNotes) : null,
              reversalTxId: r.reversalTxId ? Number(r.reversalTxId) : null,
              requestedAt: restoreDate(r.requestedAt) ?? new Date(),
              reviewedAt: restoreDate(r.reviewedAt),
            })),
          });
        }
      } finally {
        await tx.$executeRawUnsafe("SET FOREIGN_KEY_CHECKS = 1;");
      }
    },
    { timeout: 30000 }
  );

  await recordAuditLog({
    userId: params.userId,
    action: "DATA_RESTORED",
    targetType: "BACKUP",
    targetId: params.sourceLabel,
    ipAddress: params.ipAddress,
    metadata: {
      sourceLabel: params.sourceLabel,
      preRestoreBackupCode: preBackup.backupCode,
      checksum: actualChecksum.slice(0, 16),
    },
  });

  return { preRestoreBackupCode: preBackup.backupCode };
}
