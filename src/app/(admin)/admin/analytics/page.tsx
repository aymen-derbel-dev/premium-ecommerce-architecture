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
        <div className="space-y-1 border-b border-border pb-5">
          <p className="text-xs font-semibold tracking-widest text-accent uppercase">Reporting</p>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            Analytics
          </h1>
        </div>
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
      <div className="space-y-1 border-b border-border pb-5">
        <p className="text-xs font-semibold tracking-widest text-accent uppercase">Reporting</p>
        <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
          Analytics
        </h1>
        <p className="text-sm text-muted-foreground">
          Order distribution and non-cancelled order totals grouped by currency.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Card className="shadow-[var(--shadow-soft)]">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              Total Orders
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="font-display text-3xl font-semibold text-foreground tabular-nums">
              {totalOrders}
            </p>
          </CardContent>
        </Card>

        {revenueEntries.length === 0 ? (
          <Card className="shadow-[var(--shadow-soft)]">
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                Order Volume
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">No non-cancelled orders recorded.</p>
            </CardContent>
          </Card>
        ) : (
          revenueEntries.map(([currency, totalMinor]) => (
            <Card key={currency} className="shadow-[var(--shadow-soft)]">
              <CardHeader className="pb-2">
                <CardTitle className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                  Volume ({currency})
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="font-display text-3xl font-semibold text-foreground tabular-nums">
                  {formatPrice(totalMinor, currency)}
                </p>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      <Card className="shadow-[var(--shadow-soft)]">
        <CardHeader>
          <CardTitle className="font-display text-xl">Orders by Status</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-5">
          {(Object.entries(statusCounts) as Array<[string, number]>).map(([status, count]) => (
            <div key={status} className="rounded-lg border border-border bg-surface-muted/40 p-3.5">
              <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                {status}
              </p>
              <p className="mt-1 font-display text-2xl font-semibold text-foreground tabular-nums">
                {count}
              </p>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
