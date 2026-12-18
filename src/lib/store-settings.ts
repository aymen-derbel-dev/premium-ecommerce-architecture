import "server-only";

import { createClient } from "@/lib/supabase/server";
import { siteConfig } from "@/config/site";

export interface PublicStoreSettings {
  whatsappNumber: string | null;
  whatsappEnabled: boolean;
}

/**
 * Reads public store contact settings from Supabase `store_settings` when available,
 * falling back cleanly to `siteConfig` without inventing a WhatsApp number.
 */
export async function getPublicStoreSettings(): Promise<PublicStoreSettings> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("store_settings")
      .select("whatsapp_number, whatsapp_enabled")
      .eq("id", 1)
      .maybeSingle();

    if (error || !data) {
      return {
        whatsappNumber: siteConfig.features.whatsappNumber,
        whatsappEnabled: siteConfig.features.whatsappOrdering,
      };
    }

    const row = data as { whatsapp_number: string | null; whatsapp_enabled: boolean };
    return {
      whatsappNumber: row.whatsapp_number ?? siteConfig.features.whatsappNumber,
      whatsappEnabled: row.whatsapp_enabled,
    };
  } catch {
    return {
      whatsappNumber: siteConfig.features.whatsappNumber,
      whatsappEnabled: siteConfig.features.whatsappOrdering,
    };
  }
}
