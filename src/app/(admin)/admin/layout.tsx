import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { checkIsAdmin, getAuthenticatedUser } from "@/lib/security/permissions";
import { LogoutButton } from "@/features/auth/components/logout-button";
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
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center gap-4">
            <Link href="/admin" className="text-sm font-semibold text-foreground">
              Admin Console
            </Link>
            <nav
              aria-label="Admin navigation"
              className="flex flex-wrap items-center gap-3 text-xs"
            >
              <Link href="/admin" className="text-muted-foreground hover:text-foreground">
                Overview
              </Link>
              <Link href="/admin/products" className="text-muted-foreground hover:text-foreground">
                Products
              </Link>
              <Link
                href="/admin/categories"
                className="text-muted-foreground hover:text-foreground"
              >
                Categories
              </Link>
              <Link href="/admin/inventory" className="text-muted-foreground hover:text-foreground">
                Inventory
              </Link>
              <Link href="/admin/orders" className="text-muted-foreground hover:text-foreground">
                Orders
              </Link>
              <Link href="/admin/inquiries" className="text-muted-foreground hover:text-foreground">
                Inquiries
              </Link>
              <Link href="/admin/coupons" className="text-muted-foreground hover:text-foreground">
                Coupons
              </Link>
              <Link href="/admin/customers" className="text-muted-foreground hover:text-foreground">
                Customers
              </Link>
              <Link href="/admin/analytics" className="text-muted-foreground hover:text-foreground">
                Analytics
              </Link>
              <Link href="/admin/settings" className="text-muted-foreground hover:text-foreground">
                Settings
              </Link>
            </nav>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden text-xs text-muted-foreground sm:inline">{user.email}</span>
            <Link href="/" className="text-xs text-muted-foreground hover:text-foreground">
              Storefront
            </Link>
            <LogoutButton />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">{children}</main>
    </div>
  );
}
