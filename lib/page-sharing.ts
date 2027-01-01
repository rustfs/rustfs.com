import type { Metadata } from "next";

import { SITE_CONFIG } from "@/app.config";

// Leave the title and description to Next so the page's own metadata is inherited.
export function pageSharing(path: string, types?: { [mime: string]: string }) {
  const url = new URL(path, SITE_CONFIG.primaryDomain).href;
  return {
    alternates: { canonical: url, types },
    openGraph: {
      type: "website",
      siteName: "RustFS",
      locale: "en_US",
      url,
      images: [{
        url: SITE_CONFIG.primaryDomain + SITE_CONFIG.ogImagePath,
        width: 1200,
        height: 630,
        alt: "RustFS — High-Performance S3 Object Storage",
      }],
    },
  } satisfies Metadata;
}
