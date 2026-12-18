"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface CancelOrderResult {
  ok: boolean;
  message: string;
}

export async function cancelOwnOrderAction(
  orderId: string,
  reason: string
): Promise<CancelOrderResult> {
  if (!UUID_REGEX.test(orderId)) {
    return { ok: false, message: "Invalid order identifier." };
  }

  const trimmedReason = reason.trim();
  if (trimmedReason.length < 3 || trimmedReason.length > 500) {
    return { ok: false, message: "Please provide a cancellation reason (3–500 characters)." };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { ok: false, message: "Authentication required." };
  }

  const { error } = await supabase.rpc("cancel_own_order", {
    p_order_id: orderId,
    p_reason: trimmedReason,
  });

  if (error) {
    if (error.message.includes("invalid_status")) {
      return {
        ok: false,
        message:
          "Only pending orders can be cancelled directly. Contact support for confirmed orders.",
      };
    }
    if (error.message.includes("order_not_found")) {
      return { ok: false, message: "Order not found." };
    }
    return { ok: false, message: "Unable to cancel order." };
  }

  revalidatePath("/account/orders");
  revalidatePath(`/account/orders/${orderId}`);
  return { ok: true, message: "Order cancelled." };
}
