import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRightLeftIcon, GlobeIcon, HardDriveIcon, ServerIcon } from "lucide-react";

import { SITE_CONFIG } from "@/app.config";
import FeaturePage, { ProductBenefits, type FeaturePageFaqItem, type FeaturePageSection } from "@/components/business/feature-page";
import Migration from "@/components/business/product/migration";
import { onDemandMigrationSection } from "@/components/business/product/on-demand-migration";

const path = "/product/object-storage-migration/";
const title = "S3 Object Storage Migration | RustFS";
const description = "Plan an S3 copy or on-demand bucket migration. Check the target build, verify object versions and metadata, and test recovery before cutover.";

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
        href: "https://docs.rustfs.com/en/administration/data/bucket/on-demand-migration",
        icon: GlobeIcon,
        description: "Quickly configure and start migration through the web console while the source remains online.",
      },
      ...(onDemandMigrationSection.items ?? []),
    ],
  },
  {
    id: "drop-in-replacement",
    title: "Disk format compatibility",
    description:
      "For a MinIO Community Server source, check the exact release and disk layout against the target RustFS build. Test only on isolated copies.",
    items: [
      {
        title: "Build requirements",
        icon: ServerIcon,
        description:
          "RustFS 1.1.0 build variants differ in the disk formats they can read. Check the build, topology and encryption settings before testing.",
      },
      {
        title: "Recovery capacity",
        icon: HardDriveIcon,
        description:
          "Budget for backups, separate test volumes and rollback capacity. Verify that you can restore a copy before making changes.",
      },
      {
        title: "Cluster migration",
        icon: ArrowRightLeftIcon,
        description:
          "Check objects, versions, policies and identities separately. Recreate settings that your migration method does not transfer.",
        href: "https://docs.rustfs.com/en/reference/minio-migration",
      },
    ],
  },
];

const faqs: FeaturePageFaqItem[] = [
  {
    question: "Do containers and binaries have the same migration requirements?",
    answer: (
      <>
        Both containers and binaries need a compatible build. Test on isolated copies with the source topology,
        data layout and encryption settings. Consult the{" "}
        <Link href="https://docs.rustfs.com/en/reference/minio-migration" className="text-(--link) underline underline-offset-4">
          migration decision table
        </Link>{" "}
        before reusing disks.
      </>
    ),
  },
  {
    question: "Can every source version reuse existing volumes?",
    answer: (
      <>
        No. If the exact combination is unverified, test a copy to a separate cluster.
        Review the <Link href="/compare/minio/" className="text-(--link) underline underline-offset-4">storage comparison</Link>{" "}
        and the <Link href="https://docs.rustfs.com/en/reference/s3-compatibility" className="text-(--link) underline underline-offset-4">S3 compatibility matrix</Link>.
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
            title: "Test recovery",
            description: "Use a separate copy to check your build and layout, then test the recovery procedure before cutover.",
          },
        ]} />
      }
      sections={sections}
      faqs={faqs}
    >
      <p className="text-sm leading-6 text-muted-foreground">
        Third-party names identify source systems. RustFS is independent of their vendors and does not claim their endorsement.
      </p>
    </FeaturePage>
  );
}
