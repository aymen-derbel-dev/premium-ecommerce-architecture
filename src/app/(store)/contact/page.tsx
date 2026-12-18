import { MessageCircle } from "lucide-react";
import { buildStoreMetadata } from "@/lib/seo/metadata";
import { getPublicStoreSettings } from "@/lib/store-settings";
import { buildGeneralWhatsAppUrl } from "@/lib/whatsapp";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata = buildStoreMetadata({
  title: "Contact",
  description: "Storefront WhatsApp contact channel and support information.",
  path: "/contact",
});

export default async function ContactPage() {
  const settings = await getPublicStoreSettings();
  const whatsappUrl = settings.whatsappEnabled
    ? buildGeneralWhatsAppUrl(undefined, settings.whatsappNumber)
    : null;

  return (
    <div className="mx-auto max-w-3xl space-y-8 px-4 py-12 sm:px-6 lg:px-8">
      <div className="space-y-2 border-b border-border pb-6">
        <p className="text-xs font-semibold tracking-widest text-accent uppercase">Concierge</p>
        <h1 className="font-display text-4xl font-semibold tracking-tight text-foreground">
          Contact Us
        </h1>
        <p className="text-base text-muted-foreground">
          Reach out directly on WhatsApp to discuss product availability, pricing, and delivery.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>WhatsApp Business Support</CardTitle>
          <CardDescription>
            {whatsappUrl
              ? "Direct WhatsApp messaging is active."
              : "WhatsApp business contact number has not been configured yet."}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {whatsappUrl ? (
            <Button asChild size="lg" variant="whatsapp">
              <a href={whatsappUrl} target="_blank" rel="noopener noreferrer">
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
                Contact us on WhatsApp
              </a>
            </Button>
          ) : (
            <p className="text-sm text-muted-foreground">
              The store administrator can configure the WhatsApp business number in Admin Settings.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
