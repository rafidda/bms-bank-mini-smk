import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashPassword, requireApiAuth } from "@/lib/auth";
import { getClientIp, recordAuditLog } from "@/lib/audit";
import { resolveResetRequestsForUser } from "@/lib/reset-requests";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth({
    roles: ["ADMIN"],
    permission: "admin.users",
  });
  if (!auth.user) return auth.response;

  try {
    const { id } = await context.params;
    const targetId = Number(id);
    if (!targetId || Number.isNaN(targetId)) {
      return NextResponse.json({ error: "ID pengguna tidak valid." }, { status: 400 });
    }

    const existing = await prisma.user.findUnique({ where: { id: targetId } });
    if (!existing) {
      return NextResponse.json({ error: "Pengguna tidak ditemukan." }, { status: 404 });
    }

    const body = await request.json();

    // Bila Admin hanya menolak / mengabaikan notifikasi permintaan reset password
    if (body.dismissResetRequest === true) {
      await resolveResetRequestsForUser(existing.userCode, "DISMISSED", auth.user.userCode);
      await recordAuditLog({
        userId: auth.user.id,
        action: "PASSWORD_RESET_DISMISSED",
        targetType: "USER",
        targetId: existing.userCode,
        ipAddress: getClientIp(request),
        metadata: { dismissedBy: auth.user.userCode },
      });
      return NextResponse.json({ dismissed: true });
    }

    const updateData: Record<string, unknown> = {
      updatedById: auth.user.id,
    };
    const changes: Record<string, unknown> = {};

    if (typeof body.fullName === "string" && body.fullName.trim()) {
      updateData.fullName = body.fullName.trim();
      changes.fullName = { from: existing.fullName, to: body.fullName.trim() };
    }
    if (body.nisNip !== undefined) {
      updateData.nisNip = body.nisNip ? String(body.nisNip).trim() : null;
      changes.nisNip = updateData.nisNip;
    }
    if (typeof body.isActive === "boolean") {
      if (existing.id === auth.user.id && body.isActive === false) {
        return NextResponse.json(
          { error: "Administrator tidak dapat menonaktifkan akunnya sendiri." },
          { status: 422 }
        );
      }
      updateData.isActive = body.isActive;
      changes.isActive = { from: existing.isActive, to: body.isActive };
    }
    if (body.validFrom !== undefined) {
      updateData.validFrom = body.validFrom ? new Date(body.validFrom) : null;
      changes.validFrom = updateData.validFrom;
    }
    if (body.validUntil !== undefined) {
      updateData.validUntil = body.validUntil ? new Date(body.validUntil) : null;
      changes.validUntil = updateData.validUntil;
    }

    let action = "USER_UPDATED";
    if (typeof body.resetPassword === "string" && body.resetPassword.length > 0) {
      if (body.resetPassword.length < 8) {
        return NextResponse.json(
          { error: "Password reset minimal 8 karakter." },
          { status: 422 }
        );
      }
      updateData.passwordHash = await hashPassword(body.resetPassword);
      updateData.mustChangePassword = true;
      action = "PASSWORD_RESET_BY_ADMIN";
      changes.mustChangePassword = true;
    }

    const updated = await prisma.user.update({
      where: { id: targetId },
      data: updateData,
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
        updatedAt: true,
        updatedBy: { select: { userCode: true, fullName: true } },
      },
    });

    if (action === "PASSWORD_RESET_BY_ADMIN") {
      await resolveResetRequestsForUser(updated.userCode, "RESOLVED", auth.user.userCode);
    }

    await recordAuditLog({
      userId: auth.user.id,
      action,
      targetType: "USER",
      targetId: updated.userCode,
      ipAddress: getClientIp(request),
      metadata: {
        editedBy: auth.user.userCode,
        changes,
      },
    });

    return NextResponse.json({ user: updated });
  } catch (err) {
    console.error("Update user error:", err);
    return NextResponse.json(
      { error: "Gagal memperbarui data pengguna." },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  return NextResponse.json(
    {
      error:
        "Penghapusan akun pengguna tidak diizinkan demi integritas jejak audit dan histori transaksi. Gunakan status Non-Aktifkan User.",
      code: "DELETE_FORBIDDEN",
    },
    { status: 405 }
  );
}
