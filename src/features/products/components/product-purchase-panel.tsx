"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, Heart, MessageCircle, Minus, Plus, ShoppingBag } from "lucide-react";
import { cn } from "@/lib/utils";
import { buildGeneralWhatsAppUrl, buildProductWhatsAppUrl } from "@/lib/whatsapp";
import { useCartStore } from "@/stores/cart-store";
import { useWishlistStore } from "@/stores/wishlist-store";
import type { ProductVariantItem, StockStatus } from "@/features/products/types";
import { StockBadge } from "@/features/products/components/stock-badge";
import { Button } from "@/components/ui/button";

export function ProductPurchasePanel({
  productId,
  productName,
  productSlug,
  overallStockStatus,
  variants,
  whatsappNumber,
  whatsappEnabled = true,
}: {
  productId: string;
  productName: string;
  productSlug: string;
  overallStockStatus: StockStatus;
  variants: ProductVariantItem[];
  whatsappNumber?: string | null;
  whatsappEnabled?: boolean;
}) {
  const defaultVariant =
    variants.find((v) => v.stockStatus !== "out_of_stock") ?? variants[0] ?? null;

  const [selectedId, setSelectedId] = useState<string>(defaultVariant?.id ?? "");
  const [quantity, setQuantity] = useState<number>(1);
  const [addedFeedback, setAddedFeedback] = useState(false);

  const addItem = useCartStore((s) => s.addItem);
  const wishlistItems = useWishlistStore((s) => s.items);
  const toggleWishlist = useWishlistStore((s) => s.toggleItem);

  const selected = variants.find((v) => v.id === selectedId) ?? defaultVariant;
  const isSaved = wishlistItems.some((item) => item.productId === productId);

  if (!selected) {
    const generalHref = whatsappEnabled
      ? buildGeneralWhatsAppUrl(
          `Hello, I would like to ask about price and availability for ${productName}.`,
          whatsappNumber
        )
      : null;

    return (
      <div className="space-y-4 rounded-lg border border-border bg-surface p-6">
        <p className="text-sm text-muted-foreground">
          No variants are currently listed for this item.
        </p>
        {generalHref ? (
          <Button asChild variant="whatsapp" className="w-full sm:w-auto">
            <a href={generalHref} target="_blank" rel="noopener noreferrer">
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              Contact us on WhatsApp
            </a>
          </Button>
        ) : (
          <p className="text-xs text-muted-foreground">
            WhatsApp contact number is not configured yet.
          </p>
        )}
      </div>
    );
  }

  const isOutOfStock = selected.stockStatus === "out_of_stock";
  const isStockUnavailable = selected.stockStatus === "unavailable";
  const isPurchaseDisabled = isOutOfStock || isStockUnavailable;
  const whatsappUrl = !whatsappEnabled
    ? null
    : isOutOfStock
      ? buildGeneralWhatsAppUrl(
          `Hello, I noticed ${productName} (${selected.sku} - ${selected.title}) is currently out of stock.`,
          whatsappNumber
        )
      : buildProductWhatsAppUrl({
          productName,
          sku: selected.sku,
          variantTitle: selected.title,
          options: selected.options,
          quantity,
          whatsappNumber,
        });

  function handleAddToCart() {
    if (!selected || isPurchaseDisabled) return;
    addItem(
      {
        variantId: selected.id,
        productId,
        productName,
        productSlug,
        sku: selected.sku,
        variantTitle: selected.title,
        unitPriceMinor: selected.priceMinor,
        currencyCode: selected.currencyCode,
      },
      quantity
    );
    setAddedFeedback(true);
    setTimeout(() => setAddedFeedback(false), 2500);
  }

  function handleToggleWishlist() {
    if (!selected) return;
    toggleWishlist({
      productId,
      productName,
      productSlug,
      priceMinor: selected.priceMinor,
      currencyCode: selected.currencyCode,
      stockStatus: overallStockStatus,
    });
  }

  return (
    <div className="space-y-6 rounded-lg border border-border bg-surface p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <p className="text-base font-medium text-foreground">Price discussed on WhatsApp</p>
          <p className="text-xs text-muted-foreground">SKU: {selected.sku}</p>
        </div>
        <StockBadge status={selected.stockStatus} />
      </div>

      {variants.length > 0 && (
        <fieldset className="space-y-2.5">
          <legend className="text-sm font-medium text-foreground">Select variant</legend>
          <div className="flex flex-wrap gap-2">
            {variants.map((variant) => {
              const active = variant.id === selected.id;
              return (
                <button
                  key={variant.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(variant.id);
                    setAddedFeedback(false);
                  }}
                  aria-pressed={active}
                  className={cn(
                    "rounded-md border px-3 py-2 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    active
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-background text-foreground hover:bg-muted",
                    variant.stockStatus === "out_of_stock" && !active && "opacity-60"
                  )}
                >
                  <span className="font-medium">{variant.title}</span>
                  <span className="ml-2 text-xs opacity-80">
                    ({variant.stockStatus === "out_of_stock" ? "Out of stock" : variant.sku})
                  </span>
                </button>
              );
            })}
          </div>
        </fieldset>
      )}

      {!isPurchaseDisabled && (
        <div className="flex items-center gap-3">
          <span className="text-sm font-medium text-foreground">Quantity</span>
          <div className="inline-flex items-center rounded-md border border-input bg-background">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Decrease quantity"
              disabled={quantity <= 1}
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
            >
              <Minus className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
            <span
              className="tabular-nums min-w-[2.5rem] text-center text-sm font-medium"
              aria-live="polite"
            >
              {quantity}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Increase quantity"
              disabled={quantity >= 99}
              onClick={() => setQuantity((q) => Math.min(99, q + 1))}
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          </div>
        </div>
      )}

      <div className="space-y-3 pt-1">
        {whatsappUrl ? (
          <Button asChild size="lg" variant="whatsapp" className="w-full">
            <a href={whatsappUrl} target="_blank" rel="noopener noreferrer">
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              Contact us on WhatsApp
            </a>
          </Button>
        ) : (
          <div className="rounded-md border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
            WhatsApp business contact number is not configured yet.
          </div>
        )}

        <div className="flex flex-col gap-2 sm:flex-row">
          <Button
            type="button"
            size="lg"
            variant="outline"
            className="w-full sm:flex-1"
            disabled={isPurchaseDisabled}
            onClick={handleAddToCart}
          >
            {addedFeedback ? (
              <>
                <Check className="h-4 w-4" aria-hidden="true" />
                Added to inquiry list
              </>
            ) : (
              <>
                <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                {isOutOfStock
                  ? "Out of stock"
                  : isStockUnavailable
                    ? "Stock unavailable"
                    : "Add to cart"}
              </>
            )}
          </Button>

          <Button
            type="button"
            size="lg"
            variant="outline"
            onClick={handleToggleWishlist}
            aria-pressed={isSaved}
          >
            <Heart
              className={cn("h-4 w-4", isSaved && "fill-current text-destructive")}
              aria-hidden="true"
            />
            {isSaved ? "Saved" : "Save"}
          </Button>
        </div>

        {addedFeedback && (
          <p className="text-xs text-success" aria-live="polite">
            Item added to your inquiry list.{" "}
            <Link href="/cart" className="font-medium underline">
              View cart
            </Link>
          </p>
        )}

        <p className="text-xs text-muted-foreground">
          {isOutOfStock
            ? "This variant is currently out of stock. Contact us on WhatsApp for restock updates."
            : isStockUnavailable
              ? "Stock status could not be verified."
              : "Clicking WhatsApp opens a direct conversation with the store owner and does not create a confirmed order or payment."}
        </p>
      </div>
    </div>
  );
}
