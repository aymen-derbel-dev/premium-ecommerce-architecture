"use client";

import { useActionState } from "react";
import Link from "next/link";
import { loginAction } from "@/features/auth/actions";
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

export function LoginForm({
  nextPath,
  callbackError,
}: {
  nextPath?: string;
  callbackError?: boolean;
}) {
  const [state, formAction, isPending] = useActionState(loginAction, null);

  return (
    <Card className="border-border shadow-[var(--shadow-card)]">
      <CardHeader className="space-y-1.5 border-b border-border/70 bg-surface-muted/40 pb-5">
        <p className="text-xs font-semibold tracking-widest text-accent uppercase">
          Customer Access
        </p>
        <CardTitle className="font-display text-3xl">Sign in</CardTitle>
        <CardDescription>Access your customer account and order history.</CardDescription>
      </CardHeader>
      <CardContent className="pt-6">
        <form action={formAction} className="space-y-4">
          {nextPath && <input type="hidden" name="next" value={nextPath} />}

          {(callbackError || (state && !state.ok)) && (
            <div
              role="alert"
              className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {callbackError
                ? "Authentication link is invalid or expired. Please sign in again."
                : state?.message}
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="login-email" className="text-sm font-medium text-foreground">
              Email
            </label>
            <Input
              id="login-email"
              name="email"
              type="email"
              required
              autoComplete="email"
              disabled={isPending}
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="login-password" className="text-sm font-medium text-foreground">
                Password
              </label>
              <Link
                href="/forgot-password"
                className="text-xs text-muted-foreground hover:text-foreground hover:underline"
              >
                Forgot password?
              </Link>
            </div>
            <Input
              id="login-password"
              name="password"
              type="password"
              required
              autoComplete="current-password"
              disabled={isPending}
            />
          </div>

          <Button type="submit" size="lg" className="w-full" disabled={isPending}>
            {isPending ? "Signing in..." : "Sign in"}
          </Button>
        </form>
      </CardContent>
      <CardFooter className="justify-center border-t border-border bg-surface-muted/30 pt-4 text-sm text-muted-foreground">
        Don&apos;t have an account?{" "}
        <Link href="/register" className="ml-1 font-medium text-accent hover:underline">
          Create one
        </Link>
      </CardFooter>
    </Card>
  );
}
