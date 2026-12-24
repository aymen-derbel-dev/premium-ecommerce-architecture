import type { Metadata } from "next";
import { requireAdminPageAccess } from "@/lib/security/permissions";
import { getAdminCategories } from "@/features/admin/queries";
import { adminPaginationSchema } from "@/features/admin/schemas";
import { CategoryManager } from "@/features/admin/components/category-manager";
import { AdminPagination } from "@/features/admin/components/admin-pagination";
import { EmptyState } from "@/components/feedback/empty-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const metadata: Metadata = {
  title: "Admin Categories",
};

export default async function AdminCategoriesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string }>;
}) {
  if (!(await requireAdminPageAccess("/admin/categories"))) {
    return null;
  }

  const raw = await searchParams;
  const parsed = adminPaginationSchema.safeParse({ q: raw.q, page: raw.page });
  const q = parsed.success ? parsed.data.q : undefined;
  const page = parsed.success ? parsed.data.page : 1;

  const { categories, total, totalPages, unavailable } = await getAdminCategories({ q, page });

  return (
    <div className="space-y-6">
      <div className="space-y-1 border-b border-border pb-5">
        <p className="text-xs font-semibold tracking-widest text-accent uppercase">Catalog</p>
        <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
          Categories
        </h1>
        <p className="text-sm text-muted-foreground">
          Organize storefront categories and control their visibility.
        </p>
      </div>

      <form
        method="GET"
        className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-surface-muted/45 p-3"
      >
        <Input
          name="q"
          defaultValue={q ?? ""}
          placeholder="Search category name or slug..."
          className="max-w-xs"
          aria-label="Search categories"
        />
        <Button type="submit" variant="outline">
          Search
        </Button>
      </form>

      {unavailable ? (
        <EmptyState
          title="Categories unavailable"
          description="Apply Supabase database migrations to manage categories."
        />
      ) : (
        <div className="space-y-4">
          <CategoryManager categories={categories} />
          <AdminPagination
            basePath="/admin/categories"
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
