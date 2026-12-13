import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";

export async function GET() {
  const auth = await requireApiAuth({
    roles: ["GURU_PEMBINA"],
    permission: "guru.reversals",
  });
  if (!auth.user) return auth.response;

  const requests = await prisma.reversalRequest.findMany({
    orderBy: [{ status: "asc" }, { requestedAt: "desc" }],
    include: {
      requestedBy: { select: { userCode: true, fullName: true } },
      reviewedBy: { select: { userCode: true, fullName: true } },
      originalTx: {
        include: {
          savingAccount: {
            include: {
              customer: { select: { fullName: true } },
              product: { select: { name: true } },
            },
          },
          journalEntry: {
            include: { lines: { include: { sbbAccount: true } } },
          },
        },
      },
      reversalTx: { select: { txCode: true, businessDate: true, createdAt: true } },
    },
  });

  return NextResponse.json({ requests });
}
