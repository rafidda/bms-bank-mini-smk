import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth";
import { BankingError, processReversalDecision } from "@/lib/accounting";
import { getClientIp, recordAuditLog } from "@/lib/audit";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth({
    roles: ["GURU_PEMBINA"],
    permission: "guru.reversals",
  });
  if (!auth.user) return auth.response;

  try {
    const { id } = await context.params;
    const body = await request.json();
    const decision = body.decision as "APPROVED" | "REJECTED";
    const reviewNotes = String(body.reviewNotes ?? "");

    if (decision !== "APPROVED" && decision !== "REJECTED") {
      return NextResponse.json({ error: "Keputusan harus APPROVED atau REJECTED." }, { status: 400 });
    }

    const updated = await processReversalDecision({
      requestId: Number(id),
      decision,
      reviewNotes,
      reviewedById: auth.user.id,
    });

    await recordAuditLog({
      userId: auth.user.id,
      action: decision === "APPROVED" ? "REVERSAL_APPROVED" : "REVERSAL_REJECTED",
      targetType: "REVERSAL_REQUEST",
      targetId: updated.requestCode,
      ipAddress: getClientIp(request),
      metadata: { decision, isPostClosing: updated.isPostClosing },
    });

    return NextResponse.json({ request: updated });
  } catch (err) {
    if (err instanceof BankingError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
    }
    console.error("Reversal decision error:", err);
    return NextResponse.json({ error: "Gagal memproses keputusan jurnal balik." }, { status: 500 });
  }
}
