"use client";

import Link from "next/link";
import { Minus, Plus, Trash2 } from "lucide-react";
import type { CartStoreItem } from "@/stores/cart-store";
import { Button } from "@/components/ui/button";

export function CartItemRow({
  item,
  onUpdateQuantity,
  onRemove,
}: {
  item: CartStoreItem;
  onUpdateQuantity: (variantId: string, quantity: number) => void;
  onRemove: (variantId: string) => void;
}) {
  return (
    <div className="flex flex-col justify-between gap-4 rounded-lg border border-border bg-surface p-4 sm:flex-row sm:items-center">
      <div className="space-y-1">
        <Link
          href={`/shop/${item.productSlug}`}
          className="text-base font-semibold text-foreground hover:underline"
        >
          {item.productName}
        </Link>
        <p className="text-xs text-muted-foreground">
          {item.variantTitle} · SKU: {item.sku}
        </p>
        <p className="text-xs text-muted-foreground">Price confirmed on WhatsApp</p>
      </div>

      <div className="flex flex-wrap items-center gap-4">
        <div className="inline-flex items-center rounded-md border border-input bg-background">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`Decrease quantity of ${item.productName}`}
            disabled={item.quantity <= 1}
            onClick={() => onUpdateQuantity(item.variantId, item.quantity - 1)}
          >
            <Minus className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
          <span className="tabular-nums min-w-[2.25rem] text-center text-sm font-medium">
            {item.quantity}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`Increase quantity of ${item.productName}`}
            disabled={item.quantity >= 99}
            onClick={() => onUpdateQuantity(item.variantId, item.quantity + 1)}
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        </div>

        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={`Remove ${item.productName} from cart`}
          onClick={() => onRemove(item.variantId)}
        >
          <Trash2
            className="h-4 w-4 text-muted-foreground hover:text-destructive"
            aria-hidden="true"
          />
        </Button>
      </div>
    </div>
  );
}
