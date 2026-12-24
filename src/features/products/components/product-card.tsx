import Link from "next/link";
import { ArrowUpRight, MessageCircle } from "lucide-react";
import type { ProductListItem } from "@/features/products/types";
import { StockBadge } from "@/features/products/components/stock-badge";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";

export function ProductCard({ product }: { product: ProductListItem }) {
  const parts = product.name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0]?.[0] ?? "";
  const second = parts[1] ?? "";
  const monogram = (
    /^\d+$/.test(second) ? `${first}${second}` : `${first}${second[0] ?? ""}`
  ).toUpperCase();

  return (
    <Card
      data-product-card
      className="group flex h-full flex-col justify-between overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:border-accent/40 hover:shadow-[var(--shadow-card)]"
    >
      <div>
        <div className="atelier-grid-bg relative flex h-32 items-end justify-between border-b border-border bg-surface-muted/75 p-5">
          <span className="font-display text-4xl font-semibold tracking-tight text-foreground/20 transition-colors group-hover:text-accent/35">
            {monogram}
          </span>
          <StockBadge status={product.overallStockStatus} />
        </div>

        <CardHeader className="space-y-2 pb-3">
          <span className="text-[11px] font-semibold tracking-widest text-accent uppercase">
            {product.categories.map((c) => c.name).join(" · ") || "Catalog"}
          </span>
          <CardTitle className="font-display text-2xl">
            <Link
              href={`/shop/${product.slug}`}
              className="inline-flex items-center gap-1.5 hover:underline focus-visible:outline-none"
            >
              {product.name}
              <ArrowUpRight
                className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-accent"
                aria-hidden="true"
              />
            </Link>
          </CardTitle>
        </CardHeader>

        <CardContent>
          <p className="line-clamp-3 text-sm leading-relaxed text-muted-foreground">
            {product.shortDescription || "View product details and available variants."}
          </p>
        </CardContent>
      </div>

      <CardFooter className="flex items-center justify-between border-t border-border/80 bg-surface-muted/35 pt-4 pb-4">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-whatsapp">
          <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
          Contact on WhatsApp
        </span>
        <span className="text-xs text-muted-foreground">
          {product.variantsCount} {product.variantsCount === 1 ? "variant" : "variants"}
        </span>
      </CardFooter>
    </Card>
  );
}
