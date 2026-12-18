"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { transitionOrderStatusAction } from "@/features/admin/actions";
import type { OrderStatus } from "@/features/orders/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface OrderStatusControlsProps {
  orderId: string;
  currentStatus: OrderStatus;
}

export function OrderStatusControls({ orderId, currentStatus }: OrderStatusControlsProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [pendingAction, setPendingAction] = useState<
    "confirm" | "ship" | "deliver" | "cancel" | null
  >(null);
  const [cancelReason, setCancelReason] = useState("");
  const [restoreCoupon, setRestoreCoupon] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);

  if (currentStatus === "delivered" || currentStatus === "cancelled") {
    return (
      <p className="text-sm text-muted-foreground">
        Order is in terminal status ({currentStatus}). No further transitions are permitted.
      </p>
    );
  }

  const executeTransition = () => {
    if (!pendingAction) return;
    setFeedback(null);
    startTransition(async () => {
      const res = await transitionOrderStatusAction({
        orderId,
        action: pendingAction,
        reason: pendingAction === "cancel" ? cancelReason : undefined,
        restoreCoupon: pendingAction === "cancel" ? restoreCoupon : false,
      });
      setFeedback({ ok: res.ok, message: res.message });
      if (res.ok) {
        setPendingAction(null);
        setCancelReason("");
        setRestoreCoupon(false);
        router.refresh();
      }
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3">
        {currentStatus === "pending" ? (
          <Button type="button" disabled={isPending} onClick={() => setPendingAction("confirm")}>
            Confirm Order
          </Button>
        ) : null}

        {currentStatus === "confirmed" ? (
          <Button type="button" disabled={isPending} onClick={() => setPendingAction("ship")}>
            Mark as Shipped
          </Button>
        ) : null}

        {currentStatus === "shipped" ? (
          <Button type="button" disabled={isPending} onClick={() => setPendingAction("deliver")}>
            Mark as Delivered
          </Button>
        ) : null}

        {currentStatus === "pending" || currentStatus === "confirmed" ? (
          <Button
            type="button"
            variant="destructive"
            disabled={isPending}
            onClick={() => setPendingAction("cancel")}
          >
            Cancel Order
          </Button>
        ) : null}
      </div>

      {pendingAction ? (
        <div className="space-y-3 rounded-lg border border-border bg-muted/40 p-4">
          <p className="text-sm font-medium text-foreground">
            {pendingAction === "confirm" &&
              "Confirming will deduct tracked stock and record any coupon redemption."}
            {pendingAction === "ship" && "Mark this confirmed order as shipped?"}
            {pendingAction === "deliver" && "Mark this shipped order as delivered?"}
            {pendingAction === "cancel" &&
              (currentStatus === "confirmed"
                ? "Cancelling a confirmed order will restore deducted stock."
                : "Cancel this pending order?")}
          </p>

          {pendingAction === "cancel" ? (
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="admin-cancel-reason">Cancellation Reason (3–500 characters)</Label>
                <Input
                  id="admin-cancel-reason"
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="Reason for cancelling order"
                />
              </div>
              <label className="flex items-center gap-2 text-sm text-foreground">
                <input
                  type="checkbox"
                  checked={restoreCoupon}
                  onChange={(e) => setRestoreCoupon(e.target.checked)}
                  className="h-4 w-4 rounded border-border"
                />
                Restore coupon usage (explicit admin decision, if coupon was redeemed)
              </label>
            </div>
          ) : null}

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant={pendingAction === "cancel" ? "destructive" : "default"}
              disabled={isPending}
              onClick={executeTransition}
            >
              {isPending ? "Processing..." : "Confirm Action"}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={isPending}
              onClick={() => setPendingAction(null)}
            >
              Keep Current Status
            </Button>
          </div>
        </div>
      ) : null}

      {feedback ? (
        <p
          role="status"
          aria-live="polite"
          className={`text-sm ${feedback.ok ? "text-emerald-600" : "text-destructive"}`}
        >
          {feedback.message}
        </p>
      ) : null}
    </div>
  );
}
