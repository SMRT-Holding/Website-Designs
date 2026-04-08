"use client";

import { useEffect, useState, use } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { formatCurrency, statusColor } from "@/lib/utils";
import {
  ArrowLeft,
  Save,
  Trash2,
  Flag,
  RotateCcw,
  ExternalLink,
} from "lucide-react";

interface ReceiptDetail {
  id: string;
  status: string;
  imageUrl: string;
  storagePath: string;
  source: string;
  vendorName: string | null;
  vendorAddress: string | null;
  receiptDate: string | null;
  description: string | null;
  location: string | null;
  country: string | null;
  isCanadian: boolean;
  subtotal: string | null;
  hstGst: string | null;
  hstGstRate: string | null;
  pst: string | null;
  pstRate: string | null;
  qst: string | null;
  qstRate: string | null;
  foreignTax: string | null;
  foreignTaxRate: string | null;
  tip: string | null;
  total: string | null;
  currency: string;
  paymentMethod: string;
  categoryId: string | null;
  businessEntityId: string | null;
  category: { id: string; name: string } | null;
  businessEntity: { id: string; name: string } | null;
  lineItems: Array<{
    description: string;
    quantity: number | null;
    unitPrice: number | null;
    amount: number;
  }> | null;
  confidence: string | null;
  aiNotes: string | null;
  processingError: string | null;
  notes: string | null;
  flagged: boolean;
  createdAt: string;
}

interface Category {
  id: string;
  name: string;
}

interface Entity {
  id: string;
  name: string;
}

