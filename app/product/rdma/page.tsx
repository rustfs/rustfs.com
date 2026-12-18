import type { Metadata } from "next";
import Link from "next/link";

import { SITE_CONFIG } from "@/app.config";
import FeaturePage, { ProductBenefits, type FeaturePageSection } from "@/components/business/feature-page";
import RdmaHero from "@/components/business/product/rdma";

const title = "S3 Over RDMA | RustFS";
const description =
  "Move large object data directly while applications continue to use S3. RustFS still controls who can access each object.";

export const metadata: Metadata = {
  alternates: { canonical: "product/rdma/" },
  title,
  description,
  keywords: [
    "RustFS",
    "S3 Over RDMA",
    "RDMA",
    "S3",
    "object storage",
  ],
  openGraph: {
    title,
    description,
    type: "website",
    siteName: "RustFS",
    locale: "en_US",
    url: "/product/rdma/",
    images: [
      {
        url: `${SITE_CONFIG.primaryDomain}${SITE_CONFIG.ogImagePath}`,
        width: 1200,
        height: 630,
        alt: "RustFS — High-Performance S3 Object Storage",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    site: SITE_CONFIG.twitterHandle,
    creator: SITE_CONFIG.twitterHandle,
    title,
    description,
  },
};

const sections: FeaturePageSection[] = [
  {
    id: "s3-over-rdma",
    title: "S3 HTTPS and RDMA",
    description: "Applications keep using S3. On supported networks, large object data can move directly.",
    items: [
      {
        title: "S3 stays familiar",
        description:
          "Applications continue to store and retrieve objects with S3. RustFS still checks who can access each object.",
      },
      {
        title: "Large data moves directly",
        description:
          "On supported networks, large object data moves directly between the client and RustFS.",
      },
      {
        title: "Turn it on where it helps",
        description:
          "Use the direct path for the clients and networks that support it. Other clients keep using ordinary S3 transfers.",
      },
    ],
  },
];

export default function RdmaProductPage() {
  return (
    <FeaturePage
      demo={<RdmaHero />}
      title="S3 Over RDMA"
      sections={sections}
      variant="rdma"
      benefits={
        <ProductBenefits title="Why enterprises choose S3 over RDMA" items={[
          {
            title: "Move large objects directly",
            description: "On supported networks, RustFS moves large object data directly between applications and storage.",
          },
          {
            title: "Keep S3 access controls",
            description: "Applications keep using S3. RustFS still decides who can read or write each object.",
          },
          {
            title: "Roll it out selectively",
            description: "Use the direct path for the clients that need it. Everyone else can keep using ordinary S3 transfers.",
          },
        ]} />
      }
    >
      <p className="type-body-md border-t border-border pt-6 text-muted-foreground">
        KV cache storage is described separately. See{" "}
        <Link className="text-(--link) underline underline-offset-4" href="/product/data-management/#kv-bucket">
          KV Bucket (Alpha)
        </Link>{" "}
        on the data management page.
      </p>
    </FeaturePage>
  );
}
