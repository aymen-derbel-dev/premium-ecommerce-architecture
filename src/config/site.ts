export interface SiteConfig {
  name: string;
  description: string;
  defaultCurrency: string | null;
  defaultLocale: string;
  features: {
    whatsappOrdering: boolean;
    whatsappNumber: string | null;
  };
}

const envWhatsApp =
  typeof process !== "undefined" ? process.env.NEXT_PUBLIC_WHATSAPP_NUMBER : undefined;
const sanitizedEnvWhatsApp = envWhatsApp ? envWhatsApp.replace(/\D/g, "") : "";

/**
 * Brand-neutral configurable store settings.
 * Business currency is TND (internal admin pricing; hidden on public storefront).
 * WhatsApp business number is configurable via store_settings or NEXT_PUBLIC_WHATSAPP_NUMBER.
 */
export const siteConfig: SiteConfig = {
  name: "Storefront",
  description: "WhatsApp-first online storefront targeting Tunisia.",
  defaultCurrency: "TND",
  defaultLocale: "en",
  features: {
    whatsappOrdering: true,
    whatsappNumber: sanitizedEnvWhatsApp.length >= 7 ? sanitizedEnvWhatsApp : null,
  },
};
