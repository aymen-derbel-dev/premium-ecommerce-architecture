"use client";

import { useActionState } from "react";
import Link from "next/link";
import { forgotPasswordAction } from "@/features/auth/actions";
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

export function ForgotPasswordForm() {
  const [state, formAction, isPending] = useActionState(forgotPasswordAction, null);

  return (
    <Card className="border-border shadow-[var(--shadow-card)]">
      <CardHeader className="space-y-1.5 border-b border-border/70 bg-surface-muted/40 pb-5">
        <p className="text-xs font-semibold tracking-widest text-accent uppercase">
          Account Recovery
        </p>
        <CardTitle className="font-display text-3xl">Reset password</CardTitle>
        <CardDescription>
          Enter your email address to receive a password reset link.
        </CardDescription>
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
            <label htmlFor="forgot-email" className="text-sm font-medium text-foreground">
              Email
            </label>
            <Input
              id="forgot-email"
              name="email"
              type="email"
              required
              autoComplete="email"
              disabled={isPending}
            />
          </div>

          <Button type="submit" size="lg" className="w-full" disabled={isPending}>
            {isPending ? "Sending link..." : "Send reset link"}
          </Button>
        </form>
      </CardContent>
      <CardFooter className="justify-center border-t border-border bg-surface-muted/30 pt-4 text-sm text-muted-foreground">
        <Link href="/login" className="font-medium text-accent hover:underline">
          Back to sign in
        </Link>
      </CardFooter>
    </Card>
  );
}
