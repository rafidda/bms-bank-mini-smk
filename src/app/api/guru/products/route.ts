import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { getClientIp, recordAuditLog } from "@/lib/audit";

export async function GET() {
  const auth = await requireApiAuth({
    roles: ["GURU_PEMBINA"],
    permission: "guru.products",
  });
  if (!auth.user) return auth.response;

  const [products, liabilitySbbs] = await Promise.all([
    prisma.savingProduct.findMany({
      orderBy: { productSeqCode: "asc" },
      include: {
        sbbAccount: { select: { id: true, code: true, name: true } },
        _count: { select: { savingAccounts: true } },
      },
    }),
    prisma.sbbAccount.findMany({
      where: { category: "LIABILITY", isActive: true, code: { not: "209" } },
      orderBy: { code: "asc" },
    }),
  ]);

  return NextResponse.json({ products, liabilitySbbs });
}

export async function POST(request: Request) {
  const auth = await requireApiAuth({
    roles: ["GURU_PEMBINA"],
    permission: "guru.products",
  });
  if (!auth.user) return auth.response;

  try {
    const body = await request.json();
    const code = String(body.code ?? "").trim().toUpperCase();
    const name = String(body.name ?? "").trim();
    const sbbAccountId = Number(body.sbbAccountId);
    const minInitialDeposit = Number(body.minInitialDeposit ?? 10000);
    const minBalance = Number(body.minBalance ?? 5000);
    const allowWithdrawal = Boolean(body.allowWithdrawal ?? true);

    if (!code || !name || !sbbAccountId) {
      return NextResponse.json(
        { error: "Kode produk, nama produk, dan akun SBB tertaut wajib diisi." },
        { status: 422 }
      );
    }

    const exists = await prisma.savingProduct.findUnique({ where: { code } });
    if (exists) {
      return NextResponse.json({ error: `Kode produk '${code}' sudah ada.` }, { status: 422 });
    }

    const count = await prisma.savingProduct.count();
    let seq = count + 1;
    let productSeqCode = String(seq).padStart(2, "0");
    while (await prisma.savingProduct.findUnique({ where: { productSeqCode } })) {
      seq++;
      productSeqCode = String(seq).padStart(2, "0");
    }

    const created = await prisma.savingProduct.create({
      data: {
        code,
        productSeqCode,
        name,
        sbbAccountId,
        minInitialDeposit,
        minBalance,
        allowWithdrawal,
        description: body.description ? String(body.description).trim() : null,
        createdById: auth.user.id,
      },
      include: { sbbAccount: true },
    });

    await recordAuditLog({
      userId: auth.user.id,
      action: "PRODUCT_CREATED",
      targetType: "PRODUCT",
      targetId: created.code,
      ipAddress: getClientIp(request),
      metadata: { productSeqCode: created.productSeqCode, allowWithdrawal },
    });

    return NextResponse.json({ product: created }, { status: 201 });
  } catch (err) {
    console.error("Create product error:", err);
    return NextResponse.json({ error: "Gagal menambahkan produk tabungan." }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  const auth = await requireApiAuth({
    roles: ["GURU_PEMBINA"],
    permission: "guru.products",
  });
  if (!auth.user) return auth.response;

  try {
    const body = await request.json();
    const id = Number(body.id);
    const existing = await prisma.savingProduct.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Produk tidak ditemukan." }, { status: 404 });
    }

    const updated = await prisma.savingProduct.update({
      where: { id },
      data: {
        name: typeof body.name === "string" && body.name.trim() ? body.name.trim() : existing.name,
        minInitialDeposit: body.minInitialDeposit !== undefined ? Number(body.minInitialDeposit) : existing.minInitialDeposit,
        minBalance: body.minBalance !== undefined ? Number(body.minBalance) : existing.minBalance,
        allowWithdrawal: typeof body.allowWithdrawal === "boolean" ? body.allowWithdrawal : existing.allowWithdrawal,
        isActive: typeof body.isActive === "boolean" ? body.isActive : existing.isActive,
        description: body.description !== undefined ? String(body.description).trim() : existing.description,
      },
    });

    await recordAuditLog({
      userId: auth.user.id,
      action: "PRODUCT_UPDATED",
      targetType: "PRODUCT",
      targetId: updated.code,
      ipAddress: getClientIp(request),
      metadata: { allowWithdrawal: updated.allowWithdrawal, isActive: updated.isActive },
    });

    return NextResponse.json({ product: updated });
  } catch (err) {
    console.error("Update product error:", err);
    return NextResponse.json({ error: "Gagal memperbarui produk tabungan." }, { status: 500 });
  }
}
