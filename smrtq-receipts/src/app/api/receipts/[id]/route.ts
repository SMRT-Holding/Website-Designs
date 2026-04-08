import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { deleteReceiptImage } from "@/lib/supabase";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;

  const receipt = await prisma.receipt.findUnique({
    where: { id },
    include: {
      category: true,
      businessEntity: true,
    },
  });

  if (!receipt) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json(receipt);
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const body = await request.json();

  // Convert date string to Date object if present
  if (body.receiptDate && typeof body.receiptDate === "string") {
    body.receiptDate = new Date(body.receiptDate);
  }

  // Convert numeric strings to numbers
  const numericFields = [
    "subtotal", "hstGst", "hstGstRate", "pst", "pstRate",
    "qst", "qstRate", "foreignTax", "foreignTaxRate",
    "tip", "total", "confidence",
  ];
  for (const field of numericFields) {
    if (body[field] !== undefined && body[field] !== null && body[field] !== "") {
      body[field] = parseFloat(body[field]);
    } else if (body[field] === "") {
      body[field] = null;
    }
  }

  const receipt = await prisma.receipt.update({
    where: { id },
    data: body,
    include: {
      category: true,
      businessEntity: true,
    },
  });

  return NextResponse.json(receipt);
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;

  const receipt = await prisma.receipt.findUnique({ where: { id } });
  if (!receipt) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  // Delete from storage
  try {
    await deleteReceiptImage(receipt.storagePath);
  } catch {
    // Continue even if storage delete fails
  }

  await prisma.receipt.delete({ where: { id } });

  return NextResponse.json({ ok: true });
}
