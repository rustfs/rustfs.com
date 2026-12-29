import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRightLeftIcon, GlobeIcon, HardDriveIcon, ServerIcon } from "lucide-react";

import { SITE_CONFIG } from "@/app.config";
import FeaturePage, { ProductBenefits, type FeaturePageFaqItem, type FeaturePageSection } from "@/components/business/feature-page";
import Migration from "@/components/business/product/migration";
import { onDemandMigrationSection } from "@/components/business/product/on-demand-migration";

const path = "/product/object-storage-migration/";
const title = "Object Storage Migration | RustFS";
const description = "Move data from other S3-compatible systems to RustFS to simplify migration and save time.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: path },
  openGraph: { title, description, url: path, type: "website", images: [SITE_CONFIG.ogImagePath] },
  twitter: { card: "summary_large_image", title, description },
};

const sections: FeaturePageSection[] = [
  {
    ...onDemandMigrationSection,
    description:
      "Migrate at the bucket level: configure a bucket to automatically bring data from a remote S3-compatible system into RustFS.",
    items: [
      {
        title: "Online migration",
        icon: GlobeIcon,
        description: "Quickly configure and start migration through the web console while the source remains online.",
      },
      ...(onDemandMigrationSection.items ?? []),
    ],
  },
  {
    id: "drop-in-replacement",
    title: "Drop-in replacement",
    description:
      "Migrate an eligible MinIO cluster in place by giving a compatible RustFS build access to its existing data volumes.",
    items: [
      {
        title: "MinIO community editions",
        icon: ServerIcon,
        description:
          "Designed for MinIO community deployments. Confirm compatibility for your source and target versions, data layout, configuration, and topology.",
      },
      {
        title: "Disks reused",
        icon: HardDriveIcon,
        description:
          "Compatible data formats allow existing disks to be reused in place, saving the cost of purchasing additional disks.",
      },
      {
        title: "Cluster migration",
        icon: ArrowRightLeftIcon,
        description:
          "Migrate cluster data, including buckets, objects, and IAM configuration where supported. Verify the migrated data and settings before production use.",
        href: "/blog/two-ways-to-migrate-from-minio-to-rustfs/",
      },
    ],
  },
];

const faqs: FeaturePageFaqItem[] = [
  {
    question: "Does drop-in replacement only work with binary-based MinIO deployments?",
    answer: (
      <>
        No. Container-based MinIO deployments can also be candidates: the RustFS process needs access to the existing
        MinIO data volumes. See the{" "}
        <Link href="/blog/two-ways-to-migrate-from-minio-to-rustfs/" className="text-(--link) underline underline-offset-4">
          current migration guide
        </Link>{" "}
        for a walkthrough. Confirm that your RustFS build can read your MinIO data on disk and test with a backup
        before proceeding.
      </>
    ),
  },
  {
    question: "Does drop-in replacement support every MinIO version?",
    answer: (
      <>
        No. Older MinIO releases, such as those from 2021 or 2022, may have compatibility issues. We recommend upgrading
        to a 2025 MinIO release first, then verifying compatibility with the RustFS build, data layout, and cluster
        topology before replacement. See the{" "}
        <Link href="/blog/two-ways-to-migrate-from-minio-to-rustfs/" className="text-(--link) underline underline-offset-4">
          migration walkthrough
        </Link>{" "}
        for an example using a 2025 MinIO release.
      </>
    ),
  },
];

export default function ObjectStorageMigrationPage() {
  return (
    <FeaturePage
      title="Object Storage Migration"
      variant="migration"
      demo={<Migration />}
      benefits={
        <ProductBenefits title="Move data on your schedule" items={[
          {
            title: "Migrate one bucket at a time",
            description: "Choose which buckets to move first and configure each one in the RustFS Console.",
          },
          {
            title: "Keep the source online",
            description: "With on-demand migration, RustFS fetches objects from the S3-compatible source as applications request them.",
          },
          {
            title: "Reuse existing disks",
            description: "For eligible MinIO deployments, verify version and layout compatibility before switching to RustFS in place.",
          },
        ]} />
      }
      sections={sections}
      faqs={faqs}
    >
      <p className="text-sm leading-6 text-muted-foreground">
        MinIO is a registered trademark of MinIO, Inc. RustFS is not affiliated with, endorsed by, or sponsored by MinIO, Inc.
      </p>
    </FeaturePage>
  );
}
