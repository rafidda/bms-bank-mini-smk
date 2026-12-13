import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const { user, error } = await getSessionUser();
  if (!user) {
    return NextResponse.json(
      { user: null, error: error?.message },
      { status: error?.status ?? 401 }
    );
  }

  // Hanya Guru & Teller yang menerima info tanggal operasional (Admin Chinese Wall)
  let openBusinessDay = null;
  if (user.role !== "ADMIN") {
    const day = await prisma.businessDay.findFirst({
      where: { status: "OPEN" },
      orderBy: { businessDate: "desc" },
      select: { id: true, businessDate: true, status: true },
    });
    openBusinessDay = day;
  }

  return NextResponse.json({ user, openBusinessDay });
}
