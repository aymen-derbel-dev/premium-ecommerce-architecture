import type { Metadata } from "next";
import Link from "next/link";
import { requireAuth } from "@/lib/security/permissions";
import { LogoutButton } from "@/features/auth/components/logout-button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Account Security",
};

export default async function AccountSecurityPage() {
  const { user, role } = await requireAuth("/account/security");

  return (
    <div className="space-y-6">
      <div className="space-y-1 border-b border-border pb-4">
        <h2 className="font-display text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          Security
        </h2>
        <p className="text-sm text-muted-foreground">Manage your password and active session.</p>
      </div>

      <Card className="shadow-[var(--shadow-soft)]">
        <CardHeader>
          <CardTitle className="text-base">Active Session</CardTitle>
          <CardDescription>
            Signed in as {user.email} ({role})
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <Button variant="outline" size="sm" asChild>
            <Link href="/reset-password">Change password</Link>
          </Button>
          <LogoutButton />
        </CardContent>
      </Card>
    </div>
  );
}
