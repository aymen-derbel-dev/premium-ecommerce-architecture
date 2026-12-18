"use client";

import { useRouter, useSearchParams } from "next/navigation";
import type { CatalogSortOption } from "@/features/products/types";

export function ProductSort({ basePath = "/shop" }: { basePath?: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const currentSort = (searchParams.get("sort") as CatalogSortOption) ?? "featured";

  function handleSortChange(value: string) {
    const next = new URLSearchParams(searchParams.toString());
    if (value === "featured") {
      next.delete("sort");
    } else {
      next.set("sort", value);
    }
    next.delete("page");
    const qs = next.toString();
    router.push(qs ? `${basePath}?${qs}` : basePath);
  }

  return (
    <div className="flex items-center gap-2">
      <label htmlFor="catalog-sort" className="text-xs font-medium text-muted-foreground">
        Sort by
      </label>
      <select
        id="catalog-sort"
        value={currentSort}
        onChange={(e) => handleSortChange(e.target.value)}
        className="h-9 rounded-md border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <option value="featured">Featured</option>
        <option value="newest">Newest</option>
      </select>
    </div>
  );
}
