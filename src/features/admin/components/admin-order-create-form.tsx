"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Plus, Trash2 } from "lucide-react";
import { createAdminOrderAction } from "@/features/admin/actions";
import type { AdminCreatedOrderResult, AdminOrderCreateFormOptions } from "@/features/admin/types";
import { formatPrice } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface DraftItemRow {
  rowKey: string;
  variantId: string;
  quantity: string;
  unitPriceMinor: string;
}

interface AdminOrderCreateFormProps {
  options: AdminOrderCreateFormOptions;
  initialInquiryId?: string;
}

export function evaluateAdminOrderCouponPreview(params: {
  couponCode: string;
  subtotalMinor: number;
  currencyCode: string;
  coupons: AdminOrderCreateFormOptions["coupons"];
  nowMs?: number;
}): { discountMinor: number; couponNote: string | null } {
  const normalizedCode = params.couponCode.trim().toUpperCase();
  if (!normalizedCode) {
    return { discountMinor: 0, couponNote: null };
  }

  const matchedCoupon = params.coupons.find((c) => c.code === normalizedCode);
  if (!matchedCoupon) {
    return {
      discountMinor: 0,
      couponNote: "Coupon not found among active coupons; server will validate on submit.",
    };
  }

  const nowMs = params.nowMs ?? Date.now();
  if (!matchedCoupon.isActive) {
    return { discountMinor: 0, couponNote: "Coupon is inactive." };
  }
  if (matchedCoupon.startsAt && nowMs < Date.parse(matchedCoupon.startsAt)) {
    return { discountMinor: 0, couponNote: "Coupon is not active yet." };
  }
  if (matchedCoupon.endsAt && nowMs > Date.parse(matchedCoupon.endsAt)) {
    return { discountMinor: 0, couponNote: "Coupon has expired." };
  }
  if (params.subtotalMinor < matchedCoupon.minOrderMinor) {
    return {
      discountMinor: 0,
      couponNote: `Minimum subtotal is ${formatPrice(matchedCoupon.minOrderMinor, params.currencyCode)}.`,
    };
  }
  if (matchedCoupon.maxUses !== null && matchedCoupon.usesCount >= matchedCoupon.maxUses) {
    return { discountMinor: 0, couponNote: "Coupon has reached its maximum usage limit." };
  }
  if (
    matchedCoupon.discountType === "fixed_amount" &&
    matchedCoupon.currencyCode !== params.currencyCode
  ) {
    return {
      discountMinor: 0,
      couponNote: `Coupon currency (${matchedCoupon.currencyCode ?? "unset"}) does not match order currency (${params.currencyCode}).`,
    };
  }

  const discountMinor =
    matchedCoupon.discountType === "fixed_amount"
      ? Math.min(matchedCoupon.discountValue, params.subtotalMinor)
      : Math.floor((params.subtotalMinor * matchedCoupon.discountValue) / 100);

  return { discountMinor, couponNote: null };
}

