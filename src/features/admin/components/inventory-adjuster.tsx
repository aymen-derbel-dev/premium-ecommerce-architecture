"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { adjustInventoryAction } from "@/features/admin/actions";
import type { AdminInventoryRow } from "@/features/admin/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface InventoryAdjusterProps {
  items: AdminInventoryRow[];
}

export function InventoryAdjuster({ items }: InventoryAdjusterProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [variantId, setVariantId] = useState(items[0]?.variantId ?? "");
  const [movementType, setMovementType] = useState<"restock" | "adjustment">("restock");
  const [quantityDelta, setQuantityDelta] = useState("1");
  const [note, setNote] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);

  if (items.length === 0) return null;

  const submitAdjustment = () => {
    setFeedback(null);
    startTransition(async () => {
      const res = await adjustInventoryAction({
        variantId,
        movementType,
        quantityDelta: Number(quantityDelta),
        note,
      });
      setFeedback({ ok: res.ok, message: res.message });
      setConfirming(false);
      if (res.ok) {
        setNote("");
        router.refresh();
      }
    });
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        setConfirming(true);
      }}
      className="space-y-4 rounded-xl border border-border bg-surface p-5"
    >
      <h2 className="text-base font-semibold text-foreground">Record Stock Movement</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-1.5">
          <Label htmlFor="inv-variant">Variant</Label>
          <select
            id="inv-variant"
            value={variantId}
            onChange={(e) => {
              setVariantId(e.target.value);
              setConfirming(false);
            }}
            className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground"
          >
            {items.map((item) => (
              <option key={item.variantId} value={item.variantId}>
                {item.sku} — {item.productName} ({item.availableQuantity})
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="inv-type">Movement Type</Label>
          <select
            id="inv-type"
            value={movementType}
            onChange={(e) => setMovementType(e.target.value as "restock" | "adjustment")}
            className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground"
          >
            <option value="restock">restock</option>
            <option value="adjustment">adjustment</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="inv-delta">Quantity Delta (+/-)</Label>
          <Input
            id="inv-delta"
            type="number"
            value={quantityDelta}
            onChange={(e) => {
              setQuantityDelta(e.target.value);
              setConfirming(false);
            }}
            required
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="inv-note">Audit Note</Label>
          <Input
            id="inv-note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Supplier restock / cycle count"
            minLength={3}
            required
          />
        </div>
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

      {confirming ? (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-muted/40 p-3 text-sm">
          <span className="text-foreground">
            Confirm {movementType} of {quantityDelta} units?
          </span>
          <Button type="button" size="sm" disabled={isPending} onClick={submitAdjustment}>
            {isPending ? "Recording..." : "Confirm Movement"}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isPending}
            onClick={() => setConfirming(false)}
          >
            Cancel
          </Button>
        </div>
      ) : (
        <Button type="submit" disabled={isPending}>
          Review Stock Movement
        </Button>
      )}
    </form>
  );
}
