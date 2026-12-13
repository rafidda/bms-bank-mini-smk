import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashPassword, requireApiAuth, verifyPassword } from "@/lib/auth";
import { getClientIp, recordAuditLog } from "@/lib/audit";

export async function POST(request: Request) {
  const auth = await requireApiAuth();
  if (!auth.user) return auth.response;

  try {
    const body = await request.json();
    const currentPassword = String(body.currentPassword ?? "");
    const newPassword = String(body.newPassword ?? "");

    if (!currentPassword || !newPassword) {
      return NextResponse.json(
        { error: "Password lama dan password baru wajib diisi." },
        { status: 400 }
      );
    }
    if (newPassword.length < 8) {
      return NextResponse.json(
        { error: "Password baru minimal 8 karakter." },
        { status: 422 }
      );
    }
    if (currentPassword === newPassword) {
      return NextResponse.json(
        { error: "Password baru tidak boleh sama dengan password lama." },
        { status: 422 }
      );
    }

    const dbUser = await prisma.user.findUniqueOrThrow({
      where: { id: auth.user.id },
    });
    const valid = await verifyPassword(currentPassword, dbUser.passwordHash);
    if (!valid) {
      return NextResponse.json(
        { error: "Password lama tidak sesuai." },
        { status: 422 }
      );
    }

    const newHash = await hashPassword(newPassword);
    await prisma.user.update({
      where: { id: dbUser.id },
      data: {
        passwordHash: newHash,
        mustChangePassword: false,
        updatedById: dbUser.id,
      },
    });

    await recordAuditLog({
      userId: dbUser.id,
      action: "PASSWORD_CHANGED",
      targetType: "USER",
      targetId: dbUser.userCode,
      ipAddress: getClientIp(request),
    });

    return NextResponse.json({
      ok: true,
      message: "Password berhasil diperbarui.",
    });
  } catch (err) {
    console.error("Change password error:", err);
    return NextResponse.json(
      { error: "Gagal memperbarui password." },
      { status: 500 }
    );
  }
}
