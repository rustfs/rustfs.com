import Migration from "@/components/business/product/migration";
import FeaturePage, { type FeaturePageSection } from "@/components/business/feature-page";
import type { Metadata } from "next";

export const metadata: Metadata = {
  alternates: { canonical: "product/data-management/" },
  title: "Data Management & S3 Tables | RustFS Object Storage",
  description:
    "Manage buckets, lifecycle policies, S3 Tables, and on-demand migration on RustFS. Covers core S3 object-storage workflows—review the S3 protocol docs for advanced behavior.",
  keywords: [
    "RustFS",
    "data management",
    "object storage",
    "S3 compatibility",
    "on-demand migration",
    "S3 Tables",
    "Apache Iceberg",
    "bucket quota",
    "multipart upload",
    "lakehouse storage",
  ],
};

const sections: FeaturePageSection[] = [
  {
    id: "on-demand-migration",
    title: "On-demand migration",
    items: [
      {
        title: "Multi-provider support",
        description:
          "Connect a source on AWS S3, Cloudflare R2, MinIO, Google Cloud Storage, Azure Blob Storage, or another S3-compatible system.",
      },
      {
        title: "Prefix-based selection",
        description:
          "Specify a prefix to migrate only matching objects, or leave it empty to include the entire configured source namespace.",
      },
      {
        title: "Parallel migration",
        description: "Migrate multiple buckets concurrently to shorten total transfer time.",
      },
    ],
  },
  {
    title: "S3",
    items: [
      {
        title: "Buckets & Objects",
        description: "Reliable, low-overhead bucket and object lifecycle operations.",
      },
      {
        title: "Lifecycle Management",
        description: "Automate expiration and retention rules to lower storage costs and operational overhead.",
      },
      {
        title: "Multipart Upload",
        description: "Accelerate large-object transfers with parallel part uploads and higher link utilization.",
      },
    ],
  },
  {
    id: "s3-tables",
    title: "S3 Tables",
    items: [
      {
        title: "Automated Small File Management",
        description: "Automated background compaction and snapshot management simplify table operations and reduce storage overhead.",
      },
      {
        title: "Performance Acceleration",
        description: "A dedicated metadata layer lowers query latency and speeds up analytics.",
      },
      {
        title: "Native Iceberg Support",
        description: "Direct integration with Apache Iceberg™ analytics and AI engines.",
      },
    ],
  },
];

export default function DataManagementPage() {
  return (
    <FeaturePage
      demo={<Migration />}
      title="Data Management"
      description="Manage buckets with lifecycle policies, quotas, Object Lock, and versioning. Standard S3 compatibility simplifies migrating from other S3-compatible stores, while on-demand migration fetches missing objects from external sources on read or during backfill."
      sections={sections}
      variant="data"
      highlightsTitle="Resilience & Durability"
      highlights={[
        {
          title: "S3 compatibility",
          description: "Core S3 API compatibility for standard bucket and object workflows.",
        },
        {
          title: "Unified management",
          description: "S3 Tables keep structured and unstructured data in one object store.",
        },
        {
          title: "Cost efficiency",
          description: "Granular lifecycle policies automate data expiration and reduce storage costs.",
        },
      ]}
      links={[
        { label: "Contact RustFS", href: "/contact-us/" },
        { label: "Documentation", href: "/docs", variant: "outline" },
      ]}
    />
  );
}
