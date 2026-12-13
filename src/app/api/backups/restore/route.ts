import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { restoreFromBackupPayload } from "@/lib/backup";
import { getClientIp } from "@/lib/audit";

export async function POST(request: Request) {
  // HANYA Guru Pembina & Administrator! Siswa Teller ditolak keras 403 Forbidden.
  const auth = await requireApiAuth({
    roles: ["ADMIN", "GURU_PEMBINA"],
    permission: "recovery.restore",
  });
  if (!auth.user) return auth.response;

  try {
    const body = await request.json();
    const ip = getClientIp(request);

    if (body.backupId) {
      const backup = await prisma.systemBackup.findUnique({
        where: { id: Number(body.backupId) },
      });
      if (!backup) {
        return NextResponse.json(
          { error: "Snapshot backup tidak ditemukan." },
          { status: 404 }
        );
      }
      const res = await restoreFromBackupPayload({
        payloadJson: backup.payloadJson,
        expectedChecksum: backup.checksumSha256,
        userId: auth.user.id,
        sourceLabel: backup.backupCode,
        ipAddress: ip,
      });
      return NextResponse.json({
        ok: true,
        message: `Data berhasil dipulihkan dari snapshot ${backup.backupCode}. Safety backup otomatis: ${res.preRestoreBackupCode}.`,
        preRestoreBackupCode: res.preRestoreBackupCode,
      });
    }

    if (typeof body.payloadJson === "string" && body.payloadJson.trim()) {
      const res = await restoreFromBackupPayload({
        payloadJson: body.payloadJson,
        userId: auth.user.id,
        sourceLabel: String(body.fileName || "UPLOADED_JSON"),
        ipAddress: ip,
      });
      return NextResponse.json({
        ok: true,
        message: `Data berhasil dipulihkan dari berkas unggahan. Safety backup otomatis: ${res.preRestoreBackupCode}.`,
        preRestoreBackupCode: res.preRestoreBackupCode,
      });
    }

    return NextResponse.json(
      { error: "Pilih snapshot backup atau unggah file JSON backup." },
      { status: 400 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Gagal melakukan restore data.";
    return NextResponse.json({ error: message }, { status: 422 });
  }
}
