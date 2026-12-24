"use client";

import { useActionState } from "react";
import Link from "next/link";
import { resetPasswordAction } from "@/features/auth/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export function ResetPasswordForm() {
  const [state, formAction, isPending] = useActionState(resetPasswordAction, null);

  return (
    <Card className="border-border shadow-[var(--shadow-card)]">
      <CardHeader className="space-y-1.5 border-b border-border/70 bg-surface-muted/40 pb-5">
        <p className="text-xs font-semibold tracking-widest text-accent uppercase">Security</p>
        <CardTitle className="font-display text-3xl">Choose new password</CardTitle>
        <CardDescription>Enter a new password of at least 8 characters.</CardDescription>
      </CardHeader>
      <CardContent className="pt-6">
        <form action={formAction} className="space-y-4">
          {state && !state.ok && (
            <div
              role="alert"
              className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {state.message}
            </div>
          )}

          {state?.ok && (
            <div
              role="status"
              className="rounded-md border border-success/40 bg-success/10 px-3 py-2 text-sm text-success"
            >
              {state.message}
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="reset-password" className="text-sm font-medium text-foreground">
              New password
            </label>
            <Input
              id="reset-password"
              name="password"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              disabled={isPending}
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="reset-confirm" className="text-sm font-medium text-foreground">
              Confirm new password
            </label>
            <Input
              id="reset-confirm"
              name="confirmPassword"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              disabled={isPending}
            />
          </div>

          <Button type="submit" size="lg" className="w-full" disabled={isPending}>
            {isPending ? "Updating..." : "Update password"}
          </Button>
        </form>
      </CardContent>
      <CardFooter className="justify-center border-t border-border bg-surface-muted/30 pt-4 text-sm text-muted-foreground">
        <Link href="/account/security" className="font-medium text-accent hover:underline">
          Back to account security
        </Link>
      </CardFooter>
    </Card>
  );
}
