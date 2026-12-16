import RdmaLab from "@/components/business/product/rdma";
import { SITE_CONFIG } from "@/app.config";
import FeaturePage, { ProductBenefits, type FeaturePageSection } from "@/components/business/feature-page";
import RdmaProductContent from "@/components/business/rdma-product";
import type { Metadata } from "next";

const title = "S3 Over RDMA | Optional One-Sided RDMA Data Path | RustFS";
const description =
  "S3 HTTPS handles SigV4 authentication and object selection, while optional one-sided RDMA transports (NIXL/UCX, cuObject) accelerate object transfers.";

export const metadata: Metadata = {
  alternates: { canonical: "product/rdma/" },
  title,
  description,
  keywords: [
    "RustFS",
    "S3 Over RDMA",
    "RDMA",
    "NIXL",
    "UCX",
    "cuObject",
    "S3 HTTPS",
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

const sections: FeaturePageSection[] = [];

export default function RdmaProductPage() {
  return (
    <FeaturePage
      demo={<RdmaLab />}
      title="S3 Over RDMA"
      description="S3 HTTPS handles SigV4 authentication, authorization, object selection, and the final storage result, while object payloads transfer via one-sided RDMA initiated by the RustFS server. NIXL/UCX and cuObject are optional last-hop transports behind that pipeline—both are enterprise-kernel capabilities, excluded from the default build and disabled at runtime until explicitly enabled."
      sections={sections}
      variant="rdma"
      benefits={
        <ProductBenefits title="Why enterprises choose S3 over RDMA" items={[
          {
            title: "Move large objects directly",
            description: "On supported hardware, RustFS transfers object data to or from registered client memory. Large payloads bypass the HTTP body.",
          },
          {
            title: "Keep S3 access controls",
            description: "Signed S3 requests still travel over HTTPS. RustFS authenticates the caller and checks access to the object before transferring data.",
          },
          {
            title: "Roll out RDMA selectively",
            description: "Enable NIXL/UCX or cuObject for compatible clients in the enterprise kernel. Test the client path independently of the network between storage nodes.",
          },
        ]} />
      }
    >
      <RdmaProductContent />
    </FeaturePage>
  );
}
