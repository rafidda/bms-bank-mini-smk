import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  checkAccountValidity,
  createSessionToken,
  getEffectivePermissions,
  setSessionCookie,
  verifyPassword,
} from "@/lib/auth";
import { getClientIp, recordAuditLog } from "@/lib/audit";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const username = String(body.username ?? "").trim();
    const password = String(body.password ?? "");
    const ip = getClientIp(request);

    if (!username || !password) {
      return NextResponse.json(
        { error: "Username dan password wajib diisi." },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({ where: { username } });
    if (!user) {
      await recordAuditLog({
        action: "LOGIN_FAILED",
        targetType: "USER",
        targetId: username,
        ipAddress: ip,
        metadata: { reason: "USER_NOT_FOUND" },
      });
      return NextResponse.json(
        { error: "Username atau password salah." },
        { status: 401 }
      );
    }

    const validPwd = await verifyPassword(password, user.passwordHash);
    if (!validPwd) {
      await recordAuditLog({
        userId: user.id,
        action: "LOGIN_FAILED",
        targetType: "USER",
        targetId: user.userCode,
        ipAddress: ip,
        metadata: { reason: "INVALID_PASSWORD" },
      });
      return NextResponse.json(
        { error: "Username atau password salah." },
        { status: 401 }
      );
    }

    const validity = checkAccountValidity(user);
    if (!validity.ok) {
      await recordAuditLog({
        userId: user.id,
        action: "LOGIN_BLOCKED",
        targetType: "USER",
        targetId: user.userCode,
        ipAddress: ip,
        metadata: { code: validity.code },
      });
      return NextResponse.json(
        { error: validity.reason, code: validity.code },
        { status: 403 }
      );
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    const token = await createSessionToken(user.id, user.role);
    await setSessionCookie(token);

    const permissions = await getEffectivePermissions(user.id, user.role);

    await recordAuditLog({
      userId: user.id,
      action: "LOGIN_SUCCESS",
      targetType: "USER",
      targetId: user.userCode,
      ipAddress: ip,
      metadata: { role: user.role },
    });

    return NextResponse.json({
      user: {
        id: user.id,
        userCode: user.userCode,
        username: user.username,
        fullName: user.fullName,
        role: user.role,
        nisNip: user.nisNip,
        mustChangePassword: user.mustChangePassword,
        permissions,
      },
    });
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat memproses login." },
      { status: 500 }
    );
  }
}
