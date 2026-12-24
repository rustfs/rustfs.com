import type { FeaturePageSection } from "@/components/business/feature-page";
import { CloudIcon, FilterIcon, GitForkIcon } from "lucide-react";

export const onDemandMigrationSection: FeaturePageSection = {
  id: "on-demand-migration",
  title: "On-demand migration",
  items: [
    {
      title: "Multi-provider support",
      icon: CloudIcon,
      description:
        "Connect a source on AWS S3, Cloudflare R2, MinIO, Google Cloud Storage, Azure Blob Storage, or another S3-compatible system.",
    },
    {
      title: "Prefix-based selection",
      icon: FilterIcon,
      description:
        "Specify a prefix to migrate only matching objects, or leave it empty to include the entire configured source namespace.",
    },
    {
      title: "Parallel migration",
      icon: GitForkIcon,
      description: "Migrate multiple buckets concurrently to shorten total transfer time.",
    },
  ],
};
