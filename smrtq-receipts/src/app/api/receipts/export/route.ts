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
  const dateFrom = searchParams.get("dateFrom");
  const dateTo = searchParams.get("dateTo");
  const businessEntityId = searchParams.get("businessEntityId");
  const categoryId = searchParams.get("categoryId");

  const where: Prisma.ReceiptWhereInput = {
    status: { in: ["COMPLETED", "NEEDS_REVIEW"] },
  };

  if (dateFrom || dateTo) {
    where.receiptDate = {};
    if (dateFrom) where.receiptDate.gte = new Date(dateFrom);
    if (dateTo) where.receiptDate.lte = new Date(dateTo);
  }
  if (businessEntityId) where.businessEntityId = businessEntityId;
  if (categoryId) where.categoryId = categoryId;

  const receipts = await prisma.receipt.findMany({
    where,
    include: {
      category: { select: { name: true } },
      businessEntity: { select: { name: true } },
    },
    orderBy: { receiptDate: "asc" },
  });

  // Build CSV
  const headers = [
    "Date",
    "Vendor",
    "Description",
    "Category",
    "Business Entity",
    "Subtotal",
    "HST/GST",
    "HST/GST Rate",
    "PST",
    "PST Rate",
    "QST",
    "QST Rate",
    "Tip",
    "Total",
    "Currency",
    "Payment Method",
    "Source",
    "Status",
    "Notes",
    "AI Notes",
    "Confidence",
    "Flagged",
  ];

  const rows = receipts.map((r) => [
    r.receiptDate ? r.receiptDate.toISOString().split("T")[0] : "",
    escapeCsvField(r.vendorName || ""),
    escapeCsvField(r.description || ""),
    escapeCsvField(r.category?.name || ""),
    escapeCsvField(r.businessEntity?.name || ""),
    r.subtotal?.toString() || "",
    r.hstGst?.toString() || "",
    r.hstGstRate?.toString() || "",
    r.pst?.toString() || "",
    r.pstRate?.toString() || "",
    r.qst?.toString() || "",
    r.qstRate?.toString() || "",
    r.tip?.toString() || "",
    r.total?.toString() || "",
    r.currency,
    r.paymentMethod,
    r.source,
    r.status,
    escapeCsvField(r.notes || ""),
    escapeCsvField(r.aiNotes || ""),
    r.confidence?.toString() || "",
    r.flagged ? "Yes" : "No",
  ]);

  const csv =
    headers.join(",") +
    "\n" +
    rows.map((row) => row.join(",")).join("\n");

  const now = new Date().toISOString().split("T")[0];
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="smrtq-receipts-${now}.csv"`,
    },
  });
}

function escapeCsvField(value: string): string {
  if (value.includes(",") || value.includes('"') || value.includes("\n")) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}
