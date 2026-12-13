import { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { toCompactDate } from "./format";

const TX_OPTS = { maxWait: 10000, timeout: 25000 };

export class BankingError extends Error {
  status: number;
  code: string;
  constructor(message: string, status = 422, code = "BANKING_ERROR") {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export async function getOpenBusinessDay(
  tx: Prisma.TransactionClient | typeof prisma = prisma
) {
  const day = await tx.businessDay.findFirst({
    where: { status: "OPEN" },
    orderBy: { businessDate: "desc" },
  });
  if (!day) {
    throw new BankingError(
      "Tidak ada hari operasional yang berstatus OPEN. Hubungi Guru Pembina untuk membuka hari operasional.",
      409,
      "NO_OPEN_BUSINESS_DAY"
    );
  }
  return day;
}

export async function getSbbBalanceByCode(
  sbbCode: string,
  tx: Prisma.TransactionClient | typeof prisma = prisma
): Promise<{ sbbId: number; code: string; name: string; balance: number }> {
  const sbb = await tx.sbbAccount.findUnique({ where: { code: sbbCode } });
  if (!sbb) {
    throw new BankingError(
      `Akun SBB ${sbbCode} tidak ditemukan di sistem.`,
      500,
      "SBB_NOT_FOUND"
    );
  }
  const agg = await tx.journalLine.aggregate({
    where: { sbbAccountId: sbb.id },
    _sum: { debit: true, credit: true },
  });
  const totalDebit = Number(agg._sum.debit ?? 0);
  const totalCredit = Number(agg._sum.credit ?? 0);
  const balance =
    sbb.normalBalance === "DEBIT"
      ? totalDebit - totalCredit
      : totalCredit - totalDebit;
  return { sbbId: sbb.id, code: sbb.code, name: sbb.name, balance };
}

export async function getAllSbbBalances(
  tx: Prisma.TransactionClient | typeof prisma = prisma
) {
  const [accounts, grouped] = await Promise.all([
    tx.sbbAccount.findMany({ orderBy: { code: "asc" } }),
    tx.journalLine.groupBy({
      by: ["sbbAccountId"],
      _sum: { debit: true, credit: true },
    }),
  ]);

  const map = new Map<number, { debit: number; credit: number }>();
  for (const g of grouped) {
    map.set(g.sbbAccountId, {
      debit: Number(g._sum.debit ?? 0),
      credit: Number(g._sum.credit ?? 0),
    });
  }

  return accounts.map((acc) => {
    const totals = map.get(acc.id) ?? { debit: 0, credit: 0 };
    const balance =
      acc.normalBalance === "DEBIT"
        ? totals.debit - totals.credit
        : totals.credit - totals.debit;
    return {
      ...acc,
      totalDebit: totals.debit,
      totalCredit: totals.credit,
      balance,
    };
  });
}

async function generateTxAndJournalCodes(
  tx: Prisma.TransactionClient,
  businessDate: Date
) {
  const dateTag = toCompactDate(businessDate);
  const count = await tx.transaction.count({
    where: { txCode: { startsWith: `TRX-${dateTag}-` } },
  });
  let seq = count + 1;
  while (true) {
    const suffix = String(seq).padStart(4, "0");
    const txCode = `TRX-${dateTag}-${suffix}`;
    const existing = await tx.transaction.findUnique({ where: { txCode } });
    if (!existing) {
      return { txCode, journalNo: `JRN-${dateTag}-${suffix}` };
    }
    seq++;
  }
}

export async function generateNextAccountNumber(
  tx: Prisma.TransactionClient | typeof prisma,
  productSeqCode: string,
  schoolCode = process.env.NEXT_PUBLIC_SCHOOL_CODE || "01",
  academicYear = process.env.NEXT_PUBLIC_ACADEMIC_YEAR || "2026"
): Promise<string> {
  const prefix = `${schoolCode.padStart(2, "0")}${productSeqCode.padStart(2, "0")}-${academicYear}-`;
  const lastAcc = await tx.savingAccount.findFirst({
    where: { accountNumber: { startsWith: prefix } },
    orderBy: { accountNumber: "desc" },
  });
  let nextNum = 1;
  if (lastAcc) {
    const parts = lastAcc.accountNumber.split("-");
    const lastSeq = parseInt(parts[2] ?? "0", 10);
    if (!Number.isNaN(lastSeq)) nextNum = lastSeq + 1;
  }
  return `${prefix}${String(nextNum).padStart(3, "0")}`;
}

export async function postDeposit(params: {
  savingAccountId: number;
  amount: number;
  description: string;
  tellerId: number;
}) {
  if (!Number.isFinite(params.amount) || params.amount <= 0) {
    throw new BankingError("Nominal setoran harus lebih dari Rp 0.");
  }

  return prisma.$transaction(async (tx) => {
    const openDay = await getOpenBusinessDay(tx);

    // Row-level lock pada rekening
    await tx.$queryRaw`SELECT id FROM saving_accounts WHERE id = ${params.savingAccountId} FOR UPDATE`;

    const account = await tx.savingAccount.findUnique({
      where: { id: params.savingAccountId },
      include: { product: { include: { sbbAccount: true } }, customer: true },
    });
    if (!account) {
      throw new BankingError("Rekening tidak ditemukan.", 404, "ACCOUNT_NOT_FOUND");
    }
    if (account.status !== "ACTIVE") {
      throw new BankingError(
        `Rekening ${account.accountNumber} berstatus ${account.status} dan tidak dapat menerima setoran.`
      );
    }

    const balBefore = Number(account.balance);
    const minInit = Number(account.product.minInitialDeposit);
    if (balBefore === 0 && params.amount < minInit) {
      throw new BankingError(
        `Setoran awal minimal untuk produk ${account.product.name} adalah Rp ${minInit.toLocaleString("id-ID")}.`
      );
    }

    const sbb101 = await tx.sbbAccount.findUniqueOrThrow({ where: { code: "101" } });
    const balAfter = balBefore + params.amount;

    await tx.savingAccount.update({
      where: { id: account.id },
      data: { balance: balAfter },
    });

    const { txCode, journalNo } = await generateTxAndJournalCodes(tx, openDay.businessDate);
    const desc =
      params.description.trim() ||
      `Setoran tunai ${account.product.name} - ${account.customer.fullName}`;

    const createdTx = await tx.transaction.create({
      data: {
        txCode,
        businessDayId: openDay.id,
        businessDate: openDay.businessDate,
        txType: "DEPOSIT",
        savingAccountId: account.id,
        amount: params.amount,
        balanceBefore: balBefore,
        balanceAfter: balAfter,
        description: desc,
        status: "POSTED",
        tellerId: params.tellerId,
      },
    });

    const journal = await tx.journalEntry.create({
      data: {
        journalNo,
        transactionId: createdTx.id,
        businessDate: openDay.businessDate,
        description: desc,
        totalDebit: params.amount,
        totalCredit: params.amount,
        lines: {
          create: [
            { sbbAccountId: sbb101.id, debit: params.amount, credit: 0, memo: desc },
            { sbbAccountId: account.product.sbbAccountId, debit: 0, credit: params.amount, memo: desc },
          ],
        },
      },
      include: { lines: { include: { sbbAccount: true } } },
    });

    return {
      transaction: createdTx,
      journal,
      account: {
        accountNumber: account.accountNumber,
        customerName: account.customer.fullName,
        productName: account.product.name,
        balanceBefore: balBefore,
        balanceAfter: balAfter,
      },
    };
  }, TX_OPTS);
}

export async function postWithdrawal(params: {
  savingAccountId: number;
  amount: number;
  description: string;
  tellerId: number;
}) {
  if (!Number.isFinite(params.amount) || params.amount <= 0) {
    throw new BankingError("Nominal penarikan harus lebih dari Rp 0.");
  }

  return prisma.$transaction(async (tx) => {
    const openDay = await getOpenBusinessDay(tx);

    await tx.$queryRaw`SELECT id FROM saving_accounts WHERE id = ${params.savingAccountId} FOR UPDATE`;

    const account = await tx.savingAccount.findUnique({
      where: { id: params.savingAccountId },
      include: { product: { include: { sbbAccount: true } }, customer: true },
    });
    if (!account) {
      throw new BankingError("Rekening tidak ditemukan.", 404, "ACCOUNT_NOT_FOUND");
    }
    if (account.status !== "ACTIVE" && account.status !== "PENDING_CLOSE") {
      throw new BankingError(
        `Rekening ${account.accountNumber} berstatus ${account.status} dan tidak dapat dilakukan penarikan.`
      );
    }

    const isSpecial = account.specialWithdrawalAllowed;
    const isPendingClose = account.status === "PENDING_CLOSE";

    if (!account.product.allowWithdrawal && !isSpecial && !isPendingClose) {
      throw new BankingError(
        `Produk ${account.product.name} sedang dikunci penarikannya. Untuk kondisi khusus, Guru Pembina harus mengaktifkan Izin Penarikan Khusus pada rekening ini terlebih dahulu.`
      );
    }

    const balBefore = Number(account.balance);
    if (params.amount > balBefore) {
      throw new BankingError(
        `Penarikan ditolak: nominal Rp ${params.amount.toLocaleString("id-ID")} melebihi saldo rekening saat ini (Rp ${balBefore.toLocaleString("id-ID")}).`,
        422,
        "INSUFFICIENT_BALANCE"
      );
    }

    const minBalance = isSpecial || isPendingClose ? 0 : Number(account.product.minBalance);
    const maxWithdrawable = Math.max(0, balBefore - minBalance);

    if (params.amount > maxWithdrawable) {
      throw new BankingError(
        `Saldo tidak mencukupi. Maksimal yang dapat ditarik adalah Rp ${maxWithdrawable.toLocaleString("id-ID")} (saldo mengendap minimal Rp ${minBalance.toLocaleString("id-ID")}).`,
        422,
        "BELOW_MIN_BALANCE"
      );
    }

    const cash101 = await getSbbBalanceByCode("101", tx);
    if (params.amount > cash101.balance) {
      throw new BankingError(
        `Kas tunai loket (SBB 101) saat ini Rp ${cash101.balance.toLocaleString("id-ID")}, tidak mencukupi untuk penarikan ini. Lakukan penarikan suplai kas dari Bank Umum terlebih dahulu.`,
        422,
        "INSUFFICIENT_VAULT_CASH"
      );
    }

    const balAfter = balBefore - params.amount;
    if (balAfter < 0) {
      throw new BankingError("Saldo akhir tidak boleh bernilai negatif.", 422, "NEGATIVE_BALANCE_GUARD");
    }
    await tx.savingAccount.update({
      where: { id: account.id },
      data: {
        balance: balAfter,
        // Reset izin khusus 1x pakai bila digunakan
        ...(isSpecial
          ? {
              specialWithdrawalAllowed: false,
              specialWithdrawalReason: null,
            }
          : {}),
      },
    });

    const { txCode, journalNo } = await generateTxAndJournalCodes(tx, openDay.businessDate);
    const baseDesc =
      params.description.trim() ||
      `Penarikan tunai ${account.product.name} - ${account.customer.fullName}`;
    const desc = isSpecial
      ? `${baseDesc} [Izin Khusus: ${account.specialWithdrawalReason ?? "Otorisasi Guru Pembina"}]`
      : baseDesc;

    const createdTx = await tx.transaction.create({
      data: {
        txCode,
        businessDayId: openDay.id,
        businessDate: openDay.businessDate,
        txType: "WITHDRAWAL",
        savingAccountId: account.id,
        amount: params.amount,
        balanceBefore: balBefore,
        balanceAfter: balAfter,
        description: desc.slice(0, 250),
        status: "POSTED",
        tellerId: params.tellerId,
      },
    });

    const journal = await tx.journalEntry.create({
      data: {
        journalNo,
        transactionId: createdTx.id,
        businessDate: openDay.businessDate,
        description: desc.slice(0, 250),
        totalDebit: params.amount,
        totalCredit: params.amount,
        lines: {
          create: [
            { sbbAccountId: account.product.sbbAccountId, debit: params.amount, credit: 0, memo: desc.slice(0, 250) },
            { sbbAccountId: cash101.sbbId, debit: 0, credit: params.amount, memo: desc.slice(0, 250) },
          ],
        },
      },
      include: { lines: { include: { sbbAccount: true } } },
    });

    return {
      transaction: createdTx,
      journal,
      account: {
        accountNumber: account.accountNumber,
        customerName: account.customer.fullName,
        productName: account.product.name,
        balanceBefore: balBefore,
        balanceAfter: balAfter,
      },
    };
  }, TX_OPTS);
}

export async function postBankCashTransfer(params: {
  direction?: "BANK_PLACEMENT" | "BANK_WITHDRAWAL";
  sourceSbbCode?: string;
  targetSbbCode?: string;
  amount: number;
  referenceNo: string;
  description: string;
  tellerId: number;
}) {
  if (!Number.isFinite(params.amount) || params.amount <= 0) {
    throw new BankingError("Nominal mutasi kas harus lebih dari Rp 0.");
  }
  if (!params.referenceNo.trim()) {
    throw new BankingError("Nomor bukti / referensi mutasi wajib diisi.");
  }

  const srcCode =
    params.sourceSbbCode?.trim() ||
    (params.direction === "BANK_WITHDRAWAL" ? "102" : "101");
  const dstCode =
    params.targetSbbCode?.trim() ||
    (params.direction === "BANK_WITHDRAWAL" ? "101" : "102");

  if (srcCode === dstCode) {
    throw new BankingError("Akun SBB sumber dan tujuan tidak boleh sama.");
  }

  return prisma.$transaction(async (tx) => {
    const openDay = await getOpenBusinessDay(tx);
    const [srcMeta, dstMeta] = await Promise.all([
      tx.sbbAccount.findUnique({ where: { code: srcCode } }),
      tx.sbbAccount.findUnique({ where: { code: dstCode } }),
    ]);

    if (!srcMeta || !srcMeta.isActive || srcMeta.category !== "ASSET") {
      throw new BankingError(
        `Akun SBB sumber (${srcCode}) tidak valid atau bukan akun Aktiva aktif.`
      );
    }
    if (!dstMeta || !dstMeta.isActive || dstMeta.category !== "ASSET") {
      throw new BankingError(
        `Akun SBB tujuan (${dstCode}) tidak valid atau bukan akun Aktiva aktif.`
      );
    }

    const srcBal = await getSbbBalanceByCode(srcCode, tx);
    if (params.amount > srcBal.balance) {
      throw new BankingError(
        `Saldo ${srcMeta.code} (${srcMeta.name}) tidak mencukupi. Saldo saat ini Rp ${srcBal.balance.toLocaleString("id-ID")}.`
      );
    }

    const effectiveDirection: "BANK_PLACEMENT" | "BANK_WITHDRAWAL" =
      dstCode === "101" ? "BANK_WITHDRAWAL" : "BANK_PLACEMENT";

    const { txCode, journalNo } = await generateTxAndJournalCodes(tx, openDay.businessDate);
    const desc =
      params.description.trim() ||
      `Mutasi ${srcMeta.code} (${srcMeta.name}) → ${dstMeta.code} (${dstMeta.name}) [Ref: ${params.referenceNo.trim()}]`;

    const createdTx = await tx.transaction.create({
      data: {
        txCode,
        businessDayId: openDay.id,
        businessDate: openDay.businessDate,
        txType: effectiveDirection,
        targetSbbId: dstMeta.id,
        amount: params.amount,
        referenceNo: params.referenceNo.trim(),
        description: desc,
        status: "POSTED",
        tellerId: params.tellerId,
      },
    });

    const journal = await tx.journalEntry.create({
      data: {
        journalNo,
        transactionId: createdTx.id,
        businessDate: openDay.businessDate,
        description: desc,
        totalDebit: params.amount,
        totalCredit: params.amount,
        lines: {
          create: [
            { sbbAccountId: dstMeta.id, debit: params.amount, credit: 0, memo: desc },
            { sbbAccountId: srcMeta.id, debit: 0, credit: params.amount, memo: desc },
          ],
        },
      },
      include: { lines: { include: { sbbAccount: true } } },
    });

    return { transaction: createdTx, journal };
  }, TX_OPTS);
}

export async function postRektupTransferToSuspense(params: {
  savingAccountId: number;
  description: string;
  tellerId: number;
}) {
  return prisma.$transaction(async (tx) => {
    const openDay = await getOpenBusinessDay(tx);
    await tx.$queryRaw`SELECT id FROM saving_accounts WHERE id = ${params.savingAccountId} FOR UPDATE`;

    const account = await tx.savingAccount.findUnique({
      where: { id: params.savingAccountId },
      include: { product: true, customer: true },
    });
    if (!account) {
      throw new BankingError("Rekening tidak ditemukan.", 404);
    }
    if (account.status !== "PENDING_CLOSE") {
      throw new BankingError(
        "Pemindahan ke SBB 209 Tampungan hanya berlaku untuk rekening berstatus PENDING_CLOSE (diinstruksikan Guru Pembina)."
      );
    }
    const remaining = Number(account.balance);
    if (remaining <= 0) {
      throw new BankingError(
        "Saldo rekening sudah Rp 0. Guru Pembina dapat langsung memfinalisasi Rektup."
      );
    }

    const sbb209 = await tx.sbbAccount.findUnique({ where: { code: "209" } });
    if (!sbb209) {
      throw new BankingError("Akun SBB 209 Tampungan Dana Lulus belum tersedia.", 500);
    }

    await tx.savingAccount.update({
      where: { id: account.id },
      data: {
        balance: 0,
        status: "CLOSED",
        closedAt: new Date(),
        closeReason:
          account.closeReason ||
          `Rektup: sisa saldo Rp ${remaining.toLocaleString("id-ID")} dipindahkan ke SBB 209 Tampungan`,
      },
    });

    const { txCode, journalNo } = await generateTxAndJournalCodes(tx, openDay.businessDate);
    const desc =
      params.description.trim() ||
      `Pemindahan saldo Rektup ${account.accountNumber} (${account.customer.fullName}) ke SBB 209 Tampungan`;

    const createdTx = await tx.transaction.create({
      data: {
        txCode,
        businessDayId: openDay.id,
        businessDate: openDay.businessDate,
        txType: "REKTUP_TRANSFER",
        savingAccountId: account.id,
        targetSbbId: sbb209.id,
        amount: remaining,
        balanceBefore: remaining,
        balanceAfter: 0,
        referenceNo: `REKTUP-${toCompactDate(openDay.businessDate)}`,
        description: desc.slice(0, 250),
        status: "POSTED",
        tellerId: params.tellerId,
      },
    });

    const journal = await tx.journalEntry.create({
      data: {
        journalNo,
        transactionId: createdTx.id,
        businessDate: openDay.businessDate,
        description: desc.slice(0, 250),
        totalDebit: remaining,
        totalCredit: remaining,
        lines: {
          create: [
            { sbbAccountId: account.product.sbbAccountId, debit: remaining, credit: 0, memo: desc.slice(0, 250) },
            { sbbAccountId: sbb209.id, debit: 0, credit: remaining, memo: desc.slice(0, 250) },
          ],
        },
      },
      include: { lines: { include: { sbbAccount: true } } },
    });

    return { transaction: createdTx, journal };
  }, TX_OPTS);
}

export async function createReversalRequest(params: {
  originalTxId: number;
  reason: string;
  allowPostClosing: boolean;
  requestedById: number;
}) {
  if (!params.reason || params.reason.trim().length < 10) {
    throw new BankingError("Alasan jurnal balik wajib diisi minimal 10 karakter.");
  }

  return prisma.$transaction(async (tx) => {
    const openDay = await getOpenBusinessDay(tx);
    const originalTx = await tx.transaction.findUnique({
      where: { id: params.originalTxId },
      include: { businessDay: true },
    });

    if (!originalTx) {
      throw new BankingError("Transaksi asal tidak ditemukan.", 404);
    }
    if (originalTx.txType === "REVERSAL") {
      throw new BankingError("Transaksi Jurnal Balik tidak dapat di-reverse kembali.");
    }
    if (originalTx.status === "REVERSED") {
      throw new BankingError("Transaksi ini sudah pernah dilakukan Jurnal Balik.");
    }

    const existingPending = await tx.reversalRequest.findFirst({
      where: { originalTxId: originalTx.id, status: "PENDING" },
    });
    if (existingPending) {
      throw new BankingError(
        `Sudah ada permintaan jurnal balik berstatus PENDING (${existingPending.requestCode}) untuk transaksi ini.`
      );
    }

    const isPostClosing = originalTx.businessDay.status === "CLOSED";
    if (isPostClosing && !params.allowPostClosing) {
      throw new BankingError(
        "Transaksi ini berada pada hari yang sudah di-closing. Aktifkan opsi 'Kondisi Khusus Pasca-Closing' dan sertakan alasan audit lengkap."
      );
    }
    if (isPostClosing && params.reason.trim().length < 20) {
      throw new BankingError(
        "Untuk Jurnal Balik Pasca-Closing (kondisi sangat khusus), alasan koreksi wajib detail minimal 20 karakter."
      );
    }

    const dateTag = toCompactDate(openDay.businessDate);
    const count = await tx.reversalRequest.count({
      where: { requestCode: { startsWith: `REV-${dateTag}-` } },
    });
    const requestCode = `REV-${dateTag}-${String(count + 1).padStart(4, "0")}`;

    return tx.reversalRequest.create({
      data: {
        requestCode,
        originalTxId: originalTx.id,
        requestedById: params.requestedById,
        reason: params.reason.trim(),
        isPostClosing,
        status: "PENDING",
      },
      include: { originalTx: true },
    });
  }, TX_OPTS);
}

export async function processReversalDecision(params: {
  requestId: number;
  decision: "APPROVED" | "REJECTED";
  reviewNotes: string;
  reviewedById: number;
}) {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM reversal_requests WHERE id = ${params.requestId} FOR UPDATE`;

    const req = await tx.reversalRequest.findUnique({
      where: { id: params.requestId },
      include: {
        originalTx: {
          include: {
            savingAccount: true,
            journalEntry: { include: { lines: true } },
          },
        },
      },
    });

    if (!req) {
      throw new BankingError("Permintaan jurnal balik tidak ditemukan.", 404);
    }
    if (req.status !== "PENDING") {
      throw new BankingError(`Permintaan ${req.requestCode} sudah diproses (${req.status}).`, 409);
    }

    if (params.decision === "REJECTED") {
      return tx.reversalRequest.update({
        where: { id: req.id },
        data: {
          status: "REJECTED",
          reviewedById: params.reviewedById,
          reviewNotes: params.reviewNotes.trim() || "Ditolak oleh Guru Pembina",
          reviewedAt: new Date(),
        },
      });
    }

    // APPROVED -> Eksekusi counter-entry atomik pada hari operasional OPEN saat ini
    const openDay = await getOpenBusinessDay(tx);
    const orig = req.originalTx;
    if (orig.status === "REVERSED") {
      throw new BankingError("Transaksi asal sudah berstatus REVERSED.", 409);
    }

    const amount = Number(orig.amount);
    let balBefore: number | null = null;
    let balAfter: number | null = null;

    if (orig.savingAccountId) {
      await tx.$queryRaw`SELECT id FROM saving_accounts WHERE id = ${orig.savingAccountId} FOR UPDATE`;
      const acc = await tx.savingAccount.findUniqueOrThrow({
        where: { id: orig.savingAccountId },
      });
      balBefore = Number(acc.balance);

      if (orig.txType === "DEPOSIT") {
        if (balBefore < amount) {
          throw new BankingError(
            `Jurnal balik gagal: saldo rekening saat ini Rp ${balBefore.toLocaleString("id-ID")} lebih kecil dari nominal setoran asal Rp ${amount.toLocaleString("id-ID")}.`
          );
        }
        balAfter = balBefore - amount;
      } else if (orig.txType === "WITHDRAWAL" || orig.txType === "REKTUP_TRANSFER") {
        balAfter = balBefore + amount;
      }

      if (balAfter !== null) {
        await tx.savingAccount.update({
          where: { id: acc.id },
          data: {
            balance: balAfter,
            ...(orig.txType === "REKTUP_TRANSFER" ? { status: "ACTIVE", closedAt: null } : {}),
          },
        });
      }
    }

    // Cek kecukupan kas bila membalik BANK_PLACEMENT atau DEPOSIT
    if (orig.txType === "BANK_PLACEMENT") {
      const sbb102 = await getSbbBalanceByCode("102", tx);
      if (sbb102.balance < amount) {
        throw new BankingError("Saldo SBB 102 tidak mencukupi untuk membalik penempatan bank.");
      }
    } else if (orig.txType === "BANK_WITHDRAWAL" || orig.txType === "DEPOSIT") {
      const sbb101 = await getSbbBalanceByCode("101", tx);
      if (sbb101.balance < amount) {
        throw new BankingError(
          `Kas fisik sekolah (101) saat ini Rp ${sbb101.balance.toLocaleString("id-ID")} tidak mencukupi untuk membalik transaksi ini.`
        );
      }
    }

    const { txCode, journalNo } = await generateTxAndJournalCodes(tx, openDay.businessDate);
    const prefix = req.isPostClosing ? "[PASCA-CLOSING] " : "";
    const desc = `${prefix}Jurnal Balik atas ${orig.txCode}: ${req.reason}`.slice(0, 250);

    const revTx = await tx.transaction.create({
      data: {
        txCode,
        businessDayId: openDay.id,
        businessDate: openDay.businessDate,
        txType: "REVERSAL",
        savingAccountId: orig.savingAccountId,
        targetSbbId: orig.targetSbbId,
        amount,
        balanceBefore: balBefore,
        balanceAfter: balAfter,
        referenceNo: req.requestCode,
        description: desc,
        status: "POSTED",
        isPostClosingReversal: req.isPostClosing,
        reversedFromTxId: orig.id,
        tellerId: orig.tellerId,
      },
    });

    // Balik persis setiap baris jurnal asal (Debit <-> Kredit)
    const origLines = orig.journalEntry?.lines ?? [];
    if (origLines.length === 0) {
      throw new BankingError("Jurnal asal tidak ditemukan untuk dibalik.", 500);
    }

    await tx.journalEntry.create({
      data: {
        journalNo,
        transactionId: revTx.id,
        businessDate: openDay.businessDate,
        description: desc,
        totalDebit: amount,
        totalCredit: amount,
        lines: {
          create: origLines.map((line) => ({
            sbbAccountId: line.sbbAccountId,
            debit: line.credit,
            credit: line.debit,
            memo: desc,
          })),
        },
      },
    });

    await tx.transaction.update({
      where: { id: orig.id },
      data: { status: "REVERSED" },
    });

    return tx.reversalRequest.update({
      where: { id: req.id },
      data: {
        status: "APPROVED",
        reviewedById: params.reviewedById,
        reviewNotes: params.reviewNotes.trim() || "Disetujui oleh Guru Pembina",
        reversalTxId: revTx.id,
        reviewedAt: new Date(),
      },
      include: { originalTx: true, reversalTx: true },
    });
  }, TX_OPTS);
}
