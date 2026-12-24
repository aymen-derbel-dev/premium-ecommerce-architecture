import { buildStoreMetadata } from "@/lib/seo/metadata";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata = buildStoreMetadata({
  title: "Returns Policy",
  description: "Returns and exchanges coordination policy.",
  path: "/policies/returns",
});

export default function ReturnsPolicyPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-8 px-4 py-12 sm:px-6 lg:px-8">
      <div className="space-y-2 border-b border-border pb-6">
        <p className="text-xs font-semibold tracking-widest text-accent uppercase">
          Store Policies
        </p>
        <h1 className="font-display text-4xl font-semibold tracking-tight text-foreground">
          Returns &amp; Exchanges
        </h1>
      </div>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Direct Support</CardTitle>
        </CardHeader>
        <CardContent className="text-sm leading-relaxed text-muted-foreground">
          Return windows, item eligibility, and exchange procedures are handled directly with the
          store owner and will be detailed here once finalized.
        </CardContent>
      </Card>
    </div>
  );
}
