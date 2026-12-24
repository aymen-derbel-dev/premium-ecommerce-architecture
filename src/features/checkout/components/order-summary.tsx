"use client";

import { formatPrice } from "@/lib/utils";
import type { CartStoreItem } from "@/stores/cart-store";
import type { ServerCheckoutQuote } from "@/features/checkout/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function OrderSummary({
  items,
  serverQuote,
}: {
  items: CartStoreItem[];
  serverQuote?: ServerCheckoutQuote | null;
}) {
  const displayItems = serverQuote
    ? serverQuote.items.map((i) => ({
        variantId: i.variantId,
        productName: i.productName,
        variantTitle: i.variantTitle,
        quantity: i.quantity,
        lineTotalMinor: i.lineTotalMinor,
        currencyCode: i.currencyCode,
      }))
    : items.map((i) => ({
        variantId: i.variantId,
        productName: i.productName,
        variantTitle: i.variantTitle,
        quantity: i.quantity,
        lineTotalMinor: i.unitPriceMinor * i.quantity,
        currencyCode: i.currencyCode,
      }));

  const subtotalMinor = serverQuote
    ? serverQuote.subtotalMinor
    : items.reduce((sum, item) => sum + item.unitPriceMinor * item.quantity, 0);
  const currencyCode = serverQuote ? serverQuote.currencyCode : (items[0]?.currencyCode ?? null);

  const formatDisplayAmount = (amountMinor: number, code: string | null) =>
    !serverQuote && code === null ? "Confirmed on WhatsApp" : formatPrice(amountMinor, code);

  return (
    <Card className="shadow-[var(--shadow-soft)]">
      <CardHeader className="border-b border-border/60 bg-surface-muted/35 pb-4">
        <CardTitle className="font-display text-2xl">
          {serverQuote ? "Verified Order Summary" : "Cart Estimate"}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 pt-5">
        <ul className="divide-y divide-border text-sm">
          {displayItems.map((item) => (
            <li
              key={item.variantId}
              className="flex items-start justify-between gap-3 py-3 first:pt-0"
            >
              <div>
                <p className="font-medium text-foreground">{item.productName}</p>
                <p className="text-xs text-muted-foreground">
                  {item.variantTitle} · Qty {item.quantity}
                </p>
              </div>
              <span className="tabular-nums text-right text-xs font-medium text-muted-foreground sm:text-sm sm:text-foreground">
                {formatDisplayAmount(item.lineTotalMinor, item.currencyCode)}
              </span>
            </li>
          ))}
        </ul>

        <div className="space-y-2 border-t border-border pt-3 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Subtotal</span>
            <span className="tabular-nums font-medium">
              {formatDisplayAmount(subtotalMinor, currencyCode)}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Shipping</span>
            <span className="tabular-nums text-muted-foreground">
              {serverQuote
                ? formatPrice(serverQuote.shippingMinor, currencyCode)
                : "Verified at submission"}
            </span>
          </div>
          {serverQuote && serverQuote.discountMinor > 0 && (
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Discount</span>
              <span className="tabular-nums font-medium text-success">
                -{formatPrice(serverQuote.discountMinor, currencyCode)}
              </span>
            </div>
          )}
          <div className="flex items-center justify-between border-t border-border pt-2 font-semibold">
            <span>{serverQuote ? "Server Total" : "Estimated Total"}</span>
            <span className="tabular-nums">
              {formatDisplayAmount(
                serverQuote ? serverQuote.totalMinor : subtotalMinor,
                currencyCode
              )}
            </span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
