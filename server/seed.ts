import { PrismaClient, Role } from "@prisma/client";
import bcrypt from "bcrypt";

const prisma = new PrismaClient();

async function main() {
  const ownerEmail = "owner@shoestore.local";
  const existing = await prisma.user.findUnique({ where: { email: ownerEmail } });

  if (!existing) {
    const passwordHash = await bcrypt.hash("ChangeMe123!", 12);
    await prisma.user.create({
      data: {
        name: "Store Owner",
        email: ownerEmail,
        passwordHash,
        role: Role.OWNER,
      },
    });
    console.log(`Created owner account: ${ownerEmail} / ChangeMe123! (change immediately)`);
  }

  const brands = ["Bata", "Nike", "Adidas", "Puma", "Woodland", "Liberty"];
  for (const name of brands) {
    await prisma.brand.upsert({ where: { name }, update: {}, create: { name } });
  }

  const categories = ["Formal Shoes", "Casual Shoes", "Sports Shoes", "Sandals", "Slippers", "Boots"];
  for (const name of categories) {
    await prisma.category.upsert({ where: { name }, update: {}, create: { name } });
  }

  console.log("Seed complete.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
