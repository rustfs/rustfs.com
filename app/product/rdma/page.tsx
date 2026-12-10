import RdmaLab from "@/components/business/product/rdma";
import { SITE_CONFIG } from "@/app.config";
import FeaturePage, { type FeaturePageSection } from "@/components/business/feature-page";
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
      highlightsTitle="Control plane and data path"
      highlights={[
        {
          title: "Signed S3 control plane",
          description:
            "Authentication, authorization, object selection, and the storage result stay on S3 HTTPS. Object bytes do not enter the HTTP body.",
        },
        {
          title: "One-sided RDMA",
          description:
            "The server reads client buffers for PUT and UploadPart, and writes into registered client memory for GET.",
        },
        {
          title: "Off unless enabled",
          description:
            "NIXL/UCX and cuObject are enterprise-kernel options, feature-gated at build time and disabled until explicitly enabled.",
        },
      ]}
      links={[
        { label: "Contact RustFS", href: "/contact-us/" },
        {
          label: "S3 protocol docs",
          href: "https://docs.rustfs.com/en/administration/protocols/s3",
          variant: "outline",
        },
      ]}
    >
      <RdmaProductContent />
    </FeaturePage>
  );
}
