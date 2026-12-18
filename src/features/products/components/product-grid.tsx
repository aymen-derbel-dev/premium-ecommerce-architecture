import Link from "next/link";
import type { ProductListItem } from "@/features/products/types";
import { ProductCard } from "@/features/products/components/product-card";
import { GsapReveal } from "@/components/motion/gsap-reveal";
import { EmptyState } from "@/components/feedback/empty-state";
import { Button } from "@/components/ui/button";

export function ProductGrid({
  items,
  emptyTitle = "No products found",
  emptyDescription = "Try adjusting your search or filter criteria.",
  resetHref = "/shop",
}: {
  items: ProductListItem[];
  emptyTitle?: string;
  emptyDescription?: string;
  resetHref?: string;
}) {
  if (items.length === 0) {
    return (
      <EmptyState
        title={emptyTitle}
        description={emptyDescription}
        action={
          <Button variant="outline" asChild>
            <Link href={resetHref}>View all products</Link>
          </Button>
        }
      />
    );
  }

  return (
    <GsapReveal staggerSelector="[data-product-card]">
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>
    </GsapReveal>
  );
}
