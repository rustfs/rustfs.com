import { localizedAlternates } from "@/lib/localized-routes";
import ProductSectionIllustration from "@/components/business/product-section-illustration";
import FeaturePage, { ProductBenefits, type FeaturePageSection } from "@/components/business/feature-page";
import {
  CloudIcon,
  CoinsIcon,
  DatabaseIcon,
  FileStackIcon,
  GaugeIcon,
  LockKeyholeIcon,
  RefreshCwIcon,
  SlidersHorizontalIcon,
  TablePropertiesIcon,
  UploadCloudIcon,
} from "lucide-react";
import type { Metadata } from "next";

import LegacyFragmentRedirect from "./legacy-fragment-redirect";

export const metadata: Metadata = {
  alternates: localizedAlternates("product/data-management/"),
  title: "Data Management & S3 Tables (Preview) | RustFS",
  description:
    "Manage S3-compatible objects and Apache Iceberg tables on one RustFS foundation, with lifecycle management, multipart uploads, and configured tiering.",
  keywords: [
    "RustFS",
    "data management",
    "object storage",
    "S3 compatibility",
    "S3 Tables",
    "Apache Iceberg",
    "bucket quota",
    "multipart upload",
    "lakehouse storage",
  ],
};

const sections: FeaturePageSection[] = [
  {
    title: "S3",
    items: [
      {
        title: "Bucket & Object",
        description: "Manage S3-compatible buckets and objects throughout their lifecycle.",
        icon: DatabaseIcon,
      },
      {
        title: "Object Lock",
        description: "Protect object versions against accidental deletion using retention or legal holds. Bucket versioning is required.",
        icon: LockKeyholeIcon,
      },
      {
        title: "Multipart Upload",
        description: "Accelerate large-object transfers with parallel part uploads and higher link utilization.",
        icon: UploadCloudIcon,
      },
      {
        title: "Resumable Uploads",
        description: "With a compatible client, resume an incomplete multipart upload using its upload ID and uploaded parts.",
        icon: RefreshCwIcon,
      },
    ],
  },
  {
    id: "tiered-storage",
    title: "Tiered Storage",
    description: "Move cold data to configured remote storage tiers using lifecycle rules.",
    items: [
      {
        title: "Multiple Remote Targets",
        description: "Use S3-compatible remote storage tiers such as Amazon S3, MinIO, and Cloudflare R2.",
        icon: CloudIcon,
      },
      {
        title: "Flexible Configuration",
        description: "Configure lifecycle rules to transition data based on your needs.",
        icon: SlidersHorizontalIcon,
      },
      {
        title: "Cost Savings",
        description: "Reduce storage costs with lower-cost targets, including HDD-backed storage or, where supported by the target, tape-backed storage.",
        icon: CoinsIcon,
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
        icon: FileStackIcon,
      },
      {
        title: "Performance Acceleration",
        description: "A dedicated metadata layer lowers query latency and speeds up analytics.",
        icon: GaugeIcon,
      },
      {
        title: "Native Iceberg Support",
        description: "Direct integration with Apache Iceberg™ analytics and AI engines.",
        icon: TablePropertiesIcon,
      },
    ],
  },
];

export default function DataManagementPage() {
  return (
    <FeaturePage
      demo={<ProductSectionIllustration variant="data" sectionIndex={1} />}
      title="Data Management"
      sections={sections}
      variant="data"
      overview={<LegacyFragmentRedirect />}
      benefits={
        <ProductBenefits title="Why enterprises choose RustFS for data management" items={[
          {
            title: "Manage data together",
            description: "Store S3 objects and Apache Iceberg tables on one object storage foundation.",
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
