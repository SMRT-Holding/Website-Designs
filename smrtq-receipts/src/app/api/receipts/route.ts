import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import type { Prisma } from "@prisma/client";

export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const page = parseInt(searchParams.get("page") || "1");
  const limit = parseInt(searchParams.get("limit") || "20");
  const status = searchParams.get("status");
  const categoryId = searchParams.get("categoryId");
  const businessEntityId = searchParams.get("businessEntityId");
  const source = searchParams.get("source");
  const dateFrom = searchParams.get("dateFrom");
  const dateTo = searchParams.get("dateTo");
  const search = searchParams.get("search");
  const flagged = searchParams.get("flagged");

  const where: Prisma.ReceiptWhereInput = {};

  if (status) where.status = status as Prisma.EnumReceiptStatusFilter;
  if (categoryId) where.categoryId = categoryId;
  if (businessEntityId) where.businessEntityId = businessEntityId;
  if (source) where.source = source;
  if (flagged === "true") where.flagged = true;

  if (dateFrom || dateTo) {
    where.receiptDate = {};
    if (dateFrom) where.receiptDate.gte = new Date(dateFrom);
    if (dateTo) where.receiptDate.lte = new Date(dateTo);
  }

  if (search) {
    where.OR = [
      { vendorName: { contains: search, mode: "insensitive" } },
      { description: { contains: search, mode: "insensitive" } },
      { location: { contains: search, mode: "insensitive" } },
      { notes: { contains: search, mode: "insensitive" } },
    ];
  }

  const [receipts, total] = await Promise.all([
    prisma.receipt.findMany({
      where,
      include: {
        category: { select: { id: true, name: true } },
        businessEntity: { select: { id: true, name: true, shortName: true } },
      },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.receipt.count({ where }),
  ]);

  return NextResponse.json({
    receipts,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  });
}
