import { buildStoreMetadata } from "@/lib/seo/metadata";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata = buildStoreMetadata({
  title: "Terms of Service",
  description: "Placeholder terms of service for the storefront.",
  path: "/policies/terms",
});

export default function TermsPolicyPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-8 px-4 py-12 sm:px-6 lg:px-8">
      <div className="space-y-2 border-b border-border pb-6">
        <p className="text-xs font-semibold tracking-widest text-accent uppercase">
          Store Policies
        </p>
        <h1 className="font-display text-4xl font-semibold tracking-tight text-foreground">
          Terms of Service
        </h1>
      </div>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Inquiries &amp; Acceptance</CardTitle>
        </CardHeader>
        <CardContent className="text-sm leading-relaxed text-muted-foreground">
          Storefront terms, pricing rules, and order acceptance conditions will be published here
          once final business policies are approved.
        </CardContent>
      </Card>
    </div>
  );
}
