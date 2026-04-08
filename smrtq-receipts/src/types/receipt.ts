export interface ExtractedReceiptData {
  vendorName: string | null;
  vendorAddress: string | null;
  receiptDate: string | null; // ISO date string
  description: string | null;
  location: string | null; // "City, Province/State, Country"
  country: string | null; // "Canada", "United States", etc.
  isCanadian: boolean;
  subtotal: number | null;
  hstGst: number | null; // ONLY for Canadian receipts
  hstGstRate: number | null;
  pst: number | null; // ONLY for Canadian receipts
  pstRate: number | null;
  qst: number | null; // ONLY for Canadian (Quebec) receipts
  qstRate: number | null;
  foreignTax: number | null; // tax on non-Canadian receipts
  foreignTaxRate: number | null;
  tip: number | null;
  total: number | null;
  currency: "CAD" | "USD" | "OTHER";
  paymentMethod:
    | "CASH"
    | "CREDIT_CARD"
    | "DEBIT_CARD"
    | "E_TRANSFER"
    | "CHEQUE"
    | "OTHER"
    | "UNKNOWN";
  suggestedCategory: string | null;
  suggestedBusinessEntity: string | null;
  lineItems: LineItem[] | null;
  confidence: number;
  notes: string | null;
}

export interface LineItem {
  description: string;
  quantity: number | null;
  unitPrice: number | null;
  amount: number;
}

export interface ReceiptFilterParams {
  status?: string;
  categoryId?: string;
  businessEntityId?: string;
  source?: string;
  dateFrom?: string;
  dateTo?: string;
  search?: string;
  flagged?: boolean;
  page?: number;
  limit?: number;
}

export interface DashboardStats {
  totalReceipts: number;
  totalSpend: number;
  hstGstCollected: number;
  receiptsByCategory: { name: string; count: number; total: number }[];
  receiptsByEntity: { name: string; count: number; total: number }[];
  receiptsByMonth: { month: string; count: number; total: number }[];
  pendingReview: number;
  recentReceipts: ReceiptSummary[];
}

export interface ReceiptSummary {
  id: string;
  vendorName: string | null;
  total: number | null;
  receiptDate: string | null;
  status: string;
  categoryName: string | null;
  entityName: string | null;
  location: string | null;
  imageUrl: string;
}
