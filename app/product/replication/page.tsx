import Replication from "@/components/business/product/replication";
import type { Metadata } from "next";

import { SITE_CONFIG } from "@/app.config";
import Link from "next/link";

import FeaturePage, { ProductBenefits, type FeaturePageFaqItem, type FeaturePageSection } from "@/components/business/feature-page";

const title = "S3 Bucket & Site Replication | RustFS";
const description =
  "Replicate S3 object data across RustFS sites or selected buckets. Plan recovery with versioned copies, prefix and tag filters, and multi-target rules.";
const heroDescription =
  "Build remote copies of S3-compatible object data to support disaster recovery and business continuity. Link independent RustFS sites or replicate selected bucket data. Plan DNS, traffic routing, and application failover separately.";

export const metadata: Metadata = {
  alternates: { canonical: "product/replication/" },
  title,
  description,
  keywords: [
    "RustFS",
    "replication",
    "site replication",
    "bucket replication",
    "multi-site object storage",
    "S3-compatible",
    "disaster recovery",
    "business continuity",
    "async replication",
    "sync replication",
    "rc",
  ],
  openGraph: {
    title,
    description,
    type: "website",
    siteName: "RustFS",
    locale: "en_US",
    url: "/product/replication/",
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
    id: "bucket-replication",
    title: "Bucket Replication",
    items: [
      {
        title: "Sync and async modes",
        description:
          "Synchronous mode waits for a replication attempt before returning; asynchronous mode transfers objects in the background. Monitor replication status and failures: source write success alone does not guarantee a completed remote copy.",
        href: "https://docs.rustfs.com/en/administration/data/bucket/replication",
      },
      {
        title: "Flexible rules",
        description:
          "Scope replication using prefix and tag filters; unmatched objects stay local. Existing-object replication and delete propagation are configured separately—verify backfill completion before relying on a replica for recovery.",
        href: "https://docs.rustfs.com/en/administration/data/bucket/replication",
      },
      {
        title: "Multi-target",
        description:
          "Configure multiple targets with independent filters and replication modes. S3-compatible destinations require versioning, appropriate IAM permissions, and supported replication APIs—validate each target before production use.",
        href: "https://docs.rustfs.com/en/administration/data/bucket/replication",
      },
    ],
  },
  {
    id: "site-replication",
    title: "Site Replication",
    items: [
      {
        title: "Bidirectional sync between sites",
        description:
          "Participating sites synchronize replicated state so applications can write across locations while object versions and supported IAM metadata stay aligned.",
        href: "https://docs.rustfs.com/en/operations/high-availability/site-replication",
      },
      {
        title: "Multi-site configuration",
        description:
          "Link multiple remote clusters into a single site-replication group. Each site requires a reachable S3 API endpoint and bucket versioning.",
        href: "https://docs.rustfs.com/en/operations/high-availability/site-replication",
      },
      {
        title: "Console & CLI management",
        description: (
          <>
            Set up and manage site replication from the Web Console or the{" "}
            <Link
              href="/download/cli"
              className="font-medium text-foreground underline-offset-4 hover:text-brand hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              rc CLI
            </Link>
            . Store administrative credentials on a secured host.
          </>
        ),
      },
    ],
  },
];

const faqs: FeaturePageFaqItem[] = [
  {
    question: "Is bucket replication synchronous or asynchronous?",
    answer: "Bucket replication supports both synchronous and asynchronous modes.",
  },
  {
    question: "Is there a limit on the number of sites in site replication?",
    answer: "No. There is no limit on the number of sites, and a single site can be configured with multiple remote sites.",
  },
  {
    question: "Can a remote site in site replication be another S3-compatible system?",
    answer: "Currently, site replication only supports RustFS. All participating sites must run RustFS.",
  },
  {
    question: "Does site replication fail over automatically during an outage?",
    answer: "No. Failover is not automatic and requires an external load balancer or failover layer, such as Keepalived.",
  },
  {
    question: "Is site replication unidirectional or bidirectional?",
    answer: "Site replication operates in active-active mode with bidirectional data synchronization.",
  },
];

export default function ReplicationPage() {
  return (
    <FeaturePage
      demo={<Replication />}
      benefits={
        <ProductBenefits title="Why enterprises choose replication" items={[
          {
            title: "Protect data with remote copies",
            description: "RustFS automatically copies new object versions that match your rules to a remote bucket. If the source becomes unavailable, you can recover data from the versions already replicated.",
          },
          {
            title: "Keep services available",
            description: "If one site goes offline, a healthy peer can serve replicated data and accept new writes. Configure your application or load balancer to redirect requests to that site.",
          },
          {
            title: "Simplify replication setup",
            description: "Use the RustFS Console to select a destination bucket and filter objects by prefix or tag, or connect sites in a replication group. RustFS handles ongoing synchronization without custom copy scripts.",
          },
        ]} />
      }
      title="Replication"
      description={heroDescription}
      sections={sections}
      faqs={faqs}
      variant="replication"
      highlightsTitle="Replication use cases"
      highlights={[
        {
          title: "Site resilience",
          description:
            "Maintain a replica of object data in an independent location to reduce single-site exposure during infrastructure or facility outages.",
        },
        {
          title: "Disaster recovery",
          description:
            "Build a secondary dataset for recovery workflows. Validate replication completeness and rehearse application and traffic cutover against your recovery objectives.",
        },
        {
          title: "Selective replication",
          description:
            "Replicate selected prefixes and object tags to prioritize critical data and control cross-site transfer and storage costs.",
        },
      ]}
    />
  );
}
