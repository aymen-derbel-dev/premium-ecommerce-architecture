import type { Metadata } from "next";
import { requireAdminPageAccess } from "@/lib/security/permissions";
import { getAdminCustomers } from "@/features/admin/queries";
import { adminPaginationSchema } from "@/features/admin/schemas";
import { AdminPagination } from "@/features/admin/components/admin-pagination";
import { EmptyState } from "@/components/feedback/empty-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const metadata: Metadata = {
  title: "Admin Customers",
};

export default async function AdminCustomersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string }>;
}) {
  if (!(await requireAdminPageAccess("/admin/customers"))) {
    return null;
  }

  const raw = await searchParams;
  const parsed = adminPaginationSchema.safeParse({ q: raw.q, page: raw.page });
  const q = parsed.success ? parsed.data.q : undefined;
  const page = parsed.success ? parsed.data.page : 1;

  const { customers, total, totalPages, unavailable } = await getAdminCustomers({ q, page });

  return (
    <div className="space-y-6">
      <div className="space-y-1 border-b border-border pb-5">
        <p className="text-xs font-semibold tracking-widest text-accent uppercase">Directory</p>
        <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
          Customers
        </h1>
        <p className="text-sm text-muted-foreground">
          Registered customer profiles (read-only operational view).
        </p>
      </div>

      <form
        method="GET"
        className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-surface-muted/45 p-3"
      >
        <Input
          name="q"
          defaultValue={q ?? ""}
          placeholder="Search email or name..."
          className="max-w-xs"
          aria-label="Search customers"
        />
        <Button type="submit" variant="outline">
          Search
        </Button>
      </form>

      {unavailable ? (
        <EmptyState
          title="Customers unavailable"
          description="Apply Supabase database migrations to view customer profiles."
        />
      ) : customers.length === 0 ? (
        <EmptyState
          title="No customers found"
          description="No customer profiles match the current search."
        />
      ) : (
        <div className="space-y-4">
          <div className="overflow-x-auto rounded-xl border border-border bg-surface shadow-[var(--shadow-soft)]">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-surface-muted/70 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                <tr>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Phone</th>
                  <th className="px-4 py-3">Joined</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {customers.map((c) => (
                  <tr key={c.id} className="transition-colors hover:bg-surface-muted/35">
                    <td className="px-4 py-3 font-medium text-foreground">{c.email}</td>
                    <td className="px-4 py-3 text-muted-foreground">{c.fullName ?? "—"}</td>
                    <td className="px-4 py-3 text-muted-foreground">{c.phone ?? "—"}</td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {new Date(c.createdAt).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <AdminPagination
            basePath="/admin/customers"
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