export default function ReceiptDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const [receipt, setReceipt] = useState<ReceiptDetail | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [entities, setEntities] = useState<Entity[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Form state
  const [form, setForm] = useState({
    vendorName: "",
    vendorAddress: "",
    receiptDate: "",
    description: "",
    location: "",
    country: "",
    isCanadian: true,
    subtotal: "",
    hstGst: "",
    pst: "",
    qst: "",
    foreignTax: "",
    tip: "",
    total: "",
    paymentMethod: "UNKNOWN",
    categoryId: "",
    businessEntityId: "",
    notes: "",
    flagged: false,
    status: "",
  });

  useEffect(() => {
    Promise.all([
      fetch(`/api/receipts/${id}`).then((r) => r.json()),
      fetch("/api/categories").then((r) => r.json()),
      fetch("/api/entities").then((r) => r.json()),
    ]).then(([receiptData, cats, ents]) => {
      setReceipt(receiptData);
      setCategories(cats);
      setEntities(ents);
      setForm({
        vendorName: receiptData.vendorName || "",
        vendorAddress: receiptData.vendorAddress || "",
        receiptDate: receiptData.receiptDate
          ? receiptData.receiptDate.split("T")[0]
          : "",
        description: receiptData.description || "",
        location: receiptData.location || "",
        country: receiptData.country || "",
        isCanadian: receiptData.isCanadian ?? true,
        subtotal: receiptData.subtotal ?? "",
        hstGst: receiptData.hstGst ?? "",
        pst: receiptData.pst ?? "",
        qst: receiptData.qst ?? "",
        foreignTax: receiptData.foreignTax ?? "",
        tip: receiptData.tip ?? "",
        total: receiptData.total ?? "",
        paymentMethod: receiptData.paymentMethod || "UNKNOWN",
        categoryId: receiptData.categoryId || "",
        businessEntityId: receiptData.businessEntityId || "",
        notes: receiptData.notes || "",
        flagged: receiptData.flagged,
        status: receiptData.status,
      });
      setLoading(false);
    });
  }, [id]);

  async function handleSave() {
    setSaving(true);
    try {
      const res = await fetch(`/api/receipts/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          categoryId: form.categoryId || null,
          businessEntityId: form.businessEntityId || null,
        }),
      });
      const updated = await res.json();
      setReceipt(updated);
    } catch (err) {
      console.error("Failed to save:", err);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!confirm("Delete this receipt? This cannot be undone.")) return;
    setDeleting(true);
    try {
      await fetch(`/api/receipts/${id}`, { method: "DELETE" });
      router.push("/receipts");
    } catch (err) {
      console.error("Failed to delete:", err);
      setDeleting(false);
    }
  }

  async function handleReprocess() {
    setSaving(true);
    try {
      // Reset status and re-upload
      await fetch(`/api/receipts/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "PENDING" }),
      });
      // For a full reprocess, we'd need to re-trigger the AI pipeline
      // For now, just mark as pending for manual review
      setForm((prev) => ({ ...prev, status: "PENDING" }));
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-48 animate-pulse rounded bg-muted" />
        <div className="h-96 animate-pulse rounded bg-muted" />
      </div>
    );
  }

  if (!receipt) {
    return <p className="text-muted-foreground">Receipt not found.</p>;
  }

  const totalNum =
    typeof receipt.total === "string"
      ? parseFloat(receipt.total)
      : receipt.total;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => router.back()}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold">
              {receipt.vendorName || "Receipt Detail"}
            </h1>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Badge className={statusColor(receipt.status)} variant="secondary">
                {receipt.status}
              </Badge>
              <span>via {receipt.source}</span>
              {receipt.confidence && (
                <span>
                  {Math.round(parseFloat(receipt.confidence) * 100)}% confidence
                </span>
              )}
            </div>
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={handleReprocess}>
            <RotateCcw className="mr-2 h-4 w-4" />
            Reprocess
          </Button>
          <Button
            variant="destructive"
            size="sm"
            onClick={handleDelete}
            disabled={deleting}
          >
            <Trash2 className="mr-2 h-4 w-4" />
            Delete
          </Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Receipt Image */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Receipt Image</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="relative aspect-[3/4] w-full overflow-hidden rounded-lg border bg-muted">
              <Image
                src={receipt.imageUrl}
                alt="Receipt"
                fill
                className="object-contain"
                sizes="(max-width: 768px) 100vw, 50vw"
              />
            </div>
            <a
              href={receipt.imageUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 flex items-center gap-1 text-sm text-primary hover:underline"
            >
              <ExternalLink className="h-3 w-3" />
              Open full image
            </a>
          </CardContent>
        </Card>

        {/* Edit Form */}
        <div className="space-y-6">
          {/* Processing error */}
          {receipt.processingError && (
            <Card className="border-destructive">
              <CardContent className="p-4">
                <p className="text-sm font-medium text-destructive">
                  Processing Error
                </p>
                <p className="text-sm text-muted-foreground">
                  {receipt.processingError}
                </p>
              </CardContent>
            </Card>
          )}

          {/* AI Notes */}
          {receipt.aiNotes && (
            <Card className="border-blue-200 bg-blue-50">
              <CardContent className="p-4">
                <p className="text-sm font-medium text-blue-900">AI Notes</p>
                <p className="text-sm text-blue-700">{receipt.aiNotes}</p>
              </CardContent>
            </Card>
          )}

          {/* Vendor & Date */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="vendorName">Vendor Name</Label>
                  <Input
                    id="vendorName"
                    value={form.vendorName}
                    onChange={(e) =>
                      setForm({ ...form, vendorName: e.target.value })
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="receiptDate">Date</Label>
                  <Input
                    id="receiptDate"
                    type="date"
                    value={form.receiptDate}
                    onChange={(e) =>
                      setForm({ ...form, receiptDate: e.target.value })
                    }
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="vendorAddress">Vendor Address</Label>
                <Input
                  id="vendorAddress"
                  value={form.vendorAddress}
                  onChange={(e) =>
                    setForm({ ...form, vendorAddress: e.target.value })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="description">Description</Label>
                <Input
                  id="description"
                  value={form.description}
                  onChange={(e) =>
                    setForm({ ...form, description: e.target.value })
                  }
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="location">Expense Location</Label>
                  <Input
                    id="location"
                    value={form.location}
                    onChange={(e) =>
                      setForm({ ...form, location: e.target.value })
                    }
                    placeholder="e.g. Mississauga, ON, Canada"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="country">Country</Label>
                  <Input
                    id="country"
                    value={form.country}
                    onChange={(e) =>
                      setForm({ ...form, country: e.target.value })
                    }
                    placeholder="e.g. Canada, United States"
                  />
                </div>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="isCanadian"
                  checked={form.isCanadian}
                  onChange={(e) =>
                    setForm({ ...form, isCanadian: e.target.checked })
                  }
                  className="h-4 w-4 rounded border-gray-300"
                />
                <Label htmlFor="isCanadian">
                  Canadian expense (eligible for HST/GST ITC)
                </Label>
              </div>
              {!form.isCanadian && (
                <p className="text-sm text-orange-600">
                  Non-Canadian expense — HST/GST fields will be ignored. Tax paid is tracked as Foreign Tax.
                </p>
              )}
            </CardContent>
          </Card>

          {/* Financials */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Financials</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="subtotal">Subtotal</Label>
                  <Input
                    id="subtotal"
                    type="number"
                    step="0.01"
                    value={form.subtotal}
                    onChange={(e) =>
                      setForm({ ...form, subtotal: e.target.value })
                    }
                  />
                </div>
                {form.isCanadian ? (
                  <>
                    <div className="space-y-2">
                      <Label htmlFor="hstGst">HST/GST</Label>
                      <Input
                        id="hstGst"
                        type="number"
                        step="0.01"
                        value={form.hstGst}
                        onChange={(e) =>
                          setForm({ ...form, hstGst: e.target.value })
                        }
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="pst">PST</Label>
                      <Input
                        id="pst"
                        type="number"
                        step="0.01"
                        value={form.pst}
                        onChange={(e) =>
                          setForm({ ...form, pst: e.target.value })
                        }
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="qst">QST</Label>
                      <Input
                        id="qst"
                        type="number"
                        step="0.01"
                        value={form.qst}
                        onChange={(e) =>
                          setForm({ ...form, qst: e.target.value })
                        }
                      />
                    </div>
                  </>
                ) : (
                  <div className="space-y-2">
                    <Label htmlFor="foreignTax">Foreign Tax (not ITC eligible)</Label>
                    <Input
                      id="foreignTax"
                      type="number"
                      step="0.01"
                      value={form.foreignTax}
                      onChange={(e) =>
                        setForm({ ...form, foreignTax: e.target.value })
                      }
                    />
                  </div>
                )}
                <div className="space-y-2">
                  <Label htmlFor="tip">Tip</Label>
                  <Input
                    id="tip"
                    type="number"
                    step="0.01"
                    value={form.tip}
                    onChange={(e) =>
                      setForm({ ...form, tip: e.target.value })
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="total">Total</Label>
                  <Input
                    id="total"
                    type="number"
                    step="0.01"
                    value={form.total}
                    onChange={(e) =>
                      setForm({ ...form, total: e.target.value })
                    }
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Classification */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Classification</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label>Payment Method</Label>
                  <Select
                    value={form.paymentMethod}
                    onValueChange={(v) =>
                      setForm({ ...form, paymentMethod: v })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="UNKNOWN">Unknown</SelectItem>
                      <SelectItem value="CASH">Cash</SelectItem>
                      <SelectItem value="CREDIT_CARD">Credit Card</SelectItem>
                      <SelectItem value="DEBIT_CARD">Debit Card</SelectItem>
                      <SelectItem value="E_TRANSFER">E-Transfer</SelectItem>
                      <SelectItem value="CHEQUE">Cheque</SelectItem>
                      <SelectItem value="OTHER">Other</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Status</Label>
                  <Select
                    value={form.status}
                    onValueChange={(v) => setForm({ ...form, status: v })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="COMPLETED">Completed</SelectItem>
                      <SelectItem value="NEEDS_REVIEW">Needs Review</SelectItem>
                      <SelectItem value="PENDING">Pending</SelectItem>
                      <SelectItem value="PROCESSING">Processing</SelectItem>
                      <SelectItem value="FAILED">Failed</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Category</Label>
                  <Select
                    value={form.categoryId || "none"}
                    onValueChange={(v) =>
                      setForm({
                        ...form,
                        categoryId: v === "none" ? "" : v,
                      })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select category" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">No category</SelectItem>
                      {categories.map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Business Entity</Label>
                  <Select
                    value={form.businessEntityId || "none"}
                    onValueChange={(v) =>
                      setForm({
                        ...form,
                        businessEntityId: v === "none" ? "" : v,
                      })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select entity" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">No entity</SelectItem>
                      {entities.map((e) => (
                        <SelectItem key={e.id} value={e.id}>
                          {e.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="flagged"
                  checked={form.flagged}
                  onChange={(e) =>
                    setForm({ ...form, flagged: e.target.checked })
                  }
                  className="h-4 w-4 rounded border-gray-300"
                />
                <Label htmlFor="flagged" className="flex items-center gap-1">
                  <Flag className="h-3 w-3 text-orange-500" />
                  Flag for review
                </Label>
              </div>
              <div className="space-y-2">
                <Label htmlFor="notes">Notes</Label>
                <Textarea
                  id="notes"
                  value={form.notes}
                  onChange={(e) =>
                    setForm({ ...form, notes: e.target.value })
                  }
                  rows={3}
                  placeholder="Notes for your accountant..."
                />
              </div>
            </CardContent>
          </Card>

          {/* Line Items */}
          {receipt.lineItems && receipt.lineItems.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Line Items</CardTitle>
              </CardHeader>
              <CardContent>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b">
                      <th className="py-2 text-left font-medium">Item</th>
                      <th className="py-2 text-right font-medium">Qty</th>
                      <th className="py-2 text-right font-medium">Price</th>
                      <th className="py-2 text-right font-medium">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {receipt.lineItems.map((item, i) => (
                      <tr key={i} className="border-b">
                        <td className="py-2">{item.description}</td>
                        <td className="py-2 text-right">
                          {item.quantity ?? "—"}
                        </td>
                        <td className="py-2 text-right">
                          {item.unitPrice != null
                            ? formatCurrency(item.unitPrice)
                            : "—"}
                        </td>
                        <td className="py-2 text-right font-medium">
                          {formatCurrency(item.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          )}

          {/* Save Button */}
          <Button
            onClick={handleSave}
            disabled={saving}
            className="w-full"
            size="lg"
          >
            <Save className="mr-2 h-4 w-4" />
            {saving ? "Saving..." : "Save Changes"}
          </Button>
        </div>
      </div>
    </div>
  );
}
