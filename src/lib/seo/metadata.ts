import type { Metadata } from "next";
import { getPublicEnv } from "@/lib/env";
import { siteConfig } from "@/config/site";

export interface StoreMetadataInput {
  title: string;
  description: string;
  path: string;
  noIndex?: boolean;
}

export function buildStoreMetadata({
  title,
  description,
  path,
  noIndex = false,
}: StoreMetadataInput): Metadata {
  const { NEXT_PUBLIC_SITE_URL } = getPublicEnv();
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const canonicalUrl = `${NEXT_PUBLIC_SITE_URL.replace(/\/$/, "")}${normalizedPath}`;

  return {
    title,
    description,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title,
      description,
      url: canonicalUrl,
      siteName: siteConfig.name,
      type: "website",
      locale: siteConfig.defaultLocale,
    },
    robots: noIndex ? { index: false, follow: false } : { index: true, follow: true },
  };
}
