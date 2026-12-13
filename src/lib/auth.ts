import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { UserRole } from "@prisma/client";
import { prisma } from "./prisma";

const COOKIE_NAME = "bms_session";

function getJwtSecret(): Uint8Array {
  const secret =
    process.env.JWT_SECRET ||
    "bms-smk-islamiyah-fallback-secret-key-2026-mppl";
  return new TextEncoder().encode(secret);
}

export interface SessionUser {
  id: number;
  userCode: string;
  username: string;
  fullName: string;
  role: UserRole;
  nisNip: string | null;
  mustChangePassword: boolean;
  permissions: string[];
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(
  password: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function createSessionToken(userId: number, role: UserRole) {
  return new SignJWT({ sub: String(userId), role })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("12h")
    .sign(getJwtSecret());
}

export async function setSessionCookie(token: string) {
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 12,
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAME);
}

export function isPermissionAllowedForRoleBoundary(
  role: UserRole,
  code: string
): boolean {
  if (code === "common.user_guide" || code === "common.backup_create") {
    return true;
  }
  if (code === "recovery.restore") {
    return role === "ADMIN" || role === "GURU_PEMBINA";
  }
  if (code.startsWith("admin.")) return role === "ADMIN";
  if (code.startsWith("guru.")) return role === "GURU_PEMBINA";
  if (code.startsWith("teller.")) return role === "SISWA_TELLER";
  return false;
}

export async function getEffectivePermissions(
  userId: number,
  role: UserRole
): Promise<string[]> {
  const [rolePerms, overrides] = await Promise.all([
    prisma.rolePermission.findMany({
      where: { role },
      include: { permission: true },
    }),
    prisma.userPermissionOverride.findMany({
      where: { userId },
      include: { permission: true },
    }),
  ]);

  const map = new Map<string, boolean>();
  for (const rp of rolePerms) {
    if (isPermissionAllowedForRoleBoundary(role, rp.permission.code)) {
      map.set(rp.permission.code, rp.isAllowed);
    }
  }
  for (const ov of overrides) {
    if (isPermissionAllowedForRoleBoundary(role, ov.permission.code)) {
      map.set(ov.permission.code, ov.isAllowed);
    }
  }

  return Array.from(map.entries())
    .filter(([, allowed]) => allowed)
    .map(([code]) => code);
}

export function checkAccountValidity(user: {
  isActive: boolean;
  validFrom: Date | null;
  validUntil: Date | null;
}): { ok: true } | { ok: false; reason: string; code: string } {
  if (!user.isActive) {
    return {
      ok: false,
      code: "ACCOUNT_INACTIVE",
      reason:
        "Akun Anda berstatus non-aktif. Silakan hubungi Administrator Bank Mini.",
    };
  }
  const now = new Date();
  if (user.validFrom && now < user.validFrom) {
    return {
      ok: false,
      code: "ACCOUNT_NOT_YET_ACTIVE",
      reason: `Masa aktif akun Anda baru dimulai pada ${user.validFrom.toLocaleDateString("id-ID")}.`,
    };
  }
  if (user.validUntil && now > user.validUntil) {
    return {
      ok: false,
      code: "ACCOUNT_EXPIRED",
      reason: `Masa aktif akun Anda telah berakhir pada ${user.validUntil.toLocaleDateString("id-ID")}. Silakan hubungi Administrator Bank Mini.`,
    };
  }
  return { ok: true };
}

export async function getSessionUser(): Promise<
  | { user: SessionUser; error?: undefined }
  | { user: null; error?: { status: number; message: string; code: string } }
> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (!token) return { user: null };

  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    const userId = Number(payload.sub);
    if (!userId || Number.isNaN(userId)) return { user: null };

    const dbUser = await prisma.user.findUnique({ where: { id: userId } });
    if (!dbUser) return { user: null };

    const validity = checkAccountValidity(dbUser);
    if (!validity.ok) {
      return {
        user: null,
        error: { status: 403, message: validity.reason, code: validity.code },
      };
    }

    const permissions = await getEffectivePermissions(dbUser.id, dbUser.role);
    return {
      user: {
        id: dbUser.id,
        userCode: dbUser.userCode,
        username: dbUser.username,
        fullName: dbUser.fullName,
        role: dbUser.role,
        nisNip: dbUser.nisNip,
        mustChangePassword: dbUser.mustChangePassword,
        permissions,
      },
    };
  } catch (err) {
    console.error("getSessionUser error:", err);
    return { user: null };
  }
}

export async function requireApiAuth(options?: {
  roles?: UserRole[];
  permission?: string;
}): Promise<
  | { user: SessionUser; response?: undefined }
  | { user: null; response: NextResponse }
> {
  const { user, error } = await getSessionUser();
  if (!user) {
    return {
      user: null,
      response: NextResponse.json(
        {
          error: error?.message ?? "Sesi tidak valid. Silakan login kembali.",
          code: error?.code ?? "UNAUTHORIZED",
        },
        { status: error?.status ?? 401 }
      ),
    };
  }

  if (options?.roles && !options.roles.includes(user.role)) {
    return {
      user: null,
      response: NextResponse.json(
        {
          error:
            "Akses ditolak (403 Forbidden). Peran Anda tidak berwenang mengakses layanan ini.",
          code: "FORBIDDEN_ROLE",
        },
        { status: 403 }
      ),
    };
  }

  if (options?.permission && !user.permissions.includes(options.permission)) {
    return {
      user: null,
      response: NextResponse.json(
        {
          error:
            "Akses menu/fitur ini sedang dinonaktifkan untuk akun Anda oleh Administrator.",
          code: "FORBIDDEN_PERMISSION",
        },
        { status: 403 }
      ),
    };
  }

  return { user };
}
