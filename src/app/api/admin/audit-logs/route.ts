import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";

export async function GET(request: Request) {
  const auth = await requireApiAuth({
    roles: ["ADMIN"],
    permission: "admin.audit_logs",
  });
  if (!auth.user) return auth.response;

  const { searchParams } = new URL(request.url);
  const action = searchParams.get("action") || undefined;
  const limit = Math.min(Number(searchParams.get("limit") || 100), 250);

  const logs = await prisma.auditLog.findMany({
    where: action ? { action } : undefined,
    orderBy: { createdAt: "desc" },
    take: limit,
    include: {
      user: { select: { userCode: true, username: true, fullName: true, role: true } },
    },
  });

  return NextResponse.json({ logs });
}
