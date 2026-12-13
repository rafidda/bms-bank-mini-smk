import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const newPass = process.argv[2] || "Admin123!";
  const admin = await prisma.user.findFirst({
    where: { role: "ADMIN" },
    orderBy: { id: "asc" },
  });

  if (!admin) {
    console.error("Tidak ditemukan akun Administrator di database.");
    process.exit(1);
  }

  const hash = await bcrypt.hash(newPass, 10);
  await prisma.user.update({
    where: { id: admin.id },
    data: {
      passwordHash: hash,
      isActive: true,
      mustChangePassword: false,
      validUntil: null,
    },
  });

  await prisma.auditLog.create({
    data: {
      userId: admin.id,
      action: "ADMIN_BREAK_GLASS_RESET",
      targetType: "USER",
      targetId: admin.userCode,
      metadataJson: JSON.stringify({
        method: "CLI_SCRIPT",
        username: admin.username,
        note: "Pemulihan darurat Administrator melalui server CLI",
      }),
    },
  });

  console.log(
    `[OK] Password Administrator (${admin.username} / ${admin.userCode}) berhasil dipulihkan.`
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
