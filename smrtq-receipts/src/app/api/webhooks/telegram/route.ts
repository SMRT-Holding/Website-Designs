import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { uploadReceiptImage } from "@/lib/supabase";
import { processReceiptFromBuffer } from "@/lib/receipt-processor";
import {
  isAllowedChat,
  getFileUrl,
  downloadFile,
  sendMessage,
  type TelegramUpdate,
} from "@/lib/telegram";
import { generateId } from "@/lib/utils";

export async function POST(request: NextRequest) {
  try {
    // Verify webhook secret if configured
    const secret = request.headers.get("X-Telegram-Bot-Api-Secret-Token");
    const expectedSecret = process.env.TELEGRAM_WEBHOOK_SECRET;
    if (expectedSecret && secret !== expectedSecret) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const update: TelegramUpdate = await request.json();
    const message = update.message;

    if (!message) {
      return NextResponse.json({ ok: true });
    }

    const chatId = message.chat.id;

    // Verify allowed chat
    if (!isAllowedChat(chatId)) {
      await sendMessage(chatId, "⛔ Unauthorized. This bot is private.");
      return NextResponse.json({ ok: true });
    }

    // Handle /start command
    if (message.text === "/start") {
      await sendMessage(
        chatId,
        "<b>SMRTQ Receipt Intelligence</b>\n\n" +
          "Send me a photo of a receipt and I'll extract all the details.\n\n" +
          "Commands:\n" +
          "/start - Show this message\n" +
          "/status - Check processing status"
      );
      return NextResponse.json({ ok: true });
    }

    // Handle /status command
    if (message.text === "/status") {
      const pending = await prisma.receipt.count({
        where: { status: "PENDING", telegramChatId: String(chatId) },
      });
      const processing = await prisma.receipt.count({
        where: { status: "PROCESSING", telegramChatId: String(chatId) },
      });
      await sendMessage(
        chatId,
        `📊 <b>Status</b>\nPending: ${pending}\nProcessing: ${processing}`
      );
      return NextResponse.json({ ok: true });
    }

    // Handle photo messages
    if (!message.photo && !message.document) {
      await sendMessage(
        chatId,
        "📸 Please send a <b>photo</b> of a receipt to get started."
      );
      return NextResponse.json({ ok: true });
    }

    // Get the file ID (largest photo or document)
    let fileId: string;
    let fileName: string;

    if (message.photo) {
      // Photos come in multiple sizes — use the largest
      const largest = message.photo[message.photo.length - 1];
      fileId = largest.file_id;
      fileName = `${generateId()}.jpg`;
    } else if (message.document) {
      const mime = message.document.mime_type || "";
      if (!mime.startsWith("image/")) {
        await sendMessage(chatId, "❌ Please send an image file.");
        return NextResponse.json({ ok: true });
      }
      fileId = message.document.file_id;
      fileName =
        message.document.file_name || `${generateId()}.${mime.split("/")[1]}`;
    } else {
      return NextResponse.json({ ok: true });
    }

    // Acknowledge receipt
    await sendMessage(chatId, "⏳ Receipt received! Processing...");

    // Download from Telegram
    const fileUrl = await getFileUrl(fileId);
    const imageBuffer = await downloadFile(fileUrl);

    // Upload to Supabase Storage
    const { url: imageUrl, path: storagePath } = await uploadReceiptImage(
      imageBuffer,
      fileName
    );

    // Create receipt record
    const receipt = await prisma.receipt.create({
      data: {
        status: "PROCESSING",
        imageUrl,
        storagePath,
        source: "telegram",
        telegramMessageId: message.message_id,
        telegramChatId: String(chatId),
      },
    });

    // Process with AI
    try {
      const extracted = await processReceiptFromBuffer(imageBuffer);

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

      // Update receipt with extracted data
      await prisma.receipt.update({
        where: { id: receipt.id },
        data: {
          status: extracted.confidence >= 0.7 ? "COMPLETED" : "NEEDS_REVIEW",
          vendorName: extracted.vendorName,
          vendorAddress: extracted.vendorAddress,
          receiptDate: extracted.receiptDate
            ? new Date(extracted.receiptDate)
            : null,
          description: extracted.description,
          subtotal: extracted.subtotal,
          hstGst: extracted.hstGst,
          hstGstRate: extracted.hstGstRate,
          pst: extracted.pst,
          pstRate: extracted.pstRate,
          qst: extracted.qst,
          qstRate: extracted.qstRate,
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
      });

      // Send summary back to Telegram
      const summary = formatReceiptSummary(extracted);
      await sendMessage(chatId, summary);
    } catch (processingError) {
      const errMsg =
        processingError instanceof Error
          ? processingError.message
          : "Unknown error";
      await prisma.receipt.update({
        where: { id: receipt.id },
        data: {
          status: "FAILED",
          processingError: errMsg,
        },
      });
      await sendMessage(
        chatId,
        `❌ Failed to process receipt: ${errMsg}\n\nThe image has been saved. You can retry from the web dashboard.`
      );
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Telegram webhook error:", error);
    return NextResponse.json({ ok: true }); // Always return 200 to Telegram
  }
}

function formatReceiptSummary(data: {
  vendorName?: string | null;
  receiptDate?: string | null;
  subtotal?: number | null;
  hstGst?: number | null;
  qst?: number | null;
  tip?: number | null;
  total?: number | null;
  paymentMethod?: string | null;
  suggestedCategory?: string | null;
  confidence?: number;
  notes?: string | null;
}): string {
  const lines = ["✅ <b>Receipt Processed</b>\n"];

  if (data.vendorName) lines.push(`🏪 <b>${data.vendorName}</b>`);
  if (data.receiptDate) lines.push(`📅 ${data.receiptDate}`);
  if (data.subtotal != null) lines.push(`💰 Subtotal: $${data.subtotal.toFixed(2)}`);
  if (data.hstGst != null) lines.push(`🏛️ HST/GST: $${data.hstGst.toFixed(2)}`);
  if (data.qst != null) lines.push(`🏛️ QST: $${data.qst.toFixed(2)}`);
  if (data.tip != null && data.tip > 0) lines.push(`💵 Tip: $${data.tip.toFixed(2)}`);
  if (data.total != null) lines.push(`\n<b>Total: $${data.total.toFixed(2)}</b>`);
  if (data.paymentMethod && data.paymentMethod !== "UNKNOWN") {
    lines.push(`💳 ${data.paymentMethod.replace(/_/g, " ")}`);
  }
  if (data.suggestedCategory) lines.push(`📁 ${data.suggestedCategory}`);
  if (data.confidence != null) {
    const pct = Math.round(data.confidence * 100);
    lines.push(`\n🎯 Confidence: ${pct}%`);
  }
  if (data.notes) lines.push(`\n📝 ${data.notes}`);

  return lines.join("\n");
}
