import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";

export async function GET() {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [
    totalReceipts,
    pendingReview,
    totalSpendResult,
    hstGstResult,
    receiptsByCategory,
    receiptsByEntity,
    receiptsByMonth,
    recentReceipts,
  ] = await Promise.all([
    prisma.receipt.count(),
    prisma.receipt.count({ where: { status: "NEEDS_REVIEW" } }),
    prisma.receipt.aggregate({
      _sum: { total: true },
      where: { status: { in: ["COMPLETED", "NEEDS_REVIEW"] } },
    }),
    prisma.receipt.aggregate({
      _sum: { hstGst: true },
      where: { status: { in: ["COMPLETED", "NEEDS_REVIEW"] } },
    }),
    prisma.$queryRaw`
      SELECT c.name, COUNT(r.id)::int as count, COALESCE(SUM(r.total), 0)::float as total
      FROM "Receipt" r
      JOIN "Category" c ON r."categoryId" = c.id
      WHERE r.status IN ('COMPLETED', 'NEEDS_REVIEW')
      GROUP BY c.name
      ORDER BY total DESC
    ` as Promise<{ name: string; count: number; total: number }[]>,
    prisma.$queryRaw`
      SELECT be.name, COUNT(r.id)::int as count, COALESCE(SUM(r.total), 0)::float as total
      FROM "Receipt" r
      JOIN "BusinessEntity" be ON r."businessEntityId" = be.id
      WHERE r.status IN ('COMPLETED', 'NEEDS_REVIEW')
      GROUP BY be.name
      ORDER BY total DESC
    ` as Promise<{ name: string; count: number; total: number }[]>,
    prisma.$queryRaw`
      SELECT TO_CHAR(r."receiptDate", 'YYYY-MM') as month,
             COUNT(r.id)::int as count,
             COALESCE(SUM(r.total), 0)::float as total
      FROM "Receipt" r
      WHERE r.status IN ('COMPLETED', 'NEEDS_REVIEW')
        AND r."receiptDate" IS NOT NULL
      GROUP BY TO_CHAR(r."receiptDate", 'YYYY-MM')
      ORDER BY month DESC
      LIMIT 12
    ` as Promise<{ month: string; count: number; total: number }[]>,
    prisma.receipt.findMany({
      select: {
        id: true,
        vendorName: true,
        total: true,
        receiptDate: true,
        status: true,
        imageUrl: true,
        location: true,
        category: { select: { name: true } },
        businessEntity: { select: { name: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
  ]);

  return NextResponse.json({
    totalReceipts,
    pendingReview,
    totalSpend: totalSpendResult._sum.total?.toNumber() ?? 0,
    hstGstCollected: hstGstResult._sum.hstGst?.toNumber() ?? 0,
    receiptsByCategory,
    receiptsByEntity,
    receiptsByMonth,
    recentReceipts: recentReceipts.map((r) => ({
      id: r.id,
      vendorName: r.vendorName,
      total: r.total?.toNumber() ?? null,
      receiptDate: r.receiptDate?.toISOString() ?? null,
      status: r.status,
      categoryName: r.category?.name ?? null,
      entityName: r.businessEntity?.name ?? null,
      location: r.location ?? null,
      imageUrl: r.imageUrl,
    })),
  });
}
