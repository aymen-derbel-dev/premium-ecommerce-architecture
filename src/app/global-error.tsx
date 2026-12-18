"use client";

import { ErrorState } from "@/components/feedback/error-state";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body className="flex min-h-screen items-center justify-center bg-background p-6 text-foreground">
        <ErrorState
          title="Application error"
          description="An unexpected error occurred. Please try reloading the page."
          onRetry={reset}
        />
      </body>
    </html>
  );
}
