"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveVariantAction, toggleVariantStatusAction } from "@/features/admin/actions";
import type { AdminVariantRow } from "@/features/admin/types";
import { formatPrice } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";

interface VariantManagerProps {
  productId: string;
  defaultCurrency: string;
  variants: AdminVariantRow[];
}

export function VariantManager({ productId, defaultCurrency, variants }: VariantManagerProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [sku, setSku] = useState("");
  const [title, setTitle] = useState("");
  const [optionsJson, setOptionsJson] = useState("{}");
  const [priceMinor, setPriceMinor] = useState("0");
  const [currencyCode, setCurrencyCode] = useState(defaultCurrency);
  const [requiresShipping, setRequiresShipping] = useState(true);
  const [isActive, setIsActive] = useState(true);
  const [weightGrams, setWeightGrams] = useState("");
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);

  const resetForm = () => {
    setEditingId(null);
    setSku("");
    setTitle("");
    setOptionsJson("{}");
    setPriceMinor("0");
    setCurrencyCode(defaultCurrency);
    setRequiresShipping(true);
    setIsActive(true);
    setWeightGrams("");
  };

  const startEdit = (v: AdminVariantRow) => {
    setEditingId(v.id);
    setSku(v.sku);
    setTitle(v.title);
    setOptionsJson(JSON.stringify(v.options));
    setPriceMinor(String(v.priceMinor));
    setCurrencyCode(v.currencyCode);
    setRequiresShipping(v.requiresShipping);
    setIsActive(v.isActive);
    setWeightGrams(v.weightGrams === null ? "" : String(v.weightGrams));
    setFeedback(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    startTransition(async () => {
      const res = await saveVariantAction({
        id: editingId ?? undefined,
        productId,
        sku,
        title,
        optionsJson,
        priceMinor: Number(priceMinor),
        currencyCode,
        requiresShipping,
        isActive,
        weightGrams,
      });
      setFeedback({ ok: res.ok, message: res.message });
      if (res.ok) {
        resetForm();
        router.refresh();
      }
    });
  };

  const handleToggle = (v: AdminVariantRow) => {
    startTransition(async () => {
      const res = await toggleVariantStatusAction(v.id, productId, !v.isActive);
      setFeedback({ ok: res.ok, message: res.message });
      if (res.ok) router.refresh();
    });
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-xl border border-border bg-surface p-6"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-foreground">
            {editingId ? "Edit Variant" : "Add Variant"}
          </h2>
          {editingId ? (
            <Button type="button" variant="ghost" size="sm" onClick={resetForm}>
              Cancel edit
            </Button>
          ) : null}
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1.5">
            <Label htmlFor="var-sku">SKU</Label>
            <Input
              id="var-sku"
              value={sku}
              onChange={(e) => setSku(e.target.value)}
              placeholder="SKU-0001"
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="var-title">Title</Label>
            <Input
              id="var-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Size M"
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="var-price">Price (Minor Units)</Label>
            <Input
              id="var-price"
              type="number"
              min={0}
              value={priceMinor}
              onChange={(e) => setPriceMinor(e.target.value)}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="var-currency">Currency</Label>
            <Input
              id="var-currency"
              value={currencyCode}
              onChange={(e) => setCurrencyCode(e.target.value.toUpperCase())}
              maxLength={3}
              required
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="var-options">Options (JSON)</Label>
            <Input
              id="var-options"
              value={optionsJson}
              onChange={(e) => setOptionsJson(e.target.value)}
              placeholder='{"size":"Size M"}'
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="var-weight">Weight (grams, optional)</Label>
            <Input
              id="var-weight"
              type="number"
              min={0}
              value={weightGrams}
              onChange={(e) => setWeightGrams(e.target.value)}
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-6 text-sm text-foreground">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={requiresShipping}
              onChange={(e) => setRequiresShipping(e.target.checked)}
              className="h-4 w-4 rounded border-border"
            />
            Requires shipping (tracks inventory)
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 rounded border-border"
            />
            Active
          </label>
        </div>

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
          {isPending ? "Saving..." : editingId ? "Update Variant" : "Add Variant"}
        </Button>
      </form>

      <div className="overflow-x-auto rounded-xl border border-border bg-surface">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border bg-muted/40 text-xs uppercase text-muted-foreground">
            <tr>
              <th className="px-4 py-3">SKU</th>
              <th className="px-4 py-3">Title</th>
              <th className="px-4 py-3">Price</th>
              <th className="px-4 py-3">Stock</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {variants.map((v) => (
              <tr key={v.id}>
                <td className="px-4 py-3 font-mono text-xs text-foreground">{v.sku}</td>
                <td className="px-4 py-3 text-foreground">{v.title}</td>
                <td className="px-4 py-3 text-foreground">
                  {formatPrice(v.priceMinor, v.currencyCode)}
                </td>
                <td className="px-4 py-3 text-muted-foreground">
                  {v.trackInventory === false
                    ? "Untracked"
                    : v.availableQuantity !== null
                      ? v.availableQuantity
                      : "—"}
                </td>
                <td className="px-4 py-3">
                  <Badge variant={v.isActive ? "default" : "secondary"}>
                    {v.isActive ? "Active" : "Inactive"}
                  </Badge>
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="flex flex-wrap justify-end gap-2">
                    <Button type="button" variant="outline" size="sm" onClick={() => startEdit(v)}>
                      Edit
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isPending}
                      onClick={() => handleToggle(v)}
                    >
                      {v.isActive ? "Deactivate" : "Activate"}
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
