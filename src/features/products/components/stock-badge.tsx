import { cn } from "@/lib/utils";
import type { StockStatus } from "@/features/products/types";

const STOCK_LABELS: Record<StockStatus, string> = {
  in_stock: "In stock",
  low_stock: "Low stock",
  out_of_stock: "Out of stock",
  unavailable: "Stock unavailable",
};

const STOCK_STYLES: Record<StockStatus, string> = {
  in_stock: "border-success/30 bg-success/10 text-success",
  low_stock: "border-warning/30 bg-warning/10 text-warning",
  out_of_stock: "border-destructive/30 bg-destructive/10 text-destructive",
  unavailable: "border-border bg-muted text-muted-foreground",
};

export function StockBadge({ status, className }: { status: StockStatus; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium",
        STOCK_STYLES[status],
        className
      )}
    >
      {STOCK_LABELS[status]}
    </span>
  );
}
