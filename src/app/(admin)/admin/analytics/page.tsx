import type { Metadata } from "next";
import { requireAdminPageAccess } from "@/lib/security/permissions";
import { getAdminAnalytics } from "@/features/admin/queries";
import { formatPrice } from "@/lib/utils";
import { EmptyState } from "@/components/feedback/empty-state";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Admin Analytics",
};

export default async function AdminAnalyticsPage() {
  if (!(await requireAdminPageAccess("/admin/analytics"))) {
    return null;
  }

  const { statusCounts, revenueByCurrency, totalOrders, unavailable } = await getAdminAnalytics();

  if (unavailable) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">Analytics</h1>
        <EmptyState
          title="Analytics unavailable"
          description="Apply Supabase database migrations to compute order analytics."
        />
      </div>
    );
  }

  const revenueEntries = Object.entries(revenueByCurrency);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">Analytics</h1>
        <p className="text-sm text-muted-foreground">
          Order distribution and non-cancelled order totals grouped by currency.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Orders
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold text-foreground">{totalOrders}</p>
          </CardContent>
        </Card>

        {revenueEntries.length === 0 ? (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Order Volume
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">No non-cancelled orders recorded.</p>
            </CardContent>
          </Card>
        ) : (
          revenueEntries.map(([currency, totalMinor]) => (
            <Card key={currency}>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Volume ({currency})
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-semibold text-foreground">
                  {formatPrice(totalMinor, currency)}
                </p>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Orders by Status</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-5">
          {(Object.entries(statusCounts) as Array<[string, number]>).map(([status, count]) => (
            <div key={status} className="rounded-lg border border-border p-3">
              <p className="text-xs uppercase text-muted-foreground">{status}</p>
              <p className="text-xl font-semibold text-foreground">{count}</p>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
