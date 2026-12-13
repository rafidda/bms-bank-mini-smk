import { NextResponse } from "next/server";
import { UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  isPermissionAllowedForRoleBoundary,
  requireApiAuth,
} from "@/lib/auth";
import { getClientIp, recordAuditLog } from "@/lib/audit";

export async function GET() {
  const auth = await requireApiAuth({
    roles: ["ADMIN"],
    permission: "admin.permissions",
  });
  if (!auth.user) return auth.response;

  const [permissions, rolePermissions, users, overrides] = await Promise.all([
    prisma.permission.findMany({ orderBy: { id: "asc" } }),
    prisma.rolePermission.findMany(),
    prisma.user.findMany({
      orderBy: [{ role: "asc" }, { id: "asc" }],
      select: {
        id: true,
        userCode: true,
        username: true,
        fullName: true,
        role: true,
        isActive: true,
      },
    }),
    prisma.userPermissionOverride.findMany(),
  ]);

  return NextResponse.json({
    permissions,
    rolePermissions,
    users,
    overrides,
  });
}

export async function POST(request: Request) {
  const auth = await requireApiAuth({
    roles: ["ADMIN"],
    permission: "admin.permissions",
  });
  if (!auth.user) return auth.response;

  try {
    const body = await request.json();
    const mode = body.mode as "ROLE" | "USER";
    const permissionId = Number(body.permissionId);
    const isAllowed = Boolean(body.isAllowed);

    const perm = await prisma.permission.findUnique({ where: { id: permissionId } });
    if (!perm) {
      return NextResponse.json({ error: "Permission tidak ditemukan." }, { status: 404 });
    }

    if (mode === "ROLE") {
      const role = body.role as UserRole;
      if (!["ADMIN", "GURU_PEMBINA", "SISWA_TELLER"].includes(role)) {
        return NextResponse.json({ error: "Role tidak valid." }, { status: 422 });
      }
      if (isAllowed && !isPermissionAllowedForRoleBoundary(role, perm.code)) {
        return NextResponse.json(
          {
            error: `Izin '${perm.name}' melanggar batas pemisahan tugas (Segregation of Duties) untuk peran ${role}.`,
          },
          { status: 422 }
        );
      }

      const updated = await prisma.rolePermission.upsert({
        where: { role_permissionId: { role, permissionId } },
        update: { isAllowed, updatedById: auth.user.id },
        create: { role, permissionId, isAllowed, updatedById: auth.user.id },
      });

      await recordAuditLog({
        userId: auth.user.id,
        action: "ROLE_PERMISSION_UPDATED",
        targetType: "PERMISSION",
        targetId: `${role}:${perm.code}`,
        ipAddress: getClientIp(request),
        metadata: { role, permission: perm.code, isAllowed },
      });

      return NextResponse.json({ rolePermission: updated });
    }

    if (mode === "USER") {
      const userId = Number(body.userId);
      const targetUser = await prisma.user.findUnique({ where: { id: userId } });
      if (!targetUser) {
        return NextResponse.json({ error: "User tidak ditemukan." }, { status: 404 });
      }

      if (body.resetToDefault) {
        await prisma.userPermissionOverride.deleteMany({
          where: { userId, permissionId },
        });
        await recordAuditLog({
          userId: auth.user.id,
          action: "USER_PERMISSION_RESET",
          targetType: "PERMISSION",
          targetId: `${targetUser.userCode}:${perm.code}`,
          ipAddress: getClientIp(request),
        });
        return NextResponse.json({ reset: true });
      }

      if (isAllowed && !isPermissionAllowedForRoleBoundary(targetUser.role, perm.code)) {
        return NextResponse.json(
          {
            error: `Izin '${perm.name}' melanggar batas pemisahan tugas untuk peran ${targetUser.role}.`,
          },
          { status: 422 }
        );
      }

      const updated = await prisma.userPermissionOverride.upsert({
        where: { userId_permissionId: { userId, permissionId } },
        update: { isAllowed, updatedById: auth.user.id },
        create: { userId, permissionId, isAllowed, updatedById: auth.user.id },
      });

      await recordAuditLog({
        userId: auth.user.id,
        action: "USER_PERMISSION_OVERRIDE",
        targetType: "PERMISSION",
        targetId: `${targetUser.userCode}:${perm.code}`,
        ipAddress: getClientIp(request),
        metadata: { userCode: targetUser.userCode, permission: perm.code, isAllowed },
      });

      return NextResponse.json({ override: updated });
    }

    return NextResponse.json({ error: "Mode tidak valid." }, { status: 400 });
  } catch (err) {
    console.error("Permission update error:", err);
    return NextResponse.json({ error: "Gagal menyimpan hak akses." }, { status: 500 });
  }
}
