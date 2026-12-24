import type { Metadata } from "next";
import Link from "next/link";
import { MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Verify Email",
};

export default function VerifyEmailPage() {
  return (
    <Card className="overflow-hidden border-border shadow-[var(--shadow-card)]">
      <CardHeader className="space-y-3 border-b border-border/70 bg-surface-muted/50 pb-5">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-surface shadow-sm">
          <MailCheck className="h-5 w-5 text-accent" aria-hidden="true" />
        </div>
        <p className="text-xs font-semibold tracking-widest text-accent uppercase">
          Email Verification
        </p>
        <CardTitle className="font-display text-3xl">Check your email</CardTitle>
        <CardDescription>
          We sent a verification link to your email address. Open the link to activate your account.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap gap-3 pt-6">
        <Button asChild>
          <Link href="/login">Return to Sign In</Link>
        </Button>
      </CardContent>
    </Card>
  );
}
