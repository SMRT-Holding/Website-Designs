"use client";

import { useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatCurrency, statusColor } from "@/lib/utils";
import { Upload, ImageIcon, Loader2, CheckCircle, XCircle } from "lucide-react";

interface UploadResult {
  id: string;
  status: string;
  vendorName: string | null;
  total: string | null;
  description: string | null;
  processingError: string | null;
}

export default function UploadPage() {
  const router = useRouter();
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [results, setResults] = useState<UploadResult[]>([]);

  const handleUpload = useCallback(
    async (files: FileList | File[]) => {
      setUploading(true);
      const newResults: UploadResult[] = [];

      for (const file of Array.from(files)) {
        if (!file.type.startsWith("image/")) continue;

        const formData = new FormData();
        formData.append("file", file);

        try {
          const res = await fetch("/api/receipts/upload", {
            method: "POST",
            body: formData,
          });
          const data = await res.json();
          newResults.push(data);
        } catch {
          newResults.push({
            id: "",
            status: "FAILED",
            vendorName: file.name,
            total: null,
            description: null,
            processingError: "Upload failed",
          });
        }
      }

      setResults((prev) => [...newResults, ...prev]);
      setUploading(false);
    },
    []
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragging(false);
      if (e.dataTransfer.files.length > 0) {
        handleUpload(e.dataTransfer.files);
      }
    },
    [handleUpload]
  );

  const handleFileSelect = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      if (e.target.files && e.target.files.length > 0) {
        handleUpload(e.target.files);
      }
    },
    [handleUpload]
  );

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-3xl font-bold">Upload Receipt</h1>
      <p className="text-muted-foreground">
        Upload receipt images for AI-powered extraction. You can also send
        receipts via Telegram bot.
      </p>

      {/* Drop zone */}
      <Card>
        <CardContent className="p-0">
          <div
            className={`flex min-h-[300px] cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed p-8 transition-colors ${
              dragging
                ? "border-primary bg-primary/5"
                : "border-muted-foreground/25 hover:border-primary/50"
            }`}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            onClick={() => document.getElementById("file-input")?.click()}
          >
            {uploading ? (
              <>
                <Loader2 className="mb-4 h-12 w-12 animate-spin text-primary" />
                <p className="text-lg font-medium">Processing receipt...</p>
                <p className="text-sm text-muted-foreground">
                  AI is extracting data from your receipt
                </p>
              </>
            ) : (
              <>
                <Upload className="mb-4 h-12 w-12 text-muted-foreground" />
                <p className="text-lg font-medium">
                  Drop receipt images here
                </p>
                <p className="text-sm text-muted-foreground">
                  or click to browse (JPG, PNG, HEIC up to 10MB)
                </p>
              </>
            )}
            <input
              id="file-input"
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={handleFileSelect}
              disabled={uploading}
            />
          </div>
        </CardContent>
      </Card>

      {/* Results */}
      {results.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-lg font-semibold">Upload Results</h2>
          {results.map((result, i) => (
            <Card key={i}>
              <CardContent className="flex items-center justify-between p-4">
                <div className="flex items-center gap-3">
                  {result.status === "FAILED" ? (
                    <XCircle className="h-5 w-5 text-destructive" />
                  ) : (
                    <CheckCircle className="h-5 w-5 text-green-600" />
                  )}
                  <div>
                    <p className="font-medium">
                      {result.vendorName || "Unknown Vendor"}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {result.description ||
                        result.processingError ||
                        "Processed"}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  {result.total && (
                    <span className="font-medium">
                      {formatCurrency(parseFloat(result.total))}
                    </span>
                  )}
                  <Badge
                    className={statusColor(result.status)}
                    variant="secondary"
                  >
                    {result.status}
                  </Badge>
                  {result.id && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => router.push(`/receipts/${result.id}`)}
                    >
                      View
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
