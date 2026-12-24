import type { Metadata } from "next";
import { requireAdminPageAccess } from "@/lib/security/permissions";
import { getAdminInquiries } from "@/features/admin/queries";
import { adminPaginationSchema } from "@/features/admin/schemas";
import { InquiryManager } from "@/features/admin/components/inquiry-manager";
import { AdminPagination } from "@/features/admin/components/admin-pagination";
import { EmptyState } from "@/components/feedback/empty-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const metadata: Metadata = {
  title: "Admin Inquiries",
};

export default async function AdminInquiriesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; page?: string }>;
}) {
  if (!(await requireAdminPageAccess("/admin/inquiries"))) {
    return null;
  }

  const raw = await searchParams;
  const parsed = adminPaginationSchema.safeParse({ q: raw.q, page: raw.page });
  const q = parsed.success ? parsed.data.q : undefined;
  const page = parsed.success ? parsed.data.page : 1;
  const status = raw.status;

  const { inquiries, total, totalPages, unavailable } = await getAdminInquiries({
    q,
    status,
    page,
  });

  return (
    <div className="space-y-6">
      <div className="space-y-1 border-b border-border pb-5">
        <p className="text-xs font-semibold tracking-widest text-accent uppercase">WhatsApp Desk</p>
        <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
          Inquiries
        </h1>
        <p className="text-sm text-muted-foreground">
          Track WhatsApp product inquiries separately from confirmed orders.
        </p>
      </div>

      <form
        method="GET"
        className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-surface-muted/45 p-3"
      >
        <Input
          name="q"
          defaultValue={q ?? ""}
          placeholder="Search ref, customer, phone, SKU..."
          className="max-w-xs"
          aria-label="Search inquiries"
        />
        <select
          name="status"
          defaultValue={status ?? ""}
          aria-label="Filter by inquiry status"
          className="h-10 rounded-md border border-border bg-background px-3 text-sm text-foreground"
        >
          <option value="">All statuses</option>
          <option value="new">new</option>
          <option value="contacted">contacted</option>
          <option value="negotiating">negotiating</option>
          <option value="converted">converted</option>
          <option value="closed">closed</option>
        </select>
        <Button type="submit" variant="outline">
          Filter
        </Button>
      </form>

      {unavailable ? (
        <EmptyState
          title="Inquiries unavailable"
          description="Apply Supabase database migrations to manage inquiries."
        />
      ) : (
        <div className="space-y-4">
          <InquiryManager inquiries={inquiries} />
          <AdminPagination
            basePath="/admin/inquiries"
            page={page}
            totalPages={totalPages}
            total={total}
            searchParams={{ q, status }}
          />
        </div>
      )}
    </div>
  );
}
