"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatCurrency, formatDate, statusColor } from "@/lib/utils";
import type { DashboardStats } from "@/types/receipt";
import {
  Receipt,
  DollarSign,
  AlertCircle,
  TrendingUp,
} from "lucide-react";

export default function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/receipts/stats")
      .then((res) => res.json())
      .then(setStats)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <h1 className="text-3xl font-bold">Dashboard</h1>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <Card key={i}>
              <CardContent className="p-6">
                <div className="h-20 animate-pulse rounded bg-muted" />
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  if (!stats) {
    return <p className="text-muted-foreground">Failed to load dashboard.</p>;
  }

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">Dashboard</h1>

      {/* Summary cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Receipts</CardTitle>
            <Receipt className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalReceipts}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Spend</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatCurrency(stats.totalSpend)}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">HST/GST Tracked</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatCurrency(stats.hstGstCollected)}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Needs Review</CardTitle>
            <AlertCircle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.pendingReview}</div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* By Category */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">By Category</CardTitle>
          </CardHeader>
          <CardContent>
            {stats.receiptsByCategory.length === 0 ? (
              <p className="text-sm text-muted-foreground">No data yet</p>
            ) : (
              <div className="space-y-3">
                {stats.receiptsByCategory.map((cat) => (
                  <div key={cat.name} className="flex items-center justify-between">
                    <div>
                      <span className="text-sm font-medium">{cat.name}</span>
                      <span className="ml-2 text-xs text-muted-foreground">
                        ({cat.count})
                      </span>
                    </div>
                    <span className="text-sm font-medium">
                      {formatCurrency(cat.total)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* By Entity */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">By Business Entity</CardTitle>
          </CardHeader>
          <CardContent>
            {stats.receiptsByEntity.length === 0 ? (
              <p className="text-sm text-muted-foreground">No data yet</p>
            ) : (
              <div className="space-y-3">
                {stats.receiptsByEntity.map((ent) => (
                  <div key={ent.name} className="flex items-center justify-between">
                    <div>
                      <span className="text-sm font-medium">{ent.name}</span>
                      <span className="ml-2 text-xs text-muted-foreground">
                        ({ent.count})
                      </span>
                    </div>
                    <span className="text-sm font-medium">
                      {formatCurrency(ent.total)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Monthly Trend */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Monthly Trend</CardTitle>
          </CardHeader>
          <CardContent>
            {stats.receiptsByMonth.length === 0 ? (
              <p className="text-sm text-muted-foreground">No data yet</p>
            ) : (
              <div className="space-y-3">
                {stats.receiptsByMonth.map((m) => (
                  <div key={m.month} className="flex items-center justify-between">
                    <div>
                      <span className="text-sm font-medium">{m.month}</span>
                      <span className="ml-2 text-xs text-muted-foreground">
                        ({m.count} receipts)
                      </span>
                    </div>
                    <span className="text-sm font-medium">
                      {formatCurrency(m.total)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Recent Receipts */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Recent Receipts</CardTitle>
            <CardDescription>
              <Link href="/receipts" className="text-primary hover:underline">
                View all
              </Link>
            </CardDescription>
          </CardHeader>
          <CardContent>
            {stats.recentReceipts.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No receipts yet. Upload one or send via Telegram.
              </p>
            ) : (
              <div className="space-y-3">
                {stats.recentReceipts.map((r) => (
                  <Link
                    key={r.id}
                    href={`/receipts/${r.id}`}
                    className="flex items-center justify-between rounded-md p-2 transition-colors hover:bg-muted"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">
                        {r.vendorName || "Unknown Vendor"}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatDate(r.receiptDate)}
                      </p>
                    </div>
                    <div className="ml-4 flex items-center gap-2">
                      <span className="text-sm font-medium">
                        {formatCurrency(r.total)}
                      </span>
                      <Badge
                        className={statusColor(r.status)}
                        variant="secondary"
                      >
                        {r.status}
                      </Badge>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
