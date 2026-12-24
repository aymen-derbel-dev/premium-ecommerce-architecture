"use client";

import { useActionState } from "react";
import Link from "next/link";
import { registerAction } from "@/features/auth/actions";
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

export function RegisterForm() {
  const [state, formAction, isPending] = useActionState(registerAction, null);

  return (
    <Card className="border-border shadow-[var(--shadow-card)]">
      <CardHeader className="space-y-1.5 border-b border-border/70 bg-surface-muted/40 pb-5">
        <p className="text-xs font-semibold tracking-widest text-accent uppercase">
          New Membership
        </p>
        <CardTitle className="font-display text-3xl">Create account</CardTitle>
        <CardDescription>
          Register a customer account to save addresses and view orders.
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
            <label htmlFor="register-email" className="text-sm font-medium text-foreground">
              Email
            </label>
            <Input
              id="register-email"
              name="email"
              type="email"
              required
              autoComplete="email"
              disabled={isPending}
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="register-password" className="text-sm font-medium text-foreground">
              Password
            </label>
            <Input
              id="register-password"
              name="password"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              disabled={isPending}
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="register-confirm" className="text-sm font-medium text-foreground">
              Confirm password
            </label>
            <Input
              id="register-confirm"
              name="confirmPassword"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              disabled={isPending}
            />
          </div>

          <Button type="submit" size="lg" className="w-full" disabled={isPending}>
            {isPending ? "Creating account..." : "Create account"}
          </Button>
        </form>
      </CardContent>
      <CardFooter className="justify-center border-t border-border bg-surface-muted/30 pt-4 text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link href="/login" className="ml-1 font-medium text-accent hover:underline">
          Sign in
        </Link>
      </CardFooter>
    </Card>
  );
}
