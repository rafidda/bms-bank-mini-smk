import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { getPendingResetRequests } from "@/lib/reset-requests";

export async function GET() {
  const auth = await requireApiAuth({
    roles: ["ADMIN"],
    permission: "admin.dashboard",
  });
  if (!auth.user) return auth.response;

  const now = new Date();
  const [users, recentLogs, latestBackup, totalBackups, pendingResetRequests] = await Promise.all([
    prisma.user.findMany({
      select: {
        id: true,
        role: true,
        isActive: true,
        validFrom: true,
        validUntil: true,
        lastLoginAt: true,
      },
    }),
    prisma.auditLog.findMany({
      take: 10,
      orderBy: { createdAt: "desc" },
      include: { user: { select: { userCode: true, fullName: true, role: true } } },
    }),
    prisma.systemBackup.findFirst({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        backupCode: true,
        backupType: true,
        sizeBytes: true,
        createdAt: true,
        createdBy: { select: { fullName: true, role: true } },
      },
    }),
    prisma.systemBackup.count(),
    getPendingResetRequests(),
  ]);

  let activeCount = 0;
  let inactiveCount = 0;
  let expiredCount = 0;
  const byRole = { ADMIN: 0, GURU_PEMBINA: 0, SISWA_TELLER: 0 };

  for (const u of users) {
    byRole[u.role]++;
    if (!u.isActive) {
      inactiveCount++;
    } else if (u.validUntil && now > u.validUntil) {
      expiredCount++;
    } else {
      activeCount++;
    }
  }

  // Strictly NO financial/cash/customer data exposed to ADMIN (Chinese Wall)
  return NextResponse.json({
    stats: {
      totalUsers: users.length,
      activeUsers: activeCount,
      inactiveUsers: inactiveCount,
      expiredUsers: expiredCount,
      byRole,
      totalBackups,
    },
    latestBackup,
    pendingResetRequests,
    recentLogs,
  });
}
