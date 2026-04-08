import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import type { Prisma } from "@prisma/client";
import ExcelJS from "exceljs";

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

  // Build Excel workbook
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "SMRTQ Receipt Intelligence";
  workbook.created = new Date();

  const sheet = workbook.addWorksheet("Receipts", {
    views: [{ state: "frozen", ySplit: 1 }],
  });

  // Define columns
  sheet.columns = [
    { header: "Date", key: "date", width: 14 },
    { header: "Vendor", key: "vendor", width: 28 },
    { header: "Description", key: "description", width: 32 },
    { header: "Location", key: "location", width: 30 },
    { header: "Country", key: "country", width: 16 },
    { header: "Canadian?", key: "isCanadian", width: 12 },
    { header: "Category", key: "category", width: 24 },
    { header: "Business Entity", key: "entity", width: 22 },
    { header: "Subtotal", key: "subtotal", width: 12 },
    { header: "HST/GST", key: "hstGst", width: 12 },
    { header: "HST/GST Rate", key: "hstGstRate", width: 14 },
    { header: "PST", key: "pst", width: 12 },
    { header: "PST Rate", key: "pstRate", width: 12 },
    { header: "QST", key: "qst", width: 12 },
    { header: "QST Rate", key: "qstRate", width: 12 },
    { header: "Foreign Tax", key: "foreignTax", width: 14 },
    { header: "Foreign Tax Rate", key: "foreignTaxRate", width: 16 },
    { header: "Tip", key: "tip", width: 10 },
    { header: "Total", key: "total", width: 12 },
    { header: "Currency", key: "currency", width: 10 },
    { header: "Payment Method", key: "paymentMethod", width: 16 },
    { header: "Source", key: "source", width: 12 },
    { header: "Status", key: "status", width: 14 },
    { header: "Notes", key: "notes", width: 30 },
    { header: "AI Notes", key: "aiNotes", width: 30 },
    { header: "Confidence", key: "confidence", width: 12 },
    { header: "Flagged", key: "flagged", width: 10 },
  ];

  // Style header row
  const headerRow = sheet.getRow(1);
  headerRow.font = { bold: true, size: 11 };
  headerRow.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF1C1917" },
  };
  headerRow.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 11 };
  headerRow.alignment = { vertical: "middle" };
  headerRow.height = 24;

  // Add data rows
  for (const r of receipts) {
    const row = sheet.addRow({
      date: r.receiptDate ? r.receiptDate.toISOString().split("T")[0] : "",
      vendor: r.vendorName || "",
      description: r.description || "",
      location: r.location || "",
      country: r.country || "",
      isCanadian: r.isCanadian ? "Yes" : "No",
      category: r.category?.name || "",
      entity: r.businessEntity?.name || "",
      subtotal: r.subtotal ? Number(r.subtotal) : null,
      hstGst: r.hstGst ? Number(r.hstGst) : null,
      hstGstRate: r.hstGstRate ? Number(r.hstGstRate) : null,
      pst: r.pst ? Number(r.pst) : null,
      pstRate: r.pstRate ? Number(r.pstRate) : null,
      qst: r.qst ? Number(r.qst) : null,
      qstRate: r.qstRate ? Number(r.qstRate) : null,
      foreignTax: r.foreignTax ? Number(r.foreignTax) : null,
      foreignTaxRate: r.foreignTaxRate ? Number(r.foreignTaxRate) : null,
      tip: r.tip ? Number(r.tip) : null,
      total: r.total ? Number(r.total) : null,
      currency: r.currency,
      paymentMethod: r.paymentMethod,
      source: r.source,
      status: r.status,
      notes: r.notes || "",
      aiNotes: r.aiNotes || "",
      confidence: r.confidence ? Number(r.confidence) : null,
      flagged: r.flagged ? "Yes" : "No",
    });

    // Format currency cells
    const currencyCols = ["subtotal", "hstGst", "pst", "qst", "foreignTax", "tip", "total"];
    for (const col of currencyCols) {
      const cell = row.getCell(col);
      if (cell.value != null) {
        cell.numFmt = "$#,##0.00";
      }
    }

    // Format percentage cells
    const pctCols = ["hstGstRate", "pstRate", "qstRate", "foreignTaxRate"];
    for (const col of pctCols) {
      const cell = row.getCell(col);
      if (cell.value != null) {
        cell.numFmt = "0.00%";
      }
    }

    // Highlight non-Canadian rows in light yellow
    if (!r.isCanadian) {
      row.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFFFFDE7" },
      };
    }
  }

  // Auto-filter
  sheet.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: receipts.length + 1, column: sheet.columns.length },
  };

  // Generate buffer
  const buffer = await workbook.xlsx.writeBuffer();

  const now = new Date().toISOString().split("T")[0];
  return new NextResponse(buffer as ArrayBuffer, {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="smrtq-receipts-${now}.xlsx"`,
    },
  });
}
