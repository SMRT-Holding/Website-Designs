import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  // Seed business entities
  await prisma.businessEntity.upsert({
    where: { name: "SMRTQ Solutions Inc." },
    update: {},
    create: {
      name: "SMRTQ Solutions Inc.",
      shortName: "SMRTQ",
    },
  });

  await prisma.businessEntity.upsert({
    where: { name: "KAS Innovations Ltd." },
    update: {},
    create: {
      name: "KAS Innovations Ltd.",
      shortName: "KAS",
    },
  });

  // Seed categories
  const categories = [
    { name: "Meals & Entertainment", taxCode: "M&E" },
    { name: "Travel & Transportation", taxCode: "TRAVEL" },
    { name: "Office Supplies", taxCode: "OFFICE" },
    { name: "Software & Subscriptions", taxCode: "SOFTWARE" },
    { name: "Professional Services", taxCode: "PROF" },
    { name: "Equipment", taxCode: "EQUIP" },
    { name: "Fuel & Auto", taxCode: "AUTO" },
    { name: "Telecommunications", taxCode: "TELECOM" },
    { name: "Marketing & Advertising", taxCode: "MKTG" },
    { name: "Shipping & Postage", taxCode: "SHIP" },
    { name: "Bank & Finance Fees", taxCode: "BANK" },
    { name: "Utilities", taxCode: "UTIL" },
    { name: "Rent & Facilities", taxCode: "RENT" },
    { name: "Insurance", taxCode: "INS" },
    { name: "Training & Education", taxCode: "TRAIN" },
    { name: "Other", taxCode: "OTHER" },
  ];

  for (const cat of categories) {
    await prisma.category.upsert({
      where: { name: cat.name },
      update: { taxCode: cat.taxCode },
      create: {
        name: cat.name,
        taxCode: cat.taxCode,
      },
    });
  }

  console.log("Seed completed successfully");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
