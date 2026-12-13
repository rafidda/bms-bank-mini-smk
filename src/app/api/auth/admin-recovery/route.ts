import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/auth";
import { getClientIp, recordAuditLog } from "@/lib/audit";

/**
 * Break-Glass Admin Recovery (khusus jika Administrator lupa password)
 * Memerlukan Master Recovery Key yang disimpan offline oleh Pimpinan/IT Sekolah.
 */
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const username = String(body.username ?? "").trim();
    const recoveryKey = String(body.recoveryKey ?? "").trim();
    const newPassword = String(body.newPassword ?? "");
    const ip = getClientIp(request);

    const expectedKey =
      process.env.ADMIN_RECOVERY_KEY || "BMS-RECOVERY-ISLAMIYAH-2026";

    if (!username || !recoveryKey || newPassword.length < 8) {
      return NextResponse.json(
        { error: "Username Admin, Master Recovery Key, dan password baru (min. 8 karakter) wajib diisi." },
        { status: 400 }
      );
    }

    if (recoveryKey !== expectedKey) {
      await recordAuditLog({
        action: "ADMIN_RECOVERY_FAILED",
        targetType: "USER",
        targetId: username,
        ipAddress: ip,
        metadata: { reason: "INVALID_RECOVERY_KEY" },
      });
      return NextResponse.json(
        { error: "Master Recovery Key tidak valid." },
        { status: 403 }
      );
    }

    const admin = await prisma.user.findFirst({
      where: { username, role: "ADMIN" },
    });
    if (!admin) {
      return NextResponse.json(
        { error: "Akun Administrator dengan username tersebut tidak ditemukan." },
        { status: 404 }
      );
    }

    const newHash = await hashPassword(newPassword);
    await prisma.user.update({
      where: { id: admin.id },
      data: {
        passwordHash: newHash,
        isActive: true,
        mustChangePassword: false,
        updatedById: admin.id,
      },
    });

    await recordAuditLog({
      userId: admin.id,
      action: "ADMIN_BREAK_GLASS_RESET",
      targetType: "USER",
      targetId: admin.userCode,
      ipAddress: ip,
      metadata: { method: "MASTER_RECOVERY_KEY" },
    });

    return NextResponse.json({
      ok: true,
      message: "Password Administrator berhasil dipulihkan. Silakan login kembali.",
    });
  } catch (err) {
    console.error("Admin recovery error:", err);
    return NextResponse.json(
      { error: "Gagal memulihkan akun Administrator." },
      { status: 500 }
    );
  }
}
