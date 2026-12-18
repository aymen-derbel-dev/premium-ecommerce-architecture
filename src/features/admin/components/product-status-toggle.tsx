"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { setProductStatusAction } from "@/features/admin/actions";
import { Button } from "@/components/ui/button";

interface ProductStatusToggleProps {
  productId: string;
  currentStatus: "draft" | "active" | "archived";
}

export function ProductStatusToggle({ productId, currentStatus }: ProductStatusToggleProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const nextStatus = currentStatus === "active" ? "draft" : "active";

  const handleToggle = () => {
    startTransition(async () => {
      const res = await setProductStatusAction({ productId, status: nextStatus });
      if (res.ok) router.refresh();
    });
  };

  return (
    <Button type="button" variant="outline" size="sm" disabled={isPending} onClick={handleToggle}>
      {isPending ? "Updating..." : currentStatus === "active" ? "Deactivate" : "Activate"}
    </Button>
  );
}
