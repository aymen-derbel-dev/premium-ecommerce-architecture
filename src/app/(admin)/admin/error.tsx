"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto max-w-lg space-y-4 rounded-xl border border-border bg-surface p-6 text-center">
      <h2 className="text-lg font-semibold text-foreground">Admin Error</h2>
      <p className="text-sm text-muted-foreground">
        {error.message || "Unable to load this admin section right now."}
      </p>
      <div className="flex justify-center gap-3">
        <Button type="button" onClick={reset}>
          Try again
        </Button>
        <Button variant="outline" asChild>
          <Link href="/admin">Admin Overview</Link>
        </Button>
      </div>
    </div>
  );
}
