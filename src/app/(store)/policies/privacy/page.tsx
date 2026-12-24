import { buildStoreMetadata } from "@/lib/seo/metadata";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata = buildStoreMetadata({
  title: "Privacy Policy",
  description: "Placeholder privacy policy for the storefront.",
  path: "/policies/privacy",
});

export default function PrivacyPolicyPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-8 px-4 py-12 sm:px-6 lg:px-8">
      <div className="space-y-2 border-b border-border pb-6">
        <p className="text-xs font-semibold tracking-widest text-accent uppercase">
          Store Policies
        </p>
        <h1 className="font-display text-4xl font-semibold tracking-tight text-foreground">
          Privacy Policy
        </h1>
      </div>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Local State &amp; Data Handling</CardTitle>
        </CardHeader>
        <CardContent className="text-sm leading-relaxed text-muted-foreground">
          Browser cart and wishlist state remain local to your device. Server-side data handling and
          privacy disclosures will be finalized alongside authentication and order processing.
        </CardContent>
      </Card>
    </div>
  );
}
