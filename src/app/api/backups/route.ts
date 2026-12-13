import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { createBackupSnapshot } from "@/lib/backup";
import { getClientIp } from "@/lib/audit";

export async function GET() {
  const auth = await requireApiAuth({
    permission: "common.backup_create",
  });
  if (!auth.user) return auth.response;

  // Hanya kirim metadata keamanan (tanpa payload & tanpa nominal kas)
  const backups = await prisma.systemBackup.findMany({
    orderBy: { createdAt: "desc" },
    take: 50,
    select: {
      id: true,
      backupCode: true,
      backupType: true,
      businessDate: true,
      recordSummaryJson: true,
      checksumSha256: true,
      sizeBytes: true,
      notes: true,
      createdAt: true,
      createdBy: { select: { userCode: true, fullName: true, role: true } },
    },
  });

  return NextResponse.json({
    backups,
    canRestore:
      (auth.user.role === "ADMIN" || auth.user.role === "GURU_PEMBINA") &&
      auth.user.permissions.includes("recovery.restore"),
  });
}

export async function POST(request: Request) {
  const auth = await requireApiAuth({
    permission: "common.backup_create",
  });
  if (!auth.user) return auth.response;

  try {
    const body = await request.json().catch(() => ({}));
    const notes = typeof body.notes === "string" ? body.notes : undefined;

    const created = await createBackupSnapshot({
      backupType: "MANUAL",
      userId: auth.user.id,
      notes,
      ipAddress: getClientIp(request),
    });

    return NextResponse.json(
      {
        backup: {
          id: created.id,
          backupCode: created.backupCode,
          backupType: created.backupType,
          businessDate: created.businessDate,
          recordSummaryJson: created.recordSummaryJson,
          checksumSha256: created.checksumSha256,
          sizeBytes: created.sizeBytes,
          notes: created.notes,
          createdAt: created.createdAt,
          createdBy: created.createdBy,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Create backup error:", err);
    return NextResponse.json(
      { error: "Gagal membuat snapshot backup data." },
      { status: 500 }
    );
  }
}
