import { prisma } from "./prisma";

export interface PendingResetRequestItem {
  logId: number;
  userId: number;
  userCode: string;
  username: string;
  fullName: string;
  role: string;
  note: string;
  createdAt: string;
}

function parseMeta(raw: string | null): Record<string, unknown> {
  if (!raw) return {};
  try {
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return {};
  }
}

/**
 * Mengambil daftar permintaan Lupa Password yang masih berstatus PENDING
 * untuk ditampilkan sebagai notifikasi di Dashboard & Manajemen Pengguna Administrator.
 */
export async function getPendingResetRequests(): Promise<PendingResetRequestItem[]> {
  const logs = await prisma.auditLog.findMany({
    where: { action: "PASSWORD_RESET_REQUESTED" },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  const pending: PendingResetRequestItem[] = [];
  for (const log of logs) {
    const meta = parseMeta(log.metadataJson);
    if (meta.status !== "PENDING") continue;
    pending.push({
      logId: log.id,
      userId: Number(meta.userId ?? 0),
      userCode: String(meta.userCode ?? log.targetId ?? ""),
      username: String(meta.username ?? ""),
      fullName: String(meta.fullName ?? ""),
      role: String(meta.role ?? ""),
      note: String(meta.note ?? ""),
      createdAt: log.createdAt.toISOString(),
    });
  }
  return pending;
}

/**
 * Menyelesaikan / menolak tiket Lupa Password yang masih PENDING untuk user tertentu.
 */
export async function resolveResetRequestsForUser(
  userCode: string,
  newStatus: "RESOLVED" | "DISMISSED",
  adminUserCode: string
) {
  const logs = await prisma.auditLog.findMany({
    where: {
      action: "PASSWORD_RESET_REQUESTED",
      targetId: userCode,
    },
  });

  for (const log of logs) {
    const meta = parseMeta(log.metadataJson);
    if (meta.status !== "PENDING") continue;
    await prisma.auditLog.update({
      where: { id: log.id },
      data: {
        metadataJson: JSON.stringify({
          ...meta,
          status: newStatus,
          resolvedBy: adminUserCode,
          resolvedAt: new Date().toISOString(),
        }),
      },
    });
  }
}
