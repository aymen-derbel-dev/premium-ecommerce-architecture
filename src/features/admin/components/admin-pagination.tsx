import Link from "next/link";
import { Button } from "@/components/ui/button";

interface AdminPaginationProps {
  basePath: string;
  page: number;
  totalPages: number;
  total: number;
  searchParams?: Record<string, string | undefined>;
}

export function AdminPagination({
  basePath,
  page,
  totalPages,
  total,
  searchParams = {},
}: AdminPaginationProps) {
  if (totalPages <= 1 && total === 0) return null;

  const buildHref = (targetPage: number) => {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(searchParams)) {
      if (v) sp.set(k, v);
    }
    sp.set("page", String(targetPage));
    return `${basePath}?${sp.toString()}`;
  };

  return (
    <nav
      aria-label="Pagination"
      className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4 text-sm text-muted-foreground"
    >
      <span>
        Page {page} of {totalPages} ({total} total)
      </span>
      <div className="flex items-center gap-2">
        {page > 1 ? (
          <Button variant="outline" size="sm" asChild>
            <Link href={buildHref(page - 1)}>Previous</Link>
          </Button>
        ) : (
          <Button variant="outline" size="sm" disabled>
            Previous
          </Button>
        )}
        {page < totalPages ? (
          <Button variant="outline" size="sm" asChild>
            <Link href={buildHref(page + 1)}>Next</Link>
          </Button>
        ) : (
          <Button variant="outline" size="sm" disabled>
            Next
          </Button>
        )}
      </div>
    </nav>
  );
}
