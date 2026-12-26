import type { Metadata } from "next";
import Link from "next/link";
import { requireAdminPageAccess } from "@/lib/security/permissions";
import { getAdminOrderCreateOptions } from "@/features/admin/queries";
import { AdminOrderCreateForm } from "@/features/admin/components/admin-order-create-form";
import { EmptyState } from "@/components/feedback/empty-state";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "New Admin Order",
};

export default async function AdminNewOrderPage({
  searchParams,
}: {
  searchParams: Promise<{ inquiryId?: string }>;
}) {
  if (!(await requireAdminPageAccess("/admin/orders/new"))) {
    return null;
  }

  const raw = await searchParams;
  const initialInquiryId = typeof raw.inquiryId === "string" ? raw.inquiryId : undefined;
  const { options, unavailable } = await getAdminOrderCreateOptions();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-5">
        <div className="space-y-1">
          <p className="text-xs font-semibold tracking-widest text-accent uppercase">
            Fulfillment · WhatsApp Agreement
          </p>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            Create Order
          </h1>
          <p className="text-sm text-muted-foreground">
            Record a pending order after agreeing on items, pricing, and delivery over WhatsApp.
          </p>
        </div>
        <Button variant="outline" asChild>
          <Link href="/admin/orders">Back to Orders</Link>
        </Button>
      </div>

      {unavailable ? (
        <EmptyState
          title="Order creation unavailable"
          description="Apply Supabase database migrations (01–18) before creating orders."
        />
      ) : (
        <AdminOrderCreateForm options={options} initialInquiryId={initialInquiryId} />
      )}
    </div>
  );
}
