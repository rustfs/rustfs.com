import { localizedAlternates } from "@/lib/localized-routes";
import type { Metadata } from "next";

import { SITE_CONFIG } from "@/app.config";
import KnowledgeIndex from "./knowledge-index";

export const metadata: Metadata = {
  title: "RustFS Knowledge Center | Object Storage Concepts Explained",
  description:
    "Deep dives into the ideas behind RustFS and S3-compatible object storage: erasure coding, durability math, data placement, and the internals that keep your data safe.",
  alternates: localizedAlternates(`${SITE_CONFIG.primaryDomain}/knowledge-center/`),
  openGraph: {
    title: "RustFS Knowledge Center",
    description: "Object storage and RustFS concepts explained from first principles.",
    type: "website",
    url: `${SITE_CONFIG.primaryDomain}/knowledge-center/`,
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

export default function KnowledgePage() {
  return <KnowledgeIndex />;
}
