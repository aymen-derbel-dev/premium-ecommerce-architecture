import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { checkIsAdmin, getAuthenticatedUser } from "@/lib/security/permissions";
import { LogoutButton } from "@/features/auth/components/logout-button";
import { AdminNav } from "@/components/layout/admin-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const user = await getAuthenticatedUser();
  if (!user) {
    redirect("/login?next=/admin");
  }

  const isAdmin = await checkIsAdmin();
  if (!isAdmin) {
    return (
      <div className="mx-auto flex min-h-screen max-w-lg items-center justify-center px-4 py-12">
        <Card className="w-full">
          <CardHeader className="space-y-2">
            <ShieldAlert className="h-8 w-8 text-destructive" aria-hidden="true" />
            <CardTitle>Access Denied</CardTitle>
            <CardDescription>
              Administrator privileges are required to view this area.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3">
            <Button variant="outline" asChild>
              <Link href="/account">Go to Account</Link>
            </Button>
            <LogoutButton />
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-30 border-b border-border/80 bg-surface/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3.5 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Link
                href="/admin"
                className="font-display text-2xl font-semibold tracking-tight text-foreground transition-opacity hover:opacity-80"
              >
                Admin Console
              </Link>
              <span className="hidden rounded-full border border-border bg-surface-muted px-2.5 py-0.5 text-[10px] font-semibold tracking-widest text-accent uppercase sm:inline-flex">
                Operations
              </span>
            </div>
            <div className="flex items-center gap-3">
              <span className="hidden text-xs text-muted-foreground sm:inline">{user.email}</span>
              <Link
                href="/"
                className="rounded-md border border-border bg-surface-muted/60 px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:border-accent/40 hover:text-accent"
              >
                Storefront
              </Link>
              <LogoutButton />
            </div>
          </div>
          <AdminNav />
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">{children}</main>
    </div>
  );
}
