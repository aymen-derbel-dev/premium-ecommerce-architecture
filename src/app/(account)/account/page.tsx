import type { Metadata } from "next";
import Link from "next/link";
import { requireAuth } from "@/lib/security/permissions";
import { getOwnProfile } from "@/features/auth/queries";
import { getOwnOrders } from "@/features/orders/queries";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Account Overview",
};

export default async function AccountOverviewPage() {
  await requireAuth("/account");
  const [{ profile }, { orders }] = await Promise.all([getOwnProfile(), getOwnOrders()]);

  return (
    <div className="space-y-6">
      <div className="space-y-1 border-b border-border pb-4">
        <h2 className="font-display text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          Account Overview
        </h2>
        <p className="text-sm text-muted-foreground">
          Signed in as {profile?.email ?? "customer"}. Manage your profile, addresses, and orders.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card className="transition-colors hover:border-accent/40">
          <CardHeader>
            <CardTitle className="font-display text-xl">Profile</CardTitle>
            <CardDescription>
              {profile?.fullName ? profile.fullName : "Add your name and contact phone."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" size="sm" asChild>
              <Link href="/account/profile">Manage profile</Link>
            </Button>
          </CardContent>
        </Card>

        <Card className="transition-colors hover:border-accent/40">
          <CardHeader>
            <CardTitle className="font-display text-xl">Order History</CardTitle>
            <CardDescription className="tabular-nums">
              {orders.length} {orders.length === 1 ? "order" : "orders"} associated with your
              account.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" size="sm" asChild>
              <Link href="/account/orders">View orders</Link>
            </Button>
          </CardContent>
        </Card>

        <Card className="transition-colors hover:border-accent/40">
          <CardHeader>
            <CardTitle className="font-display text-xl">Addresses</CardTitle>
            <CardDescription>Saved shipping and billing locations.</CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" size="sm" asChild>
              <Link href="/account/addresses">Manage addresses</Link>
            </Button>
          </CardContent>
        </Card>

        <Card className="transition-colors hover:border-accent/40">
          <CardHeader>
            <CardTitle className="font-display text-xl">Security</CardTitle>
            <CardDescription>Update your password and review session status.</CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" size="sm" asChild>
              <Link href="/account/security">Security settings</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
