import { NextResponse } from "next/server";
import { AccountStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { generateNextAccountNumber } from "@/lib/accounting";
import { getClientIp, recordAuditLog } from "@/lib/audit";

export async function POST(request: Request) {
  const auth = await requireApiAuth({
    roles: ["GURU_PEMBINA"],
    permission: "guru.customers",
  });
  if (!auth.user) return auth.response;

  try {
    const body = await request.json();
    const customerId = Number(body.customerId);
    const productId = Number(body.productId);
    const academicYear = String(body.academicYear || process.env.NEXT_PUBLIC_ACADEMIC_YEAR || "2026").slice(0, 4);
    const schoolCode = String(body.schoolCode || process.env.NEXT_PUBLIC_SCHOOL_CODE || "01").slice(0, 2);

    const [customer, product] = await Promise.all([
      prisma.customer.findUnique({ where: { id: customerId } }),
      prisma.savingProduct.findUnique({ where: { id: productId } }),
    ]);

    if (!customer || !product) {
      return NextResponse.json({ error: "Nasabah atau produk tidak ditemukan." }, { status: 404 });
    }

    const accountNumber = await generateNextAccountNumber(
      prisma,
      product.productSeqCode,
      schoolCode,
      academicYear
    );

    const account = await prisma.savingAccount.create({
      data: {
        accountNumber,
        schoolCode,
        academicYear,
        customerId: customer.id,
        productId: product.id,
        balance: 0,
        status: "ACTIVE",
        openedById: auth.user.id,
      },
      include: { product: true, customer: true },
    });

    await recordAuditLog({
      userId: auth.user.id,
      action: "ACCOUNT_OPENED",
      targetType: "SAVING_ACCOUNT",
      targetId: account.accountNumber,
      ipAddress: getClientIp(request),
      metadata: { cif: customer.cifNumber, product: product.code },
    });

    return NextResponse.json({ account }, { status: 201 });
  } catch (err) {
    console.error("Open account error:", err);
    return NextResponse.json({ error: "Gagal membuka rekening baru." }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  const auth = await requireApiAuth({
    roles: ["GURU_PEMBINA"],
    permission: "guru.customers",
  });
  if (!auth.user) return auth.response;

  try {
    const body = await request.json();
    const accountId = Number(body.accountId);
    const account = await prisma.savingAccount.findUnique({
      where: { id: accountId },
      include: { product: true },
    });
    if (!account) {
      return NextResponse.json({ error: "Rekening tidak ditemukan." }, { status: 404 });
    }
    if (account.status === "CLOSED") {
      return NextResponse.json(
        { error: "Rekening yang sudah ditutup (Rektup) bersifat permanen dan tidak dapat diubah." },
        { status: 422 }
      );
    }

    const updateData: Record<string, unknown> = {};
    let action = "ACCOUNT_UPDATED";

    if (body.status) {
      const nextStatus = body.status as AccountStatus;
      if (nextStatus === "CLOSED") {
        if (Number(account.balance) > 0) {
          return NextResponse.json(
            {
              error:
                "Rekening masih memiliki saldo > Rp 0. Ubah status ke PENDING_CLOSE terlebih dahulu agar Siswa Teller dapat menarik lunas atau memindahkan sisa saldo ke SBB 209 Tampungan.",
            },
            { status: 422 }
          );
        }
        updateData.status = "CLOSED";
        updateData.closedAt = new Date();
        updateData.closedById = auth.user.id;
        updateData.closeReason = String(body.closeReason || "Penutupan rekening (Rektup) oleh Guru Pembina").trim();
        action = "ACCOUNT_CLOSED_REKTUP";
      } else if (nextStatus === "PENDING_CLOSE") {
        updateData.status = "PENDING_CLOSE";
        updateData.closeReason = String(body.closeReason || "Instruksi Rektup — menunggu penarikan lunas atau pemindahan ke SBB 209").trim();
        action = "ACCOUNT_PENDING_CLOSE";
      } else if (nextStatus === "ACTIVE" || nextStatus === "FROZEN") {
        updateData.status = nextStatus;
        action = nextStatus === "FROZEN" ? "ACCOUNT_FROZEN" : "ACCOUNT_ACTIVATED";
      }
    }

    if (typeof body.specialWithdrawalAllowed === "boolean") {
      if (body.specialWithdrawalAllowed && (!body.specialWithdrawalReason || String(body.specialWithdrawalReason).trim().length < 5)) {
        return NextResponse.json(
          { error: "Alasan izin penarikan khusus wajib diisi." },
          { status: 422 }
        );
      }
      updateData.specialWithdrawalAllowed = body.specialWithdrawalAllowed;
      updateData.specialWithdrawalReason = body.specialWithdrawalAllowed
        ? String(body.specialWithdrawalReason).trim()
        : null;
      updateData.specialWithdrawalById = body.specialWithdrawalAllowed ? auth.user.id : null;
      action = body.specialWithdrawalAllowed
        ? "SPECIAL_WITHDRAWAL_GRANTED"
        : "SPECIAL_WITHDRAWAL_REVOKED";
    }

    const updated = await prisma.savingAccount.update({
      where: { id: accountId },
      data: updateData,
    });

    await recordAuditLog({
      userId: auth.user.id,
      action,
      targetType: "SAVING_ACCOUNT",
      targetId: updated.accountNumber,
      ipAddress: getClientIp(request),
      metadata: {
        status: updated.status,
        specialWithdrawalAllowed: updated.specialWithdrawalAllowed,
      },
    });

    return NextResponse.json({ account: updated });
  } catch (err) {
    console.error("Update account error:", err);
    return NextResponse.json({ error: "Gagal memperbarui status rekening." }, { status: 500 });
  }
}
