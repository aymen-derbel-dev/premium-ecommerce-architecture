"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveCouponAction, toggleCouponStatusAction } from "@/features/admin/actions";
import type { AdminCouponRow } from "@/features/admin/types";
import { siteConfig } from "@/config/site";
import { formatPrice } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";

interface CouponManagerProps {
  coupons: AdminCouponRow[];
}

export function CouponManager({ coupons }: CouponManagerProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [discountType, setDiscountType] = useState<"percentage" | "fixed_amount">("percentage");
  const [discountValue, setDiscountValue] = useState("10");
  const [currencyCode, setCurrencyCode] = useState(siteConfig.defaultCurrency ?? "");
  const [minOrderMinor, setMinOrderMinor] = useState("0");
  const [maxUses, setMaxUses] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);

  const resetForm = () => {
    setEditingId(null);
    setCode("");
    setDiscountType("percentage");
    setDiscountValue("10");
    setCurrencyCode(siteConfig.defaultCurrency ?? "");
    setMinOrderMinor("0");
    setMaxUses("");
    setIsActive(true);
  };

  const startEdit = (c: AdminCouponRow) => {
    setEditingId(c.id);
    setCode(c.code);
    setDiscountType(c.discountType);
    setDiscountValue(String(c.discountValue));
    setCurrencyCode(c.currencyCode ?? "");
    setMinOrderMinor(String(c.minOrderMinor));
    setMaxUses(c.maxUses === null ? "" : String(c.maxUses));
    setIsActive(c.isActive);
    setFeedback(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    startTransition(async () => {
      const res = await saveCouponAction({
        id: editingId ?? undefined,
        code,
        discountType,
        discountValue: Number(discountValue),
        currencyCode,
        minOrderMinor: Number(minOrderMinor) || 0,
        maxUses,
        isActive,
      });
      setFeedback({ ok: res.ok, message: res.message });
      if (res.ok) {
        resetForm();
        router.refresh();
      }
    });
  };

  const handleToggle = (c: AdminCouponRow) => {
    startTransition(async () => {
      const res = await toggleCouponStatusAction(c.id, !c.isActive);
      setFeedback({ ok: res.ok, message: res.message });
      if (res.ok) router.refresh();
    });
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-xl border border-border bg-surface p-5"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-foreground">
            {editingId ? "Edit Coupon" : "New Coupon"}
          </h2>
          {editingId ? (
            <Button type="button" variant="ghost" size="sm" onClick={resetForm}>
              Cancel edit
            </Button>
          ) : null}
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="cpn-code">Code</Label>
            <Input
              id="cpn-code"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="PROMO10"
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="cpn-type">Discount Type</Label>
            <select
              id="cpn-type"
              value={discountType}
              onChange={(e) => setDiscountType(e.target.value as "percentage" | "fixed_amount")}
              className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground"
            >
              <option value="percentage">percentage</option>
              <option value="fixed_amount">fixed_amount</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="cpn-val">
              {discountType === "percentage" ? "Percentage (1–100)" : "Amount (Minor Units)"}
            </Label>
            <Input
              id="cpn-val"
              type="number"
              min={1}
              value={discountValue}
              onChange={(e) => setDiscountValue(e.target.value)}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="cpn-currency">Currency (Required for fixed_amount)</Label>
            <Input
              id="cpn-currency"
              value={currencyCode}
              onChange={(e) => setCurrencyCode(e.target.value.toUpperCase())}
              maxLength={3}
              placeholder="ISO 4217"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="cpn-min">Min Order (Minor Units)</Label>
            <Input
              id="cpn-min"
              type="number"
              min={0}
              value={minOrderMinor}
              onChange={(e) => setMinOrderMinor(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="cpn-max">Max Uses (optional)</Label>
            <Input
              id="cpn-max"
              type="number"
              min={1}
              value={maxUses}
              onChange={(e) => setMaxUses(e.target.value)}
              placeholder="Unlimited"
            />
          </div>
        </div>

        <label className="flex items-center gap-2 text-sm text-foreground">
          <input
            type="checkbox"
            checked={isActive}
            onChange={(e) => setIsActive(e.target.checked)}
            className="h-4 w-4 rounded border-border"
          />
          Active
        </label>

        {feedback ? (
          <p
            role="status"
            aria-live="polite"
            className={`text-sm ${feedback.ok ? "text-emerald-600" : "text-destructive"}`}
          >
            {feedback.message}
          </p>
        ) : null}

        <Button type="submit" disabled={isPending}>
          {isPending ? "Saving..." : editingId ? "Update Coupon" : "Create Coupon"}
        </Button>
      </form>

      <div className="overflow-x-auto rounded-xl border border-border bg-surface">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border bg-muted/40 text-xs uppercase text-muted-foreground">
            <tr>
              <th className="px-4 py-3">Code</th>
              <th className="px-4 py-3">Discount</th>
              <th className="px-4 py-3">Uses</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {coupons.map((c) => (
              <tr key={c.id}>
                <td className="px-4 py-3 font-mono font-medium text-foreground">{c.code}</td>
                <td className="px-4 py-3 text-foreground">
                  {c.discountType === "percentage"
                    ? `${c.discountValue}%`
                    : formatPrice(c.discountValue, c.currencyCode)}
                </td>
                <td className="px-4 py-3 text-muted-foreground">
                  {c.usesCount} / {c.maxUses ?? "∞"}
                </td>
                <td className="px-4 py-3">
                  <Badge variant={c.isActive ? "default" : "secondary"}>
                    {c.isActive ? "Active" : "Inactive"}
                  </Badge>
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="flex flex-wrap justify-end gap-2">
                    <Button type="button" variant="outline" size="sm" onClick={() => startEdit(c)}>
                      Edit
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isPending}
                      onClick={() => handleToggle(c)}
                    >
                      {c.isActive ? "Deactivate" : "Activate"}
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
