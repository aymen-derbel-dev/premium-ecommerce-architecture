import { buildStoreMetadata } from "@/lib/seo/metadata";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata = buildStoreMetadata({
  title: "Shipping Policy",
  description: "Delivery coordination and shipping policy.",
  path: "/policies/shipping",
});

export default function ShippingPolicyPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-8 px-4 py-12 sm:px-6 lg:px-8">
      <div className="space-y-2 border-b border-border pb-6">
        <p className="text-xs font-semibold tracking-widest text-accent uppercase">
          Store Policies
        </p>
        <h1 className="font-display text-4xl font-semibold tracking-tight text-foreground">
          Shipping Policy
        </h1>
      </div>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Tunisia &amp; Manual Delivery Coordination</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm leading-relaxed text-muted-foreground">
          <p>
            Delivery areas, shipping methods, and delivery fees are confirmed directly with the
            store owner during your WhatsApp inquiry before an order is finalized.
          </p>
          <p>
            Specific carrier timeframes and regional terms will be published here once finalized by
            the store owner.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
