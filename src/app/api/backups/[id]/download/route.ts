import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { getClientIp, recordAuditLog } from "@/lib/audit";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth({
    permission: "common.backup_create",
  });
  if (!auth.user) return auth.response;

  const { id } = await context.params;
  const backupId = Number(id);
  const backup = await prisma.systemBackup.findUnique({
    where: { id: backupId },
  });

  if (!backup) {
    return NextResponse.json(
      { error: "Snapshot backup tidak ditemukan." },
      { status: 404 }
    );
  }

  await recordAuditLog({
    userId: auth.user.id,
    action: "BACKUP_DOWNLOADED",
    targetType: "BACKUP",
    targetId: backup.backupCode,
    ipAddress: getClientIp(request),
  });

  return new NextResponse(backup.payloadJson, {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="${backup.backupCode}.json"`,
      "X-Checksum-SHA256": backup.checksumSha256,
    },
  });
}
