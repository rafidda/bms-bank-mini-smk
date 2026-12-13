import { NextResponse } from "next/server";
import { NormalBalance, SbbCategory } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { getAllSbbBalances } from "@/lib/accounting";
import { getClientIp, recordAuditLog } from "@/lib/audit";

export async function GET() {
  const auth = await requireApiAuth({
    roles: ["GURU_PEMBINA"],
    permission: "guru.sbb",
  });
  if (!auth.user) return auth.response;

  const sbbAccounts = await getAllSbbBalances();
  return NextResponse.json({ sbbAccounts });
}

async function generateNextSbbCode(category: SbbCategory): Promise<string> {
  const startNum =
    category === "ASSET" ? 101 : category === "LIABILITY" ? 201 : category === "REVENUE" ? 401 : 501;
  const prefix = String(Math.floor(startNum / 100));
  const existing = await prisma.sbbAccount.findMany({
    where: { code: { startsWith: prefix } },
    select: { code: true },
  });
  const used = new Set(existing.map((e) => e.code));
  let candidate = startNum;
  while (used.has(String(candidate))) {
    candidate += 1;
  }
  return String(candidate);
}

export async function POST(request: Request) {
  const auth = await requireApiAuth({
    roles: ["GURU_PEMBINA"],
    permission: "guru.sbb",
  });
  if (!auth.user) return auth.response;

  try {
    const body = await request.json();
    const name = String(body.name ?? "").trim();
    const category = body.category as SbbCategory;
    const normalBalance: NormalBalance =
      body.normalBalance ||
      (category === "ASSET" || category === "EXPENSE" ? "DEBIT" : "CREDIT");

    if (!name || !["ASSET", "LIABILITY", "REVENUE", "EXPENSE"].includes(category)) {
      return NextResponse.json(
        { error: "Nama akun dan kategori valid wajib diisi." },
        { status: 422 }
      );
    }

    const code = String(body.code ?? "").trim() || (await generateNextSbbCode(category));
    const expectedPrefix =
      category === "ASSET" ? "1" : category === "LIABILITY" ? "2" : category === "REVENUE" ? "4" : "5";
    if (!code.startsWith(expectedPrefix)) {
      return NextResponse.json(
        {
          error: `Kode SBB untuk kategori ${category === "ASSET" ? "AKTIVA" : "PASIVA"} harus diawali angka ${expectedPrefix} (misal ${expectedPrefix}xx).`,
        },
        { status: 422 }
      );
    }

    const exists = await prisma.sbbAccount.findUnique({ where: { code } });
    if (exists) {
      return NextResponse.json(
        { error: `Kode SBB '${code}' sudah terdaftar.` },
        { status: 422 }
      );
    }

    const created = await prisma.sbbAccount.create({
      data: {
        code,
        name,
        category,
        normalBalance,
        description: body.description ? String(body.description).trim() : null,
        createdById: auth.user.id,
      },
    });

    await recordAuditLog({
      userId: auth.user.id,
      action: "SBB_CREATED",
      targetType: "SBB",
      targetId: created.code,
      ipAddress: getClientIp(request),
      metadata: { name: created.name, category: created.category },
    });

    return NextResponse.json({ sbbAccount: created }, { status: 201 });
  } catch (err) {
    console.error("Create SBB error:", err);
    return NextResponse.json({ error: "Gagal menambahkan akun SBB." }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  const auth = await requireApiAuth({
    roles: ["GURU_PEMBINA"],
    permission: "guru.sbb",
  });
  if (!auth.user) return auth.response;

  try {
    const body = await request.json();
    const id = Number(body.id);
    const code = typeof body.code === "string" ? body.code.trim() : "";
    const existing = id
      ? await prisma.sbbAccount.findUnique({ where: { id } })
      : code
      ? await prisma.sbbAccount.findUnique({ where: { code } })
      : null;
    if (!existing) {
      return NextResponse.json({ error: "Akun SBB tidak ditemukan." }, { status: 404 });
    }
    if (existing.isSystemLocked && body.isActive === false) {
      return NextResponse.json(
        { error: "Akun SBB inti sistem tidak dapat dinonaktifkan." },
        { status: 422 }
      );
    }

    const newName =
      typeof body.name === "string" && body.name.trim() ? body.name.trim() : existing.name;
    const newDesc =
      body.description !== undefined ? String(body.description).trim() || null : existing.description;

    const updated = await prisma.sbbAccount.update({
      where: { id: existing.id },
      data: {
        name: newName,
        description: newDesc,
        isActive: typeof body.isActive === "boolean" ? body.isActive : existing.isActive,
      },
    });

    await recordAuditLog({
      userId: auth.user.id,
      action: "SBB_UPDATED",
      targetType: "SBB",
      targetId: updated.code,
      ipAddress: getClientIp(request),
      metadata: {
        oldName: existing.name,
        newName: updated.name,
        description: updated.description,
      },
    });

    return NextResponse.json({ sbbAccount: updated });
  } catch (err) {
    console.error("Update SBB error:", err);
    return NextResponse.json({ error: "Gagal memperbarui SBB." }, { status: 500 });
  }
}
