import Link from "next/link";
import { ArrowRight, MessageCircle, ShieldCheck, Sparkles, Truck } from "lucide-react";
import { siteConfig } from "@/config/site";
import { buildStoreMetadata } from "@/lib/seo/metadata";
import { buildOrganizationJsonLd } from "@/lib/seo/structured-data";
import { getCatalogProducts } from "@/features/products/queries";
import { ProductGrid } from "@/features/products/components/product-grid";
import { GsapHero } from "@/components/motion/gsap-hero";
import { GsapReveal } from "@/components/motion/gsap-reveal";
import { JsonLd } from "@/components/seo/json-ld";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata = buildStoreMetadata({
  title: siteConfig.name,
  description: siteConfig.description,
  path: "/",
});

export default async function HomePage() {
  const catalog = await getCatalogProducts({ pageSize: 6 });

  return (
    <div className="mx-auto max-w-7xl space-y-20 px-4 py-10 sm:px-6 lg:px-8 lg:py-16">
      <JsonLd data={buildOrganizationJsonLd()} />

      <section
        aria-labelledby="storefront-heading"
        className="relative overflow-hidden rounded-3xl border border-border bg-surface p-8 shadow-[var(--shadow-card)] sm:p-12 lg:p-16"
      >
        <div className="atelier-grid-bg pointer-events-none absolute inset-0 opacity-45" />
        <GsapHero className="relative grid items-center gap-10 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <p
              data-hero-item
              className="inline-flex items-center gap-2 rounded-full border border-border bg-surface-muted px-3.5 py-1 text-xs font-semibold tracking-widest text-accent uppercase"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Tunisia · WhatsApp-First Concierge
            </p>
            <h1
              id="storefront-heading"
              data-hero-item
              className="font-display text-4xl font-semibold tracking-tight text-foreground sm:text-6xl"
            >
              {siteConfig.name}
            </h1>
            <p
              data-hero-item
              className="max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg"
            >
              {siteConfig.description} Explore our curated catalog, choose your preferred variant,
              and connect directly with the store owner on WhatsApp for pricing and delivery.
            </p>
            <div data-hero-item className="flex flex-wrap gap-3 pt-1">
              <Button asChild size="lg">
                <Link href="/shop">
                  Browse Catalog
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
              <Button variant="outline" size="lg" asChild>
                <Link href="/account">Customer Account</Link>
              </Button>
            </div>
          </div>

          <div
            data-hero-item
            className="rounded-2xl border border-border bg-surface-muted/85 p-6 backdrop-blur-sm lg:col-span-5"
          >
            <p className="text-xs font-semibold tracking-widest text-muted-foreground uppercase">
              Direct Inquiry Flow
            </p>
            <ol className="mt-4 space-y-4 text-sm">
              <li className="flex items-start gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
                  1
                </span>
                <div>
                  <p className="font-medium text-foreground">Select product &amp; variant</p>
                  <p className="text-xs text-muted-foreground">
                    Live stock status without guesswork.
                  </p>
                </div>
              </li>
              <li className="flex items-start gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-semibold text-accent-foreground">
                  2
                </span>
                <div>
                  <p className="font-medium text-foreground">Message us on WhatsApp</p>
                  <p className="text-xs text-muted-foreground">
                    Prefilled inquiry with SKU and quantity.
                  </p>
                </div>
              </li>
              <li className="flex items-start gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-whatsapp text-xs font-semibold text-whatsapp-foreground">
                  3
                </span>
                <div>
                  <p className="font-medium text-foreground">Confirm price &amp; delivery</p>
                  <p className="text-xs text-muted-foreground">
                    Personal confirmation directly with the store owner.
                  </p>
                </div>
              </li>
            </ol>
          </div>
        </GsapHero>
      </section>

      {catalog.dataSource === "dev-fixtures" && (
        <div
          role="status"
          className="rounded-xl border border-border bg-surface-muted px-4 py-3 text-xs text-muted-foreground"
        >
          Showing development-only placeholder catalog fixtures (`Product 01`–`Product 04`). Connect
          and migrate Supabase to load live catalog data.
        </div>
      )}

      {catalog.dataSource === "unavailable" && (
        <div
          role="status"
          className="rounded-xl border border-border bg-surface-muted px-4 py-3 text-sm text-muted-foreground"
        >
          Catalog data is not yet available. Apply database migrations and seed/publish products to
          populate the live storefront.
        </div>
      )}

      {catalog.categories.length > 0 && (
        <GsapReveal staggerSelector="[data-cat-card]">
          <section aria-labelledby="categories-heading" className="space-y-6">
            <div className="flex items-end justify-between gap-4 border-b border-border pb-4">
              <div>
                <p className="text-xs font-semibold tracking-widest text-accent uppercase">
                  Curated Collections
                </p>
                <h2 id="categories-heading" className="font-display text-3xl font-semibold">
                  Categories
                </h2>
              </div>
              <Link
                href="/shop"
                className="text-sm font-medium text-muted-foreground transition-colors hover:text-accent"
              >
                View all
              </Link>
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              {catalog.categories.map((category) => (
                <Card
                  key={category.id}
                  data-cat-card
                  className="group transition-all duration-200 hover:-translate-y-0.5 hover:border-accent/40 hover:shadow-[var(--shadow-card)]"
                >
                  <CardHeader className="flex flex-row items-center justify-between gap-4">
                    <div className="space-y-1.5">
                      <CardTitle className="font-display text-2xl">
                        <Link href={`/categories/${category.slug}`} className="hover:underline">
                          {category.name}
                        </Link>
                      </CardTitle>
                      <CardDescription>
                        {category.description || "Browse items in this category."}
                      </CardDescription>
                    </div>
                    <ArrowRight
                      className="h-5 w-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:text-accent"
                      aria-hidden="true"
                    />
                  </CardHeader>
                </Card>
              ))}
            </div>
          </section>
        </GsapReveal>
      )}

      <section aria-labelledby="featured-heading" className="space-y-6">
        <div className="flex items-end justify-between gap-4 border-b border-border pb-4">
          <div>
            <p className="text-xs font-semibold tracking-widest text-accent uppercase">
              Selected Pieces
            </p>
            <h2 id="featured-heading" className="font-display text-3xl font-semibold">
              Featured Products
            </h2>
          </div>
          <Link
            href="/shop"
            className="text-sm font-medium text-muted-foreground transition-colors hover:text-accent"
          >
            Browse all ({catalog.totalCount})
          </Link>
        </div>
        <ProductGrid items={catalog.items} />
      </section>

      <GsapReveal staggerSelector="[data-pillar]">
        <section
          aria-labelledby="storefront-capabilities-heading"
          className="grid gap-6 md:grid-cols-3"
        >
          <h2 id="storefront-capabilities-heading" className="sr-only">
            Storefront experience highlights
          </h2>
          <Card data-pillar className="bg-surface-muted/50">
            <CardHeader className="space-y-3">
              <MessageCircle className="h-5 w-5 text-whatsapp" aria-hidden="true" />
              <CardTitle className="text-base">WhatsApp Concierge</CardTitle>
              <CardDescription>
                Discuss pricing, sizing, and delivery directly with the store owner before
                confirming.
              </CardDescription>
            </CardHeader>
          </Card>
          <Card data-pillar className="bg-surface-muted/50">
            <CardHeader className="space-y-3">
              <ShieldCheck className="h-5 w-5 text-accent" aria-hidden="true" />
              <CardTitle className="text-base">Verified Stock Status</CardTitle>
              <CardDescription>
                Clear availability indicators for every product variant before you inquire.
              </CardDescription>
            </CardHeader>
          </Card>
          <Card data-pillar className="bg-surface-muted/50">
            <CardHeader className="space-y-3">
              <Truck className="h-5 w-5 text-foreground" aria-hidden="true" />
              <CardTitle className="text-base">Tunisia &amp; International Ready</CardTitle>
              <CardDescription>
                Supports Tunisian and international phone numbers with manual delivery coordination.
              </CardDescription>
            </CardHeader>
          </Card>
        </section>
      </GsapReveal>
    </div>
  );
}
