"use client";

import { useState, useTransition } from "react";
import { cancelOwnOrderAction } from "@/features/orders/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function CancelOrderButton({ orderId }: { orderId: string }) {
  const [reason, setReason] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleCancel() {
    setFeedback(null);
    startTransition(async () => {
      const res = await cancelOwnOrderAction(orderId, reason || "Customer requested cancellation");
      setFeedback(res.message);
    });
  }

  return (
    <div className="space-y-3 border-t border-border pt-4">
      <p className="text-xs font-medium text-foreground">Cancel Pending Order</p>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Reason for cancellation (optional)"
          maxLength={500}
          disabled={isPending}
        />
        <Button type="button" variant="destructive" onClick={handleCancel} disabled={isPending}>
          {isPending ? "Cancelling..." : "Cancel Order"}
        </Button>
      </div>
      {feedback && (
        <p className="text-xs text-muted-foreground" role="status">
          {feedback}
        </p>
      )}
    </div>
  );
}
