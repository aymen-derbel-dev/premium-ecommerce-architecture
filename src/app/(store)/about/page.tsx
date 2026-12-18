import Link from "next/link";
import { ArrowRight, MessageCircle, ShieldCheck, Truck } from "lucide-react";
import { buildStoreMetadata } from "@/lib/seo/metadata";
import { siteConfig } from "@/config/site";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata = buildStoreMetadata({
  title: "About",
  description: "Overview of our WhatsApp-first storefront experience.",
  path: "/about",
});

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-10 px-4 py-12 sm:px-6 lg:px-8">
      <div className="space-y-4 border-b border-border pb-8">
        <p className="text-xs font-semibold tracking-widest text-accent uppercase">Our Approach</p>
        <h1 className="font-display text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
          About {siteConfig.name}
        </h1>
        <p className="max-w-2xl text-base leading-relaxed text-muted-foreground">
          {siteConfig.name} is a Tunisia-focused storefront built around direct, personal
          conversations. Browse available products, check stock status, and message the store owner
          on WhatsApp to confirm pricing and delivery.
        </p>
      </div>

      <div className="grid gap-5 sm:grid-cols-3">
        <Card className="bg-surface-muted/40">
          <CardHeader className="space-y-2">
            <MessageCircle className="h-5 w-5 text-whatsapp" aria-hidden="true" />
            <CardTitle className="text-base">Direct WhatsApp</CardTitle>
            <CardDescription>
              Ask questions, confirm pricing, and arrange delivery directly with the store.
            </CardDescription>
          </CardHeader>
        </Card>
        <Card className="bg-surface-muted/40">
          <CardHeader className="space-y-2">
            <ShieldCheck className="h-5 w-5 text-accent" aria-hidden="true" />
            <CardTitle className="text-base">Verified Availability</CardTitle>
            <CardDescription>
              Real-time stock status badges help you inquire with confidence.
            </CardDescription>
          </CardHeader>
        </Card>
        <Card className="bg-surface-muted/40">
          <CardHeader className="space-y-2">
            <Truck className="h-5 w-5 text-foreground" aria-hidden="true" />
            <CardTitle className="text-base">Flexible Delivery</CardTitle>
            <CardDescription>
              Supports Tunisian and international phone numbers with manual confirmation.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>

      <div>
        <Button asChild size="lg">
          <Link href="/shop">
            Browse Catalog
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </Button>
      </div>
    </div>
  );
}
