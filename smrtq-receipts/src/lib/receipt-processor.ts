import Anthropic from "@anthropic-ai/sdk";
import type { ExtractedReceiptData } from "@/types/receipt";

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

const EXTRACTION_PROMPT = `You are a precise receipt data extraction system for a Canadian business expense tracker.
Analyze this receipt image and extract all relevant financial information.

IMPORTANT CONTEXT:
- The user operates businesses in Ontario, Canada (Mississauga/Oakville area)
- Primary business entities: "SMRTQ Solutions Inc." and "KAS Innovations Ltd."
- HST in Ontario is 13% (combined GST 5% + PST 8%)
- If the receipt is from Quebec, look for QST (9.975%) separately from GST (5%)
- Tips are common on restaurant/meal receipts — extract them separately

CRITICAL — LOCATION & INTERNATIONAL RECEIPT HANDLING:
1. ALWAYS determine the LOCATION where the expense was incurred (city, province/state, country)
2. Look at the vendor address, currency, tax labels, phone numbers, and any other clues to identify the country
3. If the receipt is from CANADA, set "isCanadian": true and populate hstGst/pst/qst fields normally
4. If the receipt is from OUTSIDE CANADA (e.g. USA, Europe, Asia, etc.), you MUST:
   - Set "isCanadian": false
   - Set hstGst, hstGstRate, pst, pstRate, qst, qstRate ALL to null
   - Put any tax paid into "foreignTax" and "foreignTaxRate" instead
   - Even if the receipt shows "HST" or "GST" but is from another country, do NOT put it in the Canadian tax fields
   - The accountant needs to know: foreign tax is NOT claimable as Input Tax Credits (ITC) in Canada

EXTRACTION RULES:
1. Extract the vendor/merchant name exactly as printed
2. Parse the date in ISO format (YYYY-MM-DD)
3. Determine the location: "City, Province/State, Country" (e.g. "Mississauga, ON, Canada" or "Buffalo, NY, United States")
4. Identify subtotal (before tax), each tax component, tip, and total
5. If tax is shown as a single "Tax" line in Ontario, it's likely HST at 13%
6. Determine payment method from card type indicators (Visa, MC, Debit, etc.)
7. Suggest a category from: Meals & Entertainment, Travel & Transportation, Office Supplies, Software & Subscriptions, Professional Services, Equipment, Fuel & Auto, Telecommunications, Marketing & Advertising, Shipping & Postage, Bank & Finance Fees, Utilities, Rent & Facilities, Insurance, Training & Education, Other
8. Suggest which business entity this likely belongs to based on context
9. List individual line items if legible
10. Provide a confidence score (0.0 to 1.0) for the overall extraction quality
11. Add any notes about unclear items, assumptions made, or items needing review

Respond ONLY with valid JSON matching this exact structure:
{
  "vendorName": "string or null",
  "vendorAddress": "string or null",
  "receiptDate": "YYYY-MM-DD or null",
  "description": "brief description of purchase",
  "location": "City, Province/State, Country (e.g. 'Mississauga, ON, Canada' or 'New York, NY, United States')",
  "country": "full country name (e.g. 'Canada', 'United States', 'United Kingdom')",
  "isCanadian": true or false,
  "subtotal": number or null,
  "hstGst": number or null (ONLY if isCanadian is true, otherwise null),
  "hstGstRate": number or null (e.g. 0.13 for 13%, ONLY if isCanadian is true),
  "pst": number or null (ONLY if isCanadian is true),
  "pstRate": number or null (ONLY if isCanadian is true),
  "qst": number or null (ONLY if isCanadian is true and Quebec),
  "qstRate": number or null (ONLY if isCanadian is true and Quebec),
  "foreignTax": number or null (ONLY if isCanadian is false — any tax paid outside Canada),
  "foreignTaxRate": number or null (ONLY if isCanadian is false),
  "tip": number or null,
  "total": number or null,
  "currency": "CAD" | "USD" | "OTHER",
  "paymentMethod": "CASH" | "CREDIT_CARD" | "DEBIT_CARD" | "E_TRANSFER" | "CHEQUE" | "OTHER" | "UNKNOWN",
  "suggestedCategory": "string or null",
  "suggestedBusinessEntity": "SMRTQ Solutions Inc." | "KAS Innovations Ltd." | null,
  "lineItems": [{"description": "string", "quantity": number or null, "unitPrice": number or null, "amount": number}] or null,
  "confidence": number (0.0 to 1.0),
  "notes": "string or null"
}`;

export async function extractReceiptData(
  imageUrl: string
): Promise<ExtractedReceiptData> {
  // Fetch image and convert to base64 if it's a URL
  let imageSource:
    | { type: "url"; url: string }
    | { type: "base64"; media_type: string; data: string };

  if (imageUrl.startsWith("data:")) {
    const match = imageUrl.match(/^data:(.+);base64,(.+)$/);
    if (!match) throw new Error("Invalid data URL");
    imageSource = {
      type: "base64",
      media_type: match[1],
      data: match[2],
    };
  } else {
    // Download image and convert to base64 for the API
    const response = await fetch(imageUrl);
    if (!response.ok) throw new Error(`Failed to fetch image: ${response.statusText}`);
    const buffer = await response.arrayBuffer();
    const base64 = Buffer.from(buffer).toString("base64");
    const contentType = response.headers.get("content-type") || "image/jpeg";
    imageSource = {
      type: "base64",
      media_type: contentType,
      data: base64,
    };
  }

  const message = await anthropic.messages.create({
    model: "claude-sonnet-4-5-20250514",
    max_tokens: 2000,
    messages: [
      {
        role: "user",
        content: [
          {
            type: "image",
            source: imageSource as Anthropic.ImageBlockParam["source"],
          },
          {
            type: "text",
            text: EXTRACTION_PROMPT,
          },
        ],
      },
    ],
  });

  const textContent = message.content.find((c) => c.type === "text");
  if (!textContent || textContent.type !== "text") {
    throw new Error("No text response from Claude");
  }

  // Parse JSON from response (handle potential markdown code blocks)
  let jsonStr = textContent.text.trim();
  if (jsonStr.startsWith("```")) {
    jsonStr = jsonStr.replace(/^```(?:json)?\n?/, "").replace(/\n?```$/, "");
  }

  const extracted: ExtractedReceiptData = JSON.parse(jsonStr);

  // Safety: enforce that non-Canadian receipts never have Canadian tax fields
  if (!extracted.isCanadian) {
    extracted.hstGst = null;
    extracted.hstGstRate = null;
    extracted.pst = null;
    extracted.pstRate = null;
    extracted.qst = null;
    extracted.qstRate = null;
  }

  return extracted;
}

export async function processReceiptFromBuffer(
  buffer: Buffer,
  mimeType: string = "image/jpeg"
): Promise<ExtractedReceiptData> {
  const base64 = buffer.toString("base64");
  const dataUrl = `data:${mimeType};base64,${base64}`;
  return extractReceiptData(dataUrl);
}
