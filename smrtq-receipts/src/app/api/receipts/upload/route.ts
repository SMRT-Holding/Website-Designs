import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { uploadReceiptImage } from "@/lib/supabase";
import { processReceiptFromBuffer } from "@/lib/receipt-processor";
import { generateId } from "@/lib/utils";

export async function POST(request: NextRequest) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    // Validate file type
    if (!file.type.startsWith("image/")) {
      return NextResponse.json(
        { error: "File must be an image" },
        { status: 400 }
      );
    }

    // Validate file size (10MB max)
    if (file.size > 10 * 1024 * 1024) {
      return NextResponse.json(
        { error: "File size must be under 10MB" },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const ext = file.type.split("/")[1] || "jpg";
    const fileName = `${generateId()}.${ext}`;

    // Upload to storage
    const { url: imageUrl, path: storagePath } = await uploadReceiptImage(
      buffer,
      fileName
    );

    // Create receipt record
    const receipt = await prisma.receipt.create({
      data: {
        status: "PROCESSING",
        imageUrl,
        storagePath,
        source: "manual",
      },
    });

    // Process with AI
    try {
      const extracted = await processReceiptFromBuffer(buffer, file.type);

      // Match category
      let categoryId: string | null = null;
      if (extracted.suggestedCategory) {
        const category = await prisma.category.findFirst({
          where: {
            name: { equals: extracted.suggestedCategory, mode: "insensitive" },
          },
        });
        categoryId = category?.id ?? null;
      }

      // Match business entity
      let businessEntityId: string | null = null;
      if (extracted.suggestedBusinessEntity) {
        const entity = await prisma.businessEntity.findFirst({
          where: {
            name: {
              equals: extracted.suggestedBusinessEntity,
              mode: "insensitive",
            },
          },
        });
        businessEntityId = entity?.id ?? null;
      }

      const updated = await prisma.receipt.update({
        where: { id: receipt.id },
        data: {
          status: extracted.confidence >= 0.7 ? "COMPLETED" : "NEEDS_REVIEW",
          vendorName: extracted.vendorName,
          vendorAddress: extracted.vendorAddress,
          receiptDate: extracted.receiptDate
            ? new Date(extracted.receiptDate)
            : null,
          description: extracted.description,
          location: extracted.location,
          country: extracted.country,
          isCanadian: extracted.isCanadian,
          subtotal: extracted.subtotal,
          hstGst: extracted.hstGst,
          hstGstRate: extracted.hstGstRate,
          pst: extracted.pst,
          pstRate: extracted.pstRate,
          qst: extracted.qst,
          qstRate: extracted.qstRate,
          foreignTax: extracted.foreignTax,
          foreignTaxRate: extracted.foreignTaxRate,
          tip: extracted.tip,
          total: extracted.total,
          currency: extracted.currency,
          paymentMethod: extracted.paymentMethod,
          categoryId,
          businessEntityId,
          lineItems: extracted.lineItems ?? undefined,
          rawExtraction: extracted as unknown as Record<string, unknown>,
          confidence: extracted.confidence,
          aiNotes: extracted.notes,
        },
        include: {
          category: true,
          businessEntity: true,
        },
      });

      return NextResponse.json(updated);
    } catch (processingError) {
      const errMsg =
        processingError instanceof Error
          ? processingError.message
          : "Unknown error";
      const failed = await prisma.receipt.update({
        where: { id: receipt.id },
        data: {
          status: "FAILED",
          processingError: errMsg,
        },
      });
      return NextResponse.json(failed, { status: 200 });
    }
  } catch (error) {
    console.error("Upload error:", error);
    return NextResponse.json(
      { error: "Upload failed" },
      { status: 500 }
    );
  }
}
