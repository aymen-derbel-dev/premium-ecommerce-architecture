"use client";

import Link from "next/link";
import { useCartStore } from "@/stores/cart-store";
import { CartItemRow } from "@/features/cart/components/cart-item";
import { CartSummary } from "@/features/cart/components/cart-summary";
import { EmptyState } from "@/components/feedback/empty-state";
import { Button } from "@/components/ui/button";

export function CartView({
  whatsappNumber,
  whatsappEnabled = true,
}: {
  whatsappNumber?: string | null;
  whatsappEnabled?: boolean;
}) {
  const items = useCartStore((s) => s.items);
  const updateQuantity = useCartStore((s) => s.updateQuantity);
  const removeItem = useCartStore((s) => s.removeItem);
  const clearCart = useCartStore((s) => s.clearCart);

  if (items.length === 0) {
    return (
      <EmptyState
        title="Your cart is empty"
        description="Browse the catalog and add a product variant to see it here."
        action={
          <Button asChild>
            <Link href="/shop">Browse Catalog</Link>
          </Button>
        }
      />
    );
  }

  return (
    <div className="grid gap-8 lg:grid-cols-12">
      <div className="space-y-4 lg:col-span-8">
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            {items.length} {items.length === 1 ? "line item" : "line items"}
          </p>
          <Button type="button" variant="ghost" size="sm" onClick={clearCart}>
            Clear cart
          </Button>
        </div>

        <div className="space-y-3">
          {items.map((item) => (
            <CartItemRow
              key={item.variantId}
              item={item}
              onUpdateQuantity={updateQuantity}
              onRemove={removeItem}
            />
          ))}
        </div>
      </div>

      <div className="lg:col-span-4">
        <CartSummary
          items={items}
          whatsappNumber={whatsappNumber}
          whatsappEnabled={whatsappEnabled}
        />
      </div>
    </div>
  );
}
