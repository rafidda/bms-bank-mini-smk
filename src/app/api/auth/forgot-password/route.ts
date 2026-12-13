import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getClientIp, recordAuditLog } from "@/lib/audit";
import { getPendingResetRequests } from "@/lib/reset-requests";

/**
 * Pengajuan Lupa Password oleh Guru Pembina atau Siswa Teller dari halaman Login.
 * Menimbulkan notifikasi real-time pada portal Administrator agar Admin dapat
 * memverifikasi & menetapkan password sementara (default/manual) dengan wajib ganti.
 */
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const identifier = String(body.identifier ?? "").trim();
    const note = String(body.note ?? "").trim().slice(0, 200);

    if (!identifier) {
      return NextResponse.json(
        { error: "Masukkan username atau kode user Anda." },
        { status: 400 }
      );
    }

    const user = await prisma.user.findFirst({
      where: {
        OR: [
          { username: identifier.toLowerCase() },
          { userCode: identifier.toUpperCase() },
        ],
      },
      select: {
        id: true,
        userCode: true,
        username: true,
        fullName: true,
        role: true,
        isActive: true,
      },
    });

    if (!user) {
      return NextResponse.json(
        { error: "Akun tidak ditemukan. Periksa kembali username atau kode user Anda." },
        { status: 404 }
      );
    }

    if (user.role === "ADMIN") {
      return NextResponse.json(
        {
          error:
            "Akun Administrator tidak dapat di-reset melalui form ini. Gunakan menu 'Pemulihan Admin' (Master Recovery Key).",
        },
        { status: 422 }
      );
    }

    if (!user.isActive) {
      return NextResponse.json(
        { error: "Akun ini berstatus Non-Aktif. Silakan hubungi Administrator sekolah." },
        { status: 403 }
      );
    }

    const existingPending = await getPendingResetRequests();
    const alreadyRequested = existingPending.some((r) => r.userCode === user.userCode);
    if (alreadyRequested) {
      return NextResponse.json({
        message: `Permintaan reset password untuk ${user.fullName} (${user.userCode}) sudah tercatat dan sedang menunggu tindakan Administrator.`,
        alreadyPending: true,
      });
    }

    await recordAuditLog({
      userId: user.id,
      action: "PASSWORD_RESET_REQUESTED",
      targetType: "USER",
      targetId: user.userCode,
      ipAddress: getClientIp(request),
      metadata: {
        status: "PENDING",
        userId: user.id,
        userCode: user.userCode,
        username: user.username,
        fullName: user.fullName,
        role: user.role,
        note: note || "Lupa password, mohon bantuan reset dari Administrator.",
      },
    });

    return NextResponse.json(
      {
        message: `Permintaan reset password untuk ${user.fullName} (${user.userCode}) berhasil dikirim ke Administrator. Silakan konfirmasi kepada Administrator untuk menerima password sementara.`,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Forgot password request error:", err);
    return NextResponse.json(
      { error: "Gagal mengirim permintaan reset password." },
      { status: 500 }
    );
  }
}
