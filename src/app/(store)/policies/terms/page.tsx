import { buildStoreMetadata } from "@/lib/seo/metadata";

export const metadata = buildStoreMetadata({
  title: "Terms of Service",
  description: "Placeholder terms of service for the storefront.",
  path: "/policies/terms",
});

export default function TermsPolicyPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-4 px-4 py-12 sm:px-6 lg:px-8">
      <h1 className="text-3xl font-semibold tracking-tight text-foreground">Terms of Service</h1>
      <p className="text-sm leading-relaxed text-muted-foreground">
        Storefront terms, pricing rules, and order acceptance conditions will be published here once
        final business policies are approved.
      </p>
    </div>
  );
}
