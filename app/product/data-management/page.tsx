import Migration from "@/components/business/product/migration";
import FeaturePage, { ProductBenefits, type FeaturePageSection } from "@/components/business/feature-page";
import type { Metadata } from "next";

export const metadata: Metadata = {
  alternates: { canonical: "product/data-management/" },
  title: "Data Management, S3 Tables (Preview) & KV Bucket (Alpha) | RustFS",
  description:
    "Migrate objects on demand, manage buckets, and automate expiration with lifecycle rules in RustFS. Explore S3 Tables (Preview) and KV Bucket (Alpha) for KV-cache pages.",
  keywords: [
    "RustFS",
    "data management",
    "object storage",
    "S3 compatibility",
    "on-demand migration",
    "S3 Tables",
    "KV Bucket",
    "KV cache",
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
    title: "S3 Tables (Preview)",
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
  {
    id: "kv-bucket",
    title: "KV Bucket (Alpha)",
    description:
      "A bucket storage engine for KV-cache pages. Entry bytes move on the existing NIXL S3-over-RDMA path.",
    items: [
      {
        title: "One drive, one owner",
        description:
          "Each entry is stored whole on one drive of one owner node, with no erasure slicing and no parity. A missing, stale, or checksum-mismatched entry is a miss.",
      },
      {
        title: "Reuses the NIXL path",
        description:
          "The owner pulls writes from the client with an RDMA read and pushes reads with an RDMA write. That data path is the Linux NIXL S3-over-RDMA transport. Model weights and other buckets stay on the erasure-coded object layer.",
      },
      {
        title: "Optional engine",
        description: (
          <>
            Register the engine with the Apache-2.0 <code className="type-code">bucket-engines</code> Cargo feature. The owner and client RDMA path also needs the Linux <code className="type-code">nixl</code> feature and <code className="type-code">RUSTFS_NIXL_ENABLE</code>. A KV-cache bucket rejects versioning, Object Lock, quotas, replication, lifecycle rules, notifications, and table catalogs.
          </>
        ),
      },
    ],
  },
];

export default function DataManagementPage() {
  return (
    <FeaturePage
      demo={<Migration />}
      title="Data Management"
      description={
        <>
          Review the <a href="https://docs.rustfs.com/en" className="text-(--link) underline underline-offset-4">RustFS documentation</a> for
          bucket quotas, Object Lock, and versioning. Before retiring a migration source, verify that backfill has copied all required objects.
        </>
      }
      sections={sections}
      variant="data"
      benefits={
        <ProductBenefits title="Why enterprises choose RustFS for data management" items={[
          {
            title: "Migrate in stages",
            description: "Move one bucket or prefix at a time. RustFS can fetch missing objects on the first read, so applications can start using the new store before backfill finishes.",
          },
          {
            title: "Control storage growth",
            description: "Set bucket quotas and use lifecycle rules to expire data on a schedule. Teams can manage retention without writing cleanup scripts.",
          },
          {
            title: "Bring analytics closer to objects",
            description: "Evaluate S3 Tables (Preview) with Apache Iceberg tools. Store tables alongside objects and use background compaction to manage small files.",
          },
        ]} />
      }
    />
  );
}
