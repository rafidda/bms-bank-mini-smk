import { NextResponse } from "next/server";
import { clearSessionCookie, getSessionUser } from "@/lib/auth";
import { getClientIp, recordAuditLog } from "@/lib/audit";

export async function POST(request: Request) {
  const { user } = await getSessionUser();
  if (user) {
    await recordAuditLog({
      userId: user.id,
      action: "LOGOUT",
      targetType: "USER",
      targetId: user.userCode,
      ipAddress: getClientIp(request),
    });
  }
  await clearSessionCookie();
  return NextResponse.json({ ok: true });
}
