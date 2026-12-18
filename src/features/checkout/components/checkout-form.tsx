"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Lock } from "lucide-react";
import { useCartStore } from "@/stores/cart-store";
import { formatPrice } from "@/lib/utils";
import { getCheckoutQuoteAction, placeOrderAction } from "@/features/checkout/actions";
import type { ServerCheckoutQuote } from "@/features/checkout/types";
import type { CustomerAddress } from "@/features/auth/types";
import type { ShippingMethodOption } from "@/features/shipping/types";
import { OrderSummary } from "@/features/checkout/components/order-summary";
import { EmptyState } from "@/components/feedback/empty-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function CheckoutForm({
  isAuthenticated,
  addresses,
  shippingMethods,
}: {
  isAuthenticated: boolean;
  addresses: CustomerAddress[];
  shippingMethods: ShippingMethodOption[];
}) {
  const router = useRouter();
  const items = useCartStore((s) => s.items);
  const clearCart = useCartStore((s) => s.clearCart);

  const [selectedAddressId, setSelectedAddressId] = useState<string>(addresses[0]?.id ?? "");
  const [selectedShippingId, setSelectedShippingId] = useState<string>(
    shippingMethods[0]?.id ?? ""
  );
  const [couponCode, setCouponCode] = useState("");
  const [serverQuote, setServerQuote] = useState<ServerCheckoutQuote | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [idempotencyKey] = useState<string>(() =>
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`
  );
  const [isPending, startTransition] = useTransition();

  if (items.length === 0) {
    return (
      <EmptyState
        title="No items to check out"
        description="Add at least one item to your cart before proceeding to checkout."
        action={
          <Button asChild>
            <Link href="/shop">Browse Catalog</Link>
          </Button>
        }
      />
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="grid gap-8 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <Card>
            <CardHeader className="space-y-2">
              <Lock className="h-6 w-6 text-muted-foreground" aria-hidden="true" />
              <CardTitle>Sign in required</CardTitle>
              <CardDescription>
                Sign in to select a saved shipping address and submit a server-validated order.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-3">
              <Button asChild>
                <Link href="/login?next=/checkout">Sign in to Checkout</Link>
              </Button>
              <Button variant="outline" asChild>
                <Link href="/register">Create Account</Link>
              </Button>
            </CardContent>
          </Card>
        </div>
        <div className="lg:col-span-5">
          <OrderSummary items={items} />
        </div>
      </div>
    );
  }

  function handleRefreshQuote() {
    setError(null);
    setStatusMessage(null);
    startTransition(async () => {
      const res = await getCheckoutQuoteAction({
        items: items.map((i) => ({ variantId: i.variantId, quantity: i.quantity })),
        shippingMethodId: selectedShippingId || null,
        couponCode: couponCode.trim() || null,
      });

      if (!res.ok || !res.quote) {
        setServerQuote(null);
        setError(res.message || "Unable to verify quote.");
        return;
      }

      setServerQuote(res.quote);
      setStatusMessage(
        res.quote.appliedCouponCode
          ? "Item prices verified. Coupon eligibility is validated atomically when placing the order."
          : "Item prices and availability verified against server records."
      );
    });
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedAddressId) {
      setError("Please select or add a shipping address before placing your order.");
      return;
    }

    setError(null);
    setStatusMessage(null);

    startTransition(async () => {
      const res = await placeOrderAction({
        items: items.map((i) => ({ variantId: i.variantId, quantity: i.quantity })),
        shippingAddressId: selectedAddressId,
        shippingMethodId: selectedShippingId || null,
        couponCode: couponCode.trim() || null,
        idempotencyKey,
      });

      if (!res.ok || !res.orderId) {
        setError(res.message);
        return;
      }

      clearCart();
      router.push(
        `/checkout/success?orderId=${encodeURIComponent(res.orderId)}&orderNumber=${encodeURIComponent(
          res.orderNumber ?? ""
        )}`
      );
    });
  }

  return (
    <div className="grid gap-8 lg:grid-cols-12">
      <div className="lg:col-span-7">
        <Card>
          <CardHeader>
            <CardTitle>Delivery &amp; Order Submission</CardTitle>
            <CardDescription>
              All prices, stock availability, shipping fees, and coupons are verified server-side.
              Online payment processing is deferred until merchant payment settings are configured.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-6">
              {error && (
                <div
                  role="alert"
                  className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
                >
                  {error}
                </div>
              )}

              {statusMessage && (
                <div
                  role="status"
                  className="rounded-md border border-border bg-surface-muted px-3 py-2 text-sm text-foreground"
                >
                  {statusMessage}
                </div>
              )}

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label htmlFor="checkout-address" className="text-sm font-medium text-foreground">
                    Shipping address
                  </label>
                  <Link
                    href="/account/addresses"
                    className="text-xs text-muted-foreground hover:text-foreground hover:underline"
                  >
                    Manage addresses
                  </Link>
                </div>

                {addresses.length === 0 ? (
                  <p className="rounded-md border border-border bg-surface-muted p-3 text-sm text-muted-foreground">
                    No saved addresses found.{" "}
                    <Link
                      href="/account/addresses"
                      className="font-medium text-foreground underline"
                    >
                      Add an address
                    </Link>{" "}
                    to continue.
                  </p>
                ) : (
                  <select
                    id="checkout-address"
                    value={selectedAddressId}
                    onChange={(e) => setSelectedAddressId(e.target.value)}
                    disabled={isPending}
                    className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground"
                  >
                    {addresses.map((addr) => (
                      <option key={addr.id} value={addr.id}>
                        {addr.recipientName} — {addr.line1}, {addr.locality}, {addr.governorate}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {shippingMethods.length > 0 && (
                <div className="space-y-2">
                  <label
                    htmlFor="checkout-shipping"
                    className="text-sm font-medium text-foreground"
                  >
                    Shipping method
                  </label>
                  <select
                    id="checkout-shipping"
                    value={selectedShippingId}
                    onChange={(e) => setSelectedShippingId(e.target.value)}
                    disabled={isPending}
                    className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground"
                  >
                    {shippingMethods.map((sm) => (
                      <option key={sm.id} value={sm.id}>
                        {sm.name} ({formatPrice(sm.priceMinor, sm.currencyCode)})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="space-y-2">
                <label htmlFor="checkout-coupon" className="text-sm font-medium text-foreground">
                  Coupon code (optional)
                </label>
                <div className="flex gap-2">
                  <Input
                    id="checkout-coupon"
                    value={couponCode}
                    onChange={(e) => setCouponCode(e.target.value)}
                    placeholder="Enter coupon code"
                    disabled={isPending}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleRefreshQuote}
                    disabled={isPending}
                  >
                    Verify Quote
                  </Button>
                </div>
              </div>

              <div className="flex flex-wrap gap-3 pt-2">
                <Button type="submit" size="lg" disabled={isPending || addresses.length === 0}>
                  {isPending ? "Submitting order..." : "Place Order"}
                </Button>
                <Button type="button" variant="outline" size="lg" asChild>
                  <Link href="/checkout/cancelled">Cancel</Link>
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>

      <div className="lg:col-span-5">
        <OrderSummary items={items} serverQuote={serverQuote} />
      </div>
    </div>
  );
}
