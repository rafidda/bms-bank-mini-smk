import { NextResponse } from "next/server";
import { UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { hashPassword, requireApiAuth } from "@/lib/auth";
import { getClientIp, recordAuditLog } from "@/lib/audit";
import { getPendingResetRequests } from "@/lib/reset-requests";

async function generateUserCode(role: UserRole): Promise<string> {
  const prefix =
    role === "ADMIN" ? "ADM" : role === "GURU_PEMBINA" ? "GRU" : "TLR";
  const count = await prisma.user.count({
    where: { userCode: { startsWith: `${prefix}-` } },
  });
  let seq = count + 1;
  while (true) {
    const code = `${prefix}-${String(seq).padStart(3, "0")}`;
    const exists = await prisma.user.findUnique({ where: { userCode: code } });
    if (!exists) return code;
    seq++;
  }
}

export async function GET() {
  const auth = await requireApiAuth({
    roles: ["ADMIN"],
    permission: "admin.users",
  });
  if (!auth.user) return auth.response;

  const [users, pendingResetRequests] = await Promise.all([
    prisma.user.findMany({
      orderBy: [{ role: "asc" }, { id: "asc" }],
      select: {
        id: true,
        userCode: true,
        username: true,
        fullName: true,
        role: true,
        nisNip: true,
        isActive: true,
        mustChangePassword: true,
        validFrom: true,
        validUntil: true,
        lastLoginAt: true,
        createdAt: true,
        updatedAt: true,
        createdBy: { select: { userCode: true, fullName: true } },
        updatedBy: { select: { userCode: true, fullName: true } },
      },
    }),
    getPendingResetRequests(),
  ]);

  return NextResponse.json({ users, pendingResetRequests });
}

export async function POST(request: Request) {
  const auth = await requireApiAuth({
    roles: ["ADMIN"],
    permission: "admin.users",
  });
  if (!auth.user) return auth.response;

  try {
    const body = await request.json();
    const username = String(body.username ?? "").trim().toLowerCase();
    const fullName = String(body.fullName ?? "").trim();
    const password = String(body.password ?? "");
    const role = body.role as UserRole;
    const nisNip = body.nisNip ? String(body.nisNip).trim() : null;
    const validFrom = body.validFrom ? new Date(body.validFrom) : null;
    const validUntil = body.validUntil ? new Date(body.validUntil) : null;

    if (!username || !fullName || password.length < 8) {
      return NextResponse.json(
        { error: "Username, nama lengkap, dan password (minimal 8 karakter) wajib diisi." },
        { status: 422 }
      );
    }
    if (!["ADMIN", "GURU_PEMBINA", "SISWA_TELLER"].includes(role)) {
      return NextResponse.json({ error: "Peran pengguna tidak valid." }, { status: 422 });
    }
    if (validFrom && validUntil && validUntil < validFrom) {
      return NextResponse.json(
        { error: "Tanggal berakhir masa aktif tidak boleh lebih awal dari tanggal mulai." },
        { status: 422 }
      );
    }

    const exists = await prisma.user.findUnique({ where: { username } });
    if (exists) {
      return NextResponse.json(
        { error: `Username '${username}' sudah digunakan.` },
        { status: 422 }
      );
    }

    const userCode = await generateUserCode(role);
    const passwordHash = await hashPassword(password);

    const created = await prisma.user.create({
      data: {
        userCode,
        username,
        passwordHash,
        fullName,
        role,
        nisNip,
        isActive: true,
        mustChangePassword: Boolean(body.mustChangePassword ?? true),
        validFrom,
        validUntil,
        createdById: auth.user.id,
        updatedById: auth.user.id,
      },
      select: {
        id: true,
        userCode: true,
        username: true,
        fullName: true,
        role: true,
        nisNip: true,
        isActive: true,
        mustChangePassword: true,
        validFrom: true,
        validUntil: true,
      },
    });

    await recordAuditLog({
      userId: auth.user.id,
      action: "USER_CREATED",
      targetType: "USER",
      targetId: created.userCode,
      ipAddress: getClientIp(request),
      metadata: {
        username: created.username,
        role: created.role,
        validUntil: created.validUntil,
      },
    });

    return NextResponse.json({ user: created }, { status: 201 });
  } catch (err) {
    console.error("Create user error:", err);
    return NextResponse.json(
      { error: "Gagal menambahkan akun pengguna." },
      { status: 500 }
    );
  }
}