export function AdminOrderCreateForm({ options, initialInquiryId }: AdminOrderCreateFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const initialInquiry = initialInquiryId
    ? options.inquiries.find((i) => i.id === initialInquiryId)
    : undefined;

  const [selectedInquiryId, setSelectedInquiryId] = useState(initialInquiry?.id ?? "");
  const [selectedCustomerId, setSelectedCustomerId] = useState("");
  const [customerName, setCustomerName] = useState(initialInquiry?.customerName ?? "");
  const [customerPhone, setCustomerPhone] = useState(initialInquiry?.contactPhone ?? "");
  const [customerEmail, setCustomerEmail] = useState(initialInquiry?.contactEmail ?? "");

  const [items, setItems] = useState<DraftItemRow[]>(() => {
    const matchedVariant = initialInquiry?.skuSnapshot
      ? options.variants.find((v) => v.sku === initialInquiry.skuSnapshot)
      : undefined;
    return [
      {
        rowKey: "row-1",
        variantId: matchedVariant?.variantId ?? "",
        quantity: String(initialInquiry?.requestedQuantity ?? 1),
        unitPriceMinor: matchedVariant ? String(matchedVariant.referencePriceMinor) : "",
      },
    ];
  });
  const [nextRowCounter, setNextRowCounter] = useState(2);

  const [shippingMethodId, setShippingMethodId] = useState("");
  const [shippingMinorOverride, setShippingMinorOverride] = useState("");
  const [couponCode, setCouponCode] = useState("");
  const [manualPaymentNote, setManualPaymentNote] = useState("");
  const [adminNotes, setAdminNotes] = useState("");

  const [addressGovernorate, setAddressGovernorate] = useState("");
  const [addressDelegation, setAddressDelegation] = useState("");
  const [addressLocality, setAddressLocality] = useState("");
  const [addressLine1, setAddressLine1] = useState("");
  const [addressLine2, setAddressLine2] = useState("");
  const [addressPostalCode, setAddressPostalCode] = useState("");
  const [addressCountryCode, setAddressCountryCode] = useState("TN");

  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const [createdOrder, setCreatedOrder] = useState<AdminCreatedOrderResult | null>(null);

  const variantMap = useMemo(() => {
    const map = new Map<string, AdminOrderCreateFormOptions["variants"][number]>();
    for (const v of options.variants) {
      map.set(v.variantId, v);
    }
    return map;
  }, [options.variants]);

  const handleInquirySelect = (inquiryId: string) => {
    setSelectedInquiryId(inquiryId);
    const inq = options.inquiries.find((r) => r.id === inquiryId);
    if (!inq) return;
    if (inq.customerName) setCustomerName(inq.customerName);
    if (inq.contactPhone) setCustomerPhone(inq.contactPhone);
    if (inq.contactEmail) setCustomerEmail(inq.contactEmail);
    if (inq.skuSnapshot) {
      const matched = options.variants.find((v) => v.sku === inq.skuSnapshot);
      if (matched) {
        setItems((prev) =>
          prev.length === 1 && !prev[0]?.variantId
            ? [
                {
                  rowKey: prev[0]?.rowKey ?? "row-1",
                  variantId: matched.variantId,
                  quantity: String(Math.min(99, Math.max(1, inq.requestedQuantity || 1))),
                  unitPriceMinor: String(matched.referencePriceMinor),
                },
              ]
            : prev
        );
      }
    }
  };

  const handleCustomerSelect = (customerId: string) => {
    setSelectedCustomerId(customerId);
    const cust = options.customers.find((c) => c.id === customerId);
    if (!cust) return;
    if (cust.fullName) setCustomerName(cust.fullName);
    if (cust.phone) setCustomerPhone(cust.phone);
    setCustomerEmail(cust.email);
  };

  const addItemRow = () => {
    if (items.length >= 50) return;
    setItems((prev) => [
      ...prev,
      { rowKey: `row-${nextRowCounter}`, variantId: "", quantity: "1", unitPriceMinor: "" },
    ]);
    setNextRowCounter((c) => c + 1);
  };

  const removeItemRow = (rowKey: string) => {
    if (items.length <= 1) return;
    setItems((prev) => prev.filter((row) => row.rowKey !== rowKey));
  };

  const updateItemRow = (rowKey: string, patch: Partial<DraftItemRow>) => {
    setItems((prev) => prev.map((row) => (row.rowKey === rowKey ? { ...row, ...patch } : row)));
  };

  const handleVariantChange = (rowKey: string, variantId: string) => {
    const variant = variantMap.get(variantId);
    updateItemRow(rowKey, {
      variantId,
      unitPriceMinor: variant ? String(variant.referencePriceMinor) : "",
    });
  };

  const duplicateVariantIds = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of items) {
      if (!item.variantId) continue;
      counts.set(item.variantId, (counts.get(item.variantId) ?? 0) + 1);
    }
    const dups = new Set<string>();
    for (const [id, count] of counts) {
      if (count > 1) dups.add(id);
    }
    return dups;
  }, [items]);

  const preview = useMemo(() => {
    let subtotalMinor = 0;
    for (const row of items) {
      const qty = Number(row.quantity);
      const price = Number(row.unitPriceMinor);
      if (Number.isInteger(qty) && qty > 0 && Number.isInteger(price) && price >= 0) {
        subtotalMinor += qty * price;
      }
    }

    const selectedShipping = options.shippingMethods.find((m) => m.id === shippingMethodId);
    const parsedOverride =
      shippingMinorOverride.trim() !== "" ? Number(shippingMinorOverride) : null;
    const shippingMinor =
      parsedOverride !== null && Number.isInteger(parsedOverride) && parsedOverride >= 0
        ? parsedOverride
        : (selectedShipping?.priceMinor ?? 0);

    const { discountMinor, couponNote } = evaluateAdminOrderCouponPreview({
      couponCode,
      subtotalMinor,
      currencyCode: "TND",
      coupons: options.coupons,
    });

    const totalMinor = Math.max(0, subtotalMinor - discountMinor + shippingMinor);

    return {
      subtotalMinor,
      discountMinor,
      shippingMinor,
      totalMinor,
      couponNote,
    };
  }, [items, shippingMethodId, shippingMinorOverride, couponCode, options]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    const hasAddressLocation = [
      addressGovernorate,
      addressDelegation,
      addressLocality,
      addressLine1,
      addressLine2,
      addressPostalCode,
    ].some((value) => value.trim().length > 0);

    const payload = {
      customerName,
      customerPhone,
      customerEmail,
      userId: selectedCustomerId || null,
      currencyCode: "TND",
      shippingMethodId: shippingMethodId || null,
      shippingMinor: shippingMinorOverride.trim() === "" ? null : Number(shippingMinorOverride),
      shippingAddress: hasAddressLocation
        ? {
            recipient_name: customerName,
            governorate: addressGovernorate,
            delegation: addressDelegation,
            locality: addressLocality,
            line1: addressLine1,
            line2: addressLine2,
            postal_code: addressPostalCode,
            country_code: addressCountryCode,
          }
        : null,
      couponCode: couponCode.trim() || null,
      manualPaymentNote: manualPaymentNote.trim() || null,
      adminNotes: adminNotes.trim() || null,
      inquiryId: selectedInquiryId || null,
      items: items.map((row) => ({
        variantId: row.variantId,
        quantity: Number(row.quantity),
        unitPriceMinor: Number(row.unitPriceMinor),
      })),
    };

    startTransition(async () => {
      const res = await createAdminOrderAction(payload);
      setFeedback({ ok: res.ok, message: res.message });
      if (res.ok && res.data) {
        setCreatedOrder(res.data);
        router.refresh();
      }
    });
  };

  if (createdOrder) {
    return (
      <Card className="border-border shadow-[var(--shadow-card)]">
        <CardHeader className="space-y-2 border-b border-border/70 bg-surface-muted/40">
          <div className="flex items-center gap-2.5 text-success">
            <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
            <CardTitle className="font-display text-2xl text-foreground">
              Order {createdOrder.orderNumber} Created
            </CardTitle>
          </div>
          <CardDescription>
            Created as <strong className="text-foreground">pending</strong>. Stock has not been
            deducted and no coupon has been redeemed yet.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5 pt-6">
          <div className="grid gap-3 rounded-xl border border-border bg-surface-muted/35 p-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <p className="text-xs uppercase text-muted-foreground">Status</p>
              <Badge variant="outline" className="mt-1">
                {createdOrder.status}
              </Badge>
            </div>
            <div>
              <p className="text-xs uppercase text-muted-foreground">Subtotal</p>
              <p className="mt-1 font-medium text-foreground tabular-nums">
                {formatPrice(createdOrder.subtotalMinor, createdOrder.currencyCode)}
              </p>
            </div>
            <div>
              <p className="text-xs uppercase text-muted-foreground">Discount / Shipping</p>
              <p className="mt-1 font-medium text-foreground tabular-nums">
                -{formatPrice(createdOrder.discountMinor, createdOrder.currencyCode)} / +
                {formatPrice(createdOrder.shippingMinor, createdOrder.currencyCode)}
              </p>
            </div>
            <div>
              <p className="text-xs uppercase text-muted-foreground">Total</p>
              <p className="mt-1 font-semibold text-foreground tabular-nums">
                {formatPrice(createdOrder.totalMinor, createdOrder.currencyCode)}
              </p>
            </div>
          </div>

          {createdOrder.inquiryConverted ? (
            <p className="text-sm text-muted-foreground">
              The linked WhatsApp inquiry has been marked as{" "}
              <span className="font-medium text-foreground">converted</span>.
            </p>
          ) : null}

          <div className="flex flex-wrap gap-3">
            <Button asChild>
              <Link href={`/admin/orders/${createdOrder.orderId}`}>Open Order Details</Link>
            </Button>
            <Button variant="outline" asChild>
              <Link href="/admin/orders">Back to Orders</Link>
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setCreatedOrder(null);
                setFeedback(null);
                setSelectedInquiryId("");
                setSelectedCustomerId("");
                setCustomerName("");
                setCustomerPhone("");
                setCustomerEmail("");
                setItems([{ rowKey: "row-1", variantId: "", quantity: "1", unitPriceMinor: "" }]);
                setNextRowCounter(2);
                setShippingMethodId("");
                setShippingMinorOverride("");
                setCouponCode("");
                setManualPaymentNote("");
                setAdminNotes("");
                setAddressGovernorate("");
                setAddressDelegation("");
                setAddressLocality("");
                setAddressLine1("");
                setAddressLine2("");
                setAddressPostalCode("");
                setAddressCountryCode("TN");
              }}
            >
              Create Another Order
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="grid gap-6 lg:grid-cols-12">
      <div className="space-y-6 lg:col-span-8">
        <Card className="shadow-[var(--shadow-soft)]">
          <CardHeader className="border-b border-border/60 bg-surface-muted/35 pb-4">
            <CardTitle className="font-display text-xl">Customer &amp; Inquiry</CardTitle>
            <CardDescription>
              Guest orders are supported. Selecting a customer links the order without creating any
              account.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 pt-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="order-inquiry">Link Open Inquiry (optional)</Label>
                <select
                  id="order-inquiry"
                  value={selectedInquiryId}
                  onChange={(e) => handleInquirySelect(e.target.value)}
                  className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground"
                >
                  <option value="">No linked inquiry</option>
                  {options.inquiries.map((inq) => (
                    <option key={inq.id} value={inq.id}>
                      {inq.inquiryNumber} — {inq.customerName ?? "Unnamed"} (
                      {inq.skuSnapshot ?? "General"})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="order-customer">Link Registered Customer (optional)</Label>
                <select
                  id="order-customer"
                  value={selectedCustomerId}
                  onChange={(e) => handleCustomerSelect(e.target.value)}
                  className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground"
                >
                  <option value="">Guest order (no account)</option>
                  {options.customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.fullName ? `${c.fullName} — ${c.email}` : c.email}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="order-customer-name">Customer Name *</Label>
                <Input
                  id="order-customer-name"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  maxLength={200}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="order-customer-phone">Phone (E.164) *</Label>
                <Input
                  id="order-customer-phone"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="+216XXXXXXXX"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="order-customer-email">Email (optional)</Label>
                <Input
                  id="order-customer-email"
                  type="email"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="customer@example.com"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-[var(--shadow-soft)]">
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 border-b border-border/60 bg-surface-muted/35 pb-4">
            <div>
              <CardTitle className="font-display text-xl">
                Agreed Line Items (TND Millimes)
              </CardTitle>
              <CardDescription>
                Internal prices are stored in millimes (1 TND = 1,000). Enter the manually agreed
                unit price per variant.
              </CardDescription>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={addItemRow}
              disabled={items.length >= 50 || options.variants.length === 0}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add Item
            </Button>
          </CardHeader>
          <CardContent className="space-y-4 pt-5">
            {options.variants.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No active product variants found. Create and activate a product variant first.
              </p>
            ) : (
              items.map((row, idx) => {
                const variant = variantMap.get(row.variantId);
                const qty = Number(row.quantity);
                const unitPrice = Number(row.unitPriceMinor);
                const lineTotal =
                  Number.isInteger(qty) && qty > 0 && Number.isInteger(unitPrice) && unitPrice >= 0
                    ? qty * unitPrice
                    : null;
                const isDuplicate = row.variantId && duplicateVariantIds.has(row.variantId);

                return (
                  <div
                    key={row.rowKey}
                    className="space-y-3 rounded-xl border border-border bg-surface-muted/25 p-4"
                  >
                    <div className="grid gap-3 sm:grid-cols-12">
                      <div className="space-y-1.5 sm:col-span-6">
                        <Label htmlFor={`item-variant-${row.rowKey}`}>
                          Product / Variant #{idx + 1} *
                        </Label>
                        <select
                          id={`item-variant-${row.rowKey}`}
                          value={row.variantId}
                          onChange={(e) => handleVariantChange(row.rowKey, e.target.value)}
                          required
                          className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground"
                        >
                          <option value="">Select active variant...</option>
                          {options.variants.map((v) => (
                            <option key={v.variantId} value={v.variantId}>
                              {v.sku} — {v.productName} ({v.variantTitle}) · Ref{" "}
                              {formatPrice(v.referencePriceMinor, v.currencyCode)}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1.5 sm:col-span-2">
                        <Label htmlFor={`item-qty-${row.rowKey}`}>Qty *</Label>
                        <Input
                          id={`item-qty-${row.rowKey}`}
                          type="number"
                          min={1}
                          max={99}
                          step={1}
                          value={row.quantity}
                          onChange={(e) => updateItemRow(row.rowKey, { quantity: e.target.value })}
                          required
                        />
                      </div>

                      <div className="space-y-1.5 sm:col-span-3">
                        <Label htmlFor={`item-price-${row.rowKey}`}>Agreed Unit (millimes) *</Label>
                        <Input
                          id={`item-price-${row.rowKey}`}
                          type="number"
                          min={0}
                          max={2147483647}
                          step={1}
                          value={row.unitPriceMinor}
                          onChange={(e) =>
                            updateItemRow(row.rowKey, { unitPriceMinor: e.target.value })
                          }
                          required
                        />
                      </div>

                      <div className="flex items-end justify-end sm:col-span-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={`Remove item ${idx + 1}`}
                          disabled={items.length <= 1}
                          onClick={() => removeItemRow(row.rowKey)}
                        >
                          <Trash2 className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                        </Button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                      <span>
                        {variant
                          ? `Ref price: ${formatPrice(variant.referencePriceMinor, variant.currencyCode)}`
                          : "Select a variant to load its internal reference price."}
                      </span>
                      <span className="font-medium text-foreground tabular-nums">
                        {lineTotal !== null ? `Line: ${formatPrice(lineTotal, "TND")}` : "Line: —"}
                      </span>
                    </div>

                    {isDuplicate ? (
                      <p role="alert" className="text-xs text-destructive">
                        Duplicate variant selected. Combine into one row with the total quantity.
                      </p>
                    ) : null}
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>

        <Card className="shadow-[var(--shadow-soft)]">
          <CardHeader className="border-b border-border/60 bg-surface-muted/35 pb-4">
            <CardTitle className="font-display text-xl">Shipping, Coupon &amp; Notes</CardTitle>
            <CardDescription>
              All fields below are optional. Final validation runs inside the database RPC.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 pt-5">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="order-shipping-method">Shipping Method</Label>
                <select
                  id="order-shipping-method"
                  value={shippingMethodId}
                  onChange={(e) => setShippingMethodId(e.target.value)}
                  className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground"
                >
                  <option value="">None / Custom</option>
                  {options.shippingMethods.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({formatPrice(m.priceMinor, m.currencyCode)})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="order-shipping-override">Shipping Override (millimes)</Label>
                <Input
                  id="order-shipping-override"
                  type="number"
                  min={0}
                  max={2147483647}
                  step={1}
                  value={shippingMinorOverride}
                  onChange={(e) => setShippingMinorOverride(e.target.value)}
                  placeholder="Optional override"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="order-coupon">Coupon Code</Label>
                <Input
                  id="order-coupon"
                  list="admin-active-coupons"
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                  placeholder="e.g. PROTO10"
                />
                <datalist id="admin-active-coupons">
                  {options.coupons.map((c) => (
                    <option key={c.id} value={c.code} />
                  ))}
                </datalist>
              </div>
            </div>

            {preview.couponNote ? (
              <p className="text-xs text-muted-foreground">{preview.couponNote}</p>
            ) : null}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="order-payment-note">Manual Payment Note</Label>
                <Input
                  id="order-payment-note"
                  value={manualPaymentNote}
                  onChange={(e) => setManualPaymentNote(e.target.value)}
                  placeholder="e.g. Cash on delivery agreed via WhatsApp"
                  maxLength={1000}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="order-admin-notes">Admin Notes</Label>
                <Input
                  id="order-admin-notes"
                  value={adminNotes}
                  onChange={(e) => setAdminNotes(e.target.value)}
                  placeholder="Internal fulfillment notes"
                  maxLength={2000}
                />
              </div>
            </div>

            <fieldset className="space-y-3 border-t border-border/60 pt-4">
              <legend className="text-sm font-medium text-foreground">
                Shipping Address Snapshot (optional)
              </legend>
              <div className="grid gap-3 sm:grid-cols-3">
                <Input
                  value={addressGovernorate}
                  onChange={(e) => setAddressGovernorate(e.target.value)}
                  placeholder="Governorate / State"
                  aria-label="Governorate"
                />
                <Input
                  value={addressDelegation}
                  onChange={(e) => setAddressDelegation(e.target.value)}
                  placeholder="Delegation / City"
                  aria-label="Delegation"
                />
                <Input
                  value={addressLocality}
                  onChange={(e) => setAddressLocality(e.target.value)}
                  placeholder="Locality"
                  aria-label="Locality"
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-12">
                <Input
                  value={addressLine1}
                  onChange={(e) => setAddressLine1(e.target.value)}
                  placeholder="Address line 1"
                  aria-label="Address line 1"
                  className="sm:col-span-5"
                />
                <Input
                  value={addressLine2}
                  onChange={(e) => setAddressLine2(e.target.value)}
                  placeholder="Address line 2"
                  aria-label="Address line 2"
                  className="sm:col-span-3"
                />
                <Input
                  value={addressPostalCode}
                  onChange={(e) => setAddressPostalCode(e.target.value)}
                  placeholder="Postal code"
                  aria-label="Postal code"
                  className="sm:col-span-2"
                />
                <Input
                  value={addressCountryCode}
                  onChange={(e) => setAddressCountryCode(e.target.value.toUpperCase())}
                  placeholder="TN"
                  maxLength={2}
                  aria-label="Country code"
                  className="sm:col-span-2"
                />
              </div>
            </fieldset>
          </CardContent>
        </Card>
      </div>

      <aside className="lg:col-span-4">
        <Card className="sticky top-28 border-border shadow-[var(--shadow-card)]">
          <CardHeader className="border-b border-border/60 bg-surface-muted/40 pb-4">
            <CardTitle className="font-display text-2xl">Order Preview</CardTitle>
            <CardDescription>
              Client-side estimate in TND. Server recalculates all totals.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 pt-5 text-sm">
            <div className="flex justify-between text-muted-foreground">
              <span>Subtotal</span>
              <span className="font-medium text-foreground tabular-nums">
                {formatPrice(preview.subtotalMinor, "TND")}
              </span>
            </div>
            <div className="flex justify-between text-muted-foreground">
              <span>Estimated Discount</span>
              <span className="font-medium text-foreground tabular-nums">
                -{formatPrice(preview.discountMinor, "TND")}
              </span>
            </div>
            <div className="flex justify-between text-muted-foreground">
              <span>Shipping</span>
              <span className="font-medium text-foreground tabular-nums">
                {formatPrice(preview.shippingMinor, "TND")}
              </span>
            </div>
            <div className="flex justify-between border-t border-border pt-3 text-base font-semibold text-foreground">
              <span>Estimated Total</span>
              <span className="tabular-nums">{formatPrice(preview.totalMinor, "TND")}</span>
            </div>

            <p className="rounded-lg border border-border bg-surface-muted/45 p-3 text-xs leading-relaxed text-muted-foreground">
              Submitting creates a <strong className="text-foreground">pending</strong> order via{" "}
              <code className="font-mono text-[11px]">admin_create_order()</code>. Inventory is not
              deducted and coupons are not redeemed until you confirm the order.
            </p>

            {feedback ? (
              <p
                role={feedback.ok ? "status" : "alert"}
                aria-live="polite"
                className={`text-sm ${feedback.ok ? "text-success" : "text-destructive"}`}
              >
                {feedback.message}
              </p>
            ) : null}

            <Button
              type="submit"
              size="lg"
              className="w-full"
              disabled={isPending || options.variants.length === 0 || duplicateVariantIds.size > 0}
            >
              {isPending ? "Creating Order..." : "Create Pending Order"}
            </Button>

            <Button variant="outline" size="sm" asChild className="w-full">
              <Link href="/admin/orders">Cancel</Link>
            </Button>
          </CardContent>
        </Card>
      </aside>
    </form>
  );
}
