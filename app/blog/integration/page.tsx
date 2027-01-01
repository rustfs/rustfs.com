import { localizedAlternates } from "@/lib/localized-routes";
import type { Metadata } from "next";

import { SITE_CONFIG } from "@/app.config";
import { getTagListing } from "@/lib/blog-tags";
import BlogIndex from "../blog-index";

const integrationListing = getTagListing("Integration", 2);

export const metadata: Metadata = {
  title: `${integrationListing.h1} | RustFS Blog`,
  description: integrationListing.overview,
  alternates: localizedAlternates(`${SITE_CONFIG.primaryDomain}/blog/integration/`),
  openGraph: {
    title: `${integrationListing.h1} | RustFS Blog`,
    description: integrationListing.overview,
    type: "website",
    url: `${SITE_CONFIG.primaryDomain}/blog/integration/`,
    images: [
      {
        url: `${SITE_CONFIG.primaryDomain}${SITE_CONFIG.ogImagePath}`,
        width: 1200,
        height: 630,
        alt: "RustFS — High-Performance S3 Object Storage",
      },
    ],
  },
};

export default function IntegrationBlogPage() {
  return <BlogIndex requestedTag="Integration" />;
}
