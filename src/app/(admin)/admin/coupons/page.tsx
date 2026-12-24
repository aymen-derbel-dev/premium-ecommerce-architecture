import type { Metadata } from "next";
import { requireAdminPageAccess } from "@/lib/security/permissions";
import { getAdminCoupons } from "@/features/admin/queries";
import { adminPaginationSchema } from "@/features/admin/schemas";
import { CouponManager } from "@/features/admin/components/coupon-manager";
import { AdminPagination } from "@/features/admin/components/admin-pagination";
import { EmptyState } from "@/components/feedback/empty-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const metadata: Metadata = {
  title: "Admin Coupons",
};

export default async function AdminCouponsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string }>;
}) {
  if (!(await requireAdminPageAccess("/admin/coupons"))) {
    return null;
  }

  const raw = await searchParams;
  const parsed = adminPaginationSchema.safeParse({ q: raw.q, page: raw.page });
  const q = parsed.success ? parsed.data.q : undefined;
  const page = parsed.success ? parsed.data.page : 1;

  const { coupons, total, totalPages, unavailable } = await getAdminCoupons({ q, page });

  return (
    <div className="space-y-6">
      <div className="space-y-1 border-b border-border pb-5">
        <p className="text-xs font-semibold tracking-widest text-accent uppercase">Promotions</p>
        <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
          Coupons
        </h1>
        <p className="text-sm text-muted-foreground">
          Create and manage promotional codes without modifying server-tracked redemption counts.
        </p>
      </div>

      <form
        method="GET"
        className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-surface-muted/45 p-3"
      >
        <Input
          name="q"
          defaultValue={q ?? ""}
          placeholder="Search coupon code..."
          className="max-w-xs"
          aria-label="Search coupons"
        />
        <Button type="submit" variant="outline">
          Search
        </Button>
      </form>

      {unavailable ? (
        <EmptyState
          title="Coupons unavailable"
          description="Apply Supabase database migrations to manage coupons."
        />
      ) : (
        <div className="space-y-4">
          <CouponManager coupons={coupons} />
          <AdminPagination
            basePath="/admin/coupons"
            page={page}
            totalPages={totalPages}
            total={total}
            searchParams={{ q }}
          />
        </div>
      )}
    </div>
  );
}
