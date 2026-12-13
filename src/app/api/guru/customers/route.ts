import { NextResponse } from "next/server";
import { CustomerType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { generateNextAccountNumber } from "@/lib/accounting";
import { getClientIp, recordAuditLog } from "@/lib/audit";

export async function GET(request: Request) {
  const auth = await requireApiAuth({
    roles: ["GURU_PEMBINA"],
    permission: "guru.customers",
  });
  if (!auth.user) return auth.response;

  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q")?.trim();

  const [customers, products] = await Promise.all([
    prisma.customer.findMany({
      where: q
        ? {
            OR: [
              { fullName: { contains: q } },
              { identityNumber: { contains: q } },
              { cifNumber: { contains: q } },
              { savingAccounts: { some: { accountNumber: { contains: q } } } },
            ],
          }
        : undefined,
      orderBy: { id: "desc" },
      include: {
        registeredBy: { select: { userCode: true, fullName: true } },
        savingAccounts: {
          orderBy: { id: "asc" },
          include: {
            product: { select: { id: true, code: true, name: true, allowWithdrawal: true, minBalance: true } },
          },
        },
      },
    }),
    prisma.savingProduct.findMany({
      where: { isActive: true },
      orderBy: { productSeqCode: "asc" },
    }),
  ]);

  return NextResponse.json({ customers, products });
}

export async function POST(request: Request) {
  const auth = await requireApiAuth({
    roles: ["GURU_PEMBINA"],
    permission: "guru.customers",
  });
  if (!auth.user) return auth.response;

  try {
    const body = await request.json();
    const identityNumber = String(body.identityNumber ?? "").trim();
    const fullName = String(body.fullName ?? "").trim();
    const customerType = (body.customerType as CustomerType) || "SISWA";
    const classOrUnit = String(body.classOrUnit ?? "").trim();
    const productId = body.productId ? Number(body.productId) : null;
    const academicYear = String(body.academicYear || process.env.NEXT_PUBLIC_ACADEMIC_YEAR || "2026").slice(0, 4);
    const schoolCode = String(body.schoolCode || process.env.NEXT_PUBLIC_SCHOOL_CODE || "01").slice(0, 2);

    if (!identityNumber || !fullName || !classOrUnit) {
      return NextResponse.json(
        { error: "NIS/NIP, nama lengkap, dan kelas/unit wajib diisi." },
        { status: 422 }
      );
    }

    const dup = await prisma.customer.findUnique({ where: { identityNumber } });
    if (dup) {
      return NextResponse.json(
        { error: `Nasabah dengan NIS/NIP '${identityNumber}' sudah terdaftar (${dup.fullName}).` },
        { status: 422 }
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      const count = await tx.customer.count();
      let seq = count + 1;
      let cifNumber = `CIF-${academicYear}-${String(seq).padStart(4, "0")}`;
      while (await tx.customer.findUnique({ where: { cifNumber } })) {
        seq++;
        cifNumber = `CIF-${academicYear}-${String(seq).padStart(4, "0")}`;
      }

      const customer = await tx.customer.create({
        data: {
          cifNumber,
          identityNumber,
          fullName,
          customerType,
          classOrUnit,
          phone: body.phone ? String(body.phone).trim() : null,
          address: body.address ? String(body.address).trim() : null,
          registeredById: auth.user.id,
          updatedById: auth.user.id,
        },
      });

      let account = null;
      if (productId) {
        const product = await tx.savingProduct.findUniqueOrThrow({ where: { id: productId } });
        const accountNumber = await generateNextAccountNumber(
          tx,
          product.productSeqCode,
          schoolCode,
          academicYear
        );
        account = await tx.savingAccount.create({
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
          include: { product: true },
        });
      }

      return { customer, account };
    });

    await recordAuditLog({
      userId: auth.user.id,
      action: "CUSTOMER_REGISTERED",
      targetType: "CUSTOMER",
      targetId: result.customer.cifNumber,
      ipAddress: getClientIp(request),
      metadata: {
        accountNumber: result.account?.accountNumber ?? null,
      },
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    console.error("Create customer error:", err);
    return NextResponse.json({ error: "Gagal mendaftarkan nasabah baru." }, { status: 500 });
  }
}
