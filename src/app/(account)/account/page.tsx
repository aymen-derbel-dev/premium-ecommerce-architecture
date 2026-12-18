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
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">Account Overview</h1>
        <p className="text-sm text-muted-foreground">
          Signed in as {profile?.email ?? "customer"}. Manage your profile, addresses, and orders.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Profile</CardTitle>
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

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Order History</CardTitle>
            <CardDescription>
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

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Addresses</CardTitle>
            <CardDescription>Saved shipping and billing locations.</CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" size="sm" asChild>
              <Link href="/account/addresses">Manage addresses</Link>
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Security</CardTitle>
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
