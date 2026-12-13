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
  const page = Math.max(1, Number(searchParams.get("page") || 1));
  const pageSize = Math.min(Math.max(5, Number(searchParams.get("pageSize") || 15)), 100);

  const where = action ? { action } : undefined;

  const [total, logs] = await Promise.all([
    prisma.auditLog.count({ where }),
    prisma.auditLog.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        user: { select: { userCode: true, username: true, fullName: true, role: true } },
      },
    }),
  ]);

  return NextResponse.json({ logs, total, page, pageSize });
}
