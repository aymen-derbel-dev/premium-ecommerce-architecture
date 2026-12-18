"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Search, X } from "lucide-react";
import type { CategoryItem } from "@/features/products/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function ProductFilters({
  categories,
  basePath = "/shop",
  hideCategorySelect = false,
}: {
  categories: CategoryItem[];
  basePath?: string;
  hideCategorySelect?: boolean;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [query, setQuery] = useState(searchParams.get("q") ?? "");

  const currentCategory = searchParams.get("category") ?? "";
  const currentStock = searchParams.get("stock") ?? "all";

  function updateParams(updates: Record<string, string | null>) {
    const next = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(updates)) {
      if (!value || value === "all") {
        next.delete(key);
      } else {
        next.set(key, value);
      }
    }
    next.delete("page");
    const qs = next.toString();
    router.push(qs ? `${basePath}?${qs}` : basePath);
  }

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    updateParams({ q: query.trim() || null });
  }

  function handleReset() {
    setQuery("");
    router.push(basePath);
  }

  const hasFilters = Boolean(
    searchParams.get("q") ||
    (!hideCategorySelect && searchParams.get("category")) ||
    searchParams.get("stock") === "in_stock" ||
    searchParams.get("sort")
  );

  return (
    <div className="space-y-4 rounded-2xl border border-border bg-surface p-5 shadow-[var(--shadow-soft)]">
      <form onSubmit={handleSearchSubmit} className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search products..."
            aria-label="Search products"
            className="pl-9"
          />
        </div>
        <Button type="submit" variant="secondary">
          Search
        </Button>
      </form>

      <div className="flex flex-wrap items-center gap-3">
        {!hideCategorySelect && (
          <div className="flex items-center gap-2">
            <label htmlFor="filter-category" className="text-xs font-medium text-muted-foreground">
              Category
            </label>
            <select
              id="filter-category"
              value={currentCategory}
              onChange={(e) => updateParams({ category: e.target.value || null })}
              className="h-9 rounded-md border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="">All categories</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.slug}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="flex items-center gap-2">
          <label htmlFor="filter-stock" className="text-xs font-medium text-muted-foreground">
            Availability
          </label>
          <select
            id="filter-stock"
            value={currentStock}
            onChange={(e) => updateParams({ stock: e.target.value })}
            className="h-9 rounded-md border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="all">All items</option>
            <option value="in_stock">In stock only</option>
          </select>
        </div>

        {hasFilters && (
          <Button type="button" variant="ghost" size="sm" onClick={handleReset}>
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            Clear filters
          </Button>
        )}
      </div>
    </div>
  );
}
