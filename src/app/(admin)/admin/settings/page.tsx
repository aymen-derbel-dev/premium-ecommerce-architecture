import type { Metadata } from "next";
import { requireAdminPageAccess } from "@/lib/security/permissions";
import { getAdminStoreSettings } from "@/features/admin/queries";
import { siteConfig } from "@/config/site";
import { unconfiguredPaymentAdapter } from "@/lib/payments/provider";
import { StoreSettingsForm } from "@/features/admin/components/store-settings-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Admin Settings",
};

export default async function AdminSettingsPage() {
  if (!(await requireAdminPageAccess("/admin/settings"))) {
    return null;
  }

  const { settings, unavailable } = await getAdminStoreSettings();
  const effectiveNumber = settings.whatsappNumber ?? siteConfig.features.whatsappNumber;

  return (
    <div className="space-y-6">
      <div className="space-y-1 border-b border-border pb-5">
        <p className="text-xs font-semibold tracking-widest text-accent uppercase">Configuration</p>
        <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
          Store Settings
        </h1>
        <p className="text-sm text-muted-foreground">
          WhatsApp-first storefront configuration, internal currency, and payment boundary.
        </p>
      </div>

      <StoreSettingsForm settings={settings} unavailable={unavailable} />

      <div className="grid gap-4 md:grid-cols-2">
        <Card className="shadow-[var(--shadow-soft)]">
          <CardHeader className="border-b border-border/60 bg-surface-muted/35 pb-4">
            <CardTitle className="font-display text-xl">Storefront Configuration</CardTitle>
            <CardDescription>Defined in src/config/site.ts &amp; store_settings</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 pt-5 text-sm text-muted-foreground">
            <p>
              Store Name: <span className="font-medium text-foreground">{siteConfig.name}</span>
            </p>
            <p>
              Internal Business Currency:{" "}
              <span className="font-medium text-foreground">
                {settings.defaultCurrency} (hidden on public storefront)
              </span>
            </p>
            <p>
              Effective WhatsApp Number:{" "}
              <span className="font-medium text-foreground">
                {effectiveNumber ?? "Not configured (required)"}
              </span>
            </p>
          </CardContent>
        </Card>

        <Card className="shadow-[var(--shadow-soft)]">
          <CardHeader className="border-b border-border/60 bg-surface-muted/35 pb-4">
            <CardTitle className="font-display text-xl">Payment Provider Boundary</CardTitle>
            <CardDescription>Defined in src/lib/payments/provider.ts</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 pt-5 text-sm text-muted-foreground">
            <p>
              Provider:{" "}
              <span className="font-medium text-foreground">
                {unconfiguredPaymentAdapter.providerId}
              </span>
            </p>
            <p>
              Status:{" "}
              <span className="font-medium text-foreground">
                Online payments disabled (WhatsApp-first manual confirmation)
              </span>
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
