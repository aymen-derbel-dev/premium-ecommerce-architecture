import { buildStoreMetadata } from "@/lib/seo/metadata";

export const metadata = buildStoreMetadata({
  title: "Privacy Policy",
  description: "Placeholder privacy policy for the storefront.",
  path: "/policies/privacy",
});

export default function PrivacyPolicyPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-4 px-4 py-12 sm:px-6 lg:px-8">
      <h1 className="text-3xl font-semibold tracking-tight text-foreground">Privacy Policy</h1>
      <p className="text-sm leading-relaxed text-muted-foreground">
        Browser cart and wishlist state remain local to your device. Server-side data handling and
        privacy disclosures will be finalized alongside authentication and order processing.
      </p>
    </div>
  );
}
