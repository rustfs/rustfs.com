import { localizedAlternates } from "@/lib/localized-routes";
import type { Metadata } from "next";
import { ArrowLeftRightIcon, DatabaseIcon, HardDriveIcon, NetworkIcon, Settings2Icon, ZapIcon } from "lucide-react";

import { SITE_CONFIG } from "@/app.config";
import FeaturePage, { ProductBenefits, type FeaturePageSection } from "@/components/business/feature-page";
import RdmaHero from "@/components/business/product/rdma";

const title = "S3 Over RDMA | RustFS";
const description =
  "Move large object data directly while applications continue to use S3. RustFS still controls who can access each object.";

export const metadata: Metadata = {
  alternates: localizedAlternates("product/rdma/"),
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
        icon: DatabaseIcon,
        description:
          "Applications continue to store and retrieve objects with S3. RustFS still checks who can access each object.",
      },
      {
        title: "Large data moves directly",
        icon: ZapIcon,
        description:
          "On supported networks, large object data moves directly between the client and RustFS.",
      },
      {
        title: "Turn it on where it helps",
        icon: Settings2Icon,
        description:
          "Use the direct path for the clients and networks that support it. Other clients keep using ordinary S3 transfers.",
      },
    ],
  },
  {
    id: "kv-bucket",
    title: "KV Cache Buckets (Alpha)",
    description:
      "A bucket storage engine for KV-cache pages. Entry bytes move on the existing NIXL S3-over-RDMA path.",
    items: [
      {
        title: "One drive, one owner",
        icon: HardDriveIcon,
        description:
          "Each entry is stored whole on one drive of one owner node, with no erasure slicing and no parity. A missing, stale, or checksum-mismatched entry is a miss.",
      },
      {
        title: "Reuses the NIXL path",
        icon: ArrowLeftRightIcon,
        description:
          "The owner pulls writes from the client with an RDMA read and pushes reads with an RDMA write. That data path is the Linux NIXL S3-over-RDMA transport. Model weights and other buckets stay on the erasure-coded object layer.",
      },
      {
        title: "Optional engine",
        icon: NetworkIcon,
        description: (
          <>
            Register the engine with the Apache-2.0 <code className="type-code">bucket-engines</code> Cargo feature. The owner and client RDMA path also needs the Linux <code className="type-code">nixl</code> feature and <code className="type-code">RUSTFS_NIXL_ENABLE</code>. A KV-cache bucket rejects versioning, Object Lock, quotas, replication, lifecycle rules, notifications, and table catalogs.
          </>
        ),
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
        <ProductBenefits title="RustFS characteristics" items={[
          {
            title: "cuObject and NIXL",
            description: "RustFS supports both cuObject and NIXL as transport options for S3 over RDMA.",
          },
          {
            title: "S3 over HTTP and S3 over RDMA",
            description: "The same platform supports traditional S3 over HTTP and S3 over RDMA.",
          },
          {
            title: "Open source and open",
            description: "S3 over RDMA is open source and part of the open RustFS project.",
          },
        ]} />
      }
    />
  );
}
