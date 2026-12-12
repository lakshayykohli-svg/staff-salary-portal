import fs from "node:fs";
import path from "node:path";
import dotenv from "dotenv";
import bcrypt from "bcryptjs";
import { PrismaClient, Role } from "@prisma/client";

const envLocalPath = path.resolve(process.cwd(), ".env.local");
if (fs.existsSync(envLocalPath)) {
  dotenv.config({ path: envLocalPath });
}
dotenv.config();

const prisma = new PrismaClient();

const DEFAULT_OUTLETS = [
  "Pitampura",
  "Paschim Vihar",
  "Gurugram",
  "Faridabad",
] as const;

async function main() {
  for (const outletName of DEFAULT_OUTLETS) {
    await prisma.outlet.upsert({
      where: { name: outletName },
      update: {},
      create: { name: outletName },
    });
  }

  const masterName = process.env.MASTER_NAME?.trim() || "Master Admin";
  const masterUsername = (process.env.MASTER_USERNAME?.trim() || "admin").toLowerCase();
  const masterPassword = process.env.MASTER_PASSWORD;

  if (!masterPassword) {
    throw new Error("MASTER_PASSWORD is required in environment variables to seed Master user.");
  }

  const passwordHash = await bcrypt.hash(masterPassword, 12);

  await prisma.user.upsert({
    where: { username: masterUsername },
    update: {
      name: masterName,
      passwordHash,
      role: Role.MASTER,
      isActive: true,
    },
    create: {
      name: masterName,
      username: masterUsername,
      passwordHash,
      role: Role.MASTER,
      isActive: true,
    },
  });

  console.log(`Seeded ${DEFAULT_OUTLETS.length} outlets and MASTER user '${masterUsername}'.`);
}

main()
  .catch((error) => {
    console.error("Seed error:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
