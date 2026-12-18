"use client";

import { ErrorState } from "@/components/feedback/error-state";

export default function StoreError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto max-w-2xl px-4 py-16">
      <ErrorState
        title="Unable to load page"
        description="Something went wrong while loading this section. Please try again."
        onRetry={reset}
      />
    </div>
  );
}
