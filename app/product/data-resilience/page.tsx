import type { Metadata } from "next";
import {
  ActivityIcon,
  CalculatorIcon,
  RefreshCwIcon,
  ScanSearchIcon,
  ShieldCheckIcon,
  SlidersHorizontalIcon,
} from "lucide-react";

import { SITE_CONFIG } from "@/app.config";
import FeaturePage, { type FeaturePageSection } from "@/components/business/feature-page";
import Availability from "@/components/business/product/availability";

import LegacyHighAvailabilityRedirect from "./legacy-high-availability-redirect";

const path = "/product/data-resilience/";
const title = "Data Resilience | Erasure Coding & Self-Healing | RustFS";
const description =
  "Protect RustFS object data with erasure coding and recover missing shards with self-healing, within the limits of your cluster's configured redundancy.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: path },
  openGraph: { title, description, url: path, type: "website", images: [SITE_CONFIG.ogImagePath] },
  twitter: { card: "summary_large_image", title, description },
};

const sections: FeaturePageSection[] = [
  {
    id: "erasure-coding",
    title: "Erasure Coding",
    description: "Distribute data and parity shards across an erasure set to protect objects against drive failures.",
    items: [
      {
        title: "Distributed protection",
        icon: ShieldCheckIcon,
        description: "Distribute shards across drives and nodes. Reads and writes require their respective erasure-set quorum, and node failure tolerance depends on the layout and failure domains.",
      },
      {
        title: "Configurable parity",
        icon: SlidersHorizontalIcon,
        description: "Choose parity for supported storage classes to balance usable capacity and failure tolerance. EC:0 provides no redundancy.",
      },
      {
        title: "Capacity planning",
        icon: CalculatorIcon,
        description: "Compare erasure coding layouts and estimate usable capacity before deployment.",
        href: "/erasure-code-calculator/",
      },
    ],
  },
  {
    id: "self-healing",
    title: "Self-Healing",
    description: "Recover missing or inconsistent erasure-coded data after a node or drive returns to service. Healing is not a substitute for independent backups or replication.",
    items: [
      {
        title: "Automatic recovery",
        icon: RefreshCwIcon,
        description: "RustFS can queue healing when a drive returns or a replacement is detected, rebuilding shards when sufficient healthy data and parity remain.",
      },
      {
        title: "Integrity checks",
        icon: ScanSearchIcon,
        description: "Background scans and read repairs can identify inconsistent storage state and queue healing.",
      },
      {
        title: "Recovery visibility",
        icon: ActivityIcon,
        description: "Use the rc CLI to inspect heal activity and run targeted manual tasks when needed.",
        href: "https://docs.rustfs.com/en/operations/high-availability/node-healing",
      },
    ],
  },
];

export default function DataResiliencePage() {
  return (
    <FeaturePage
      title="Data Resilience"
      variant="resilience"
      demo={<Availability />}
      sections={sections}
      overview={<LegacyHighAvailabilityRedirect />}
      resources={[
        {
          title: "Cluster lifecycle guide",
          href: "https://docs.rustfs.com/en/operations/cluster-lifecycle",
          description: "Plan erasure sets, parity, quorum, and failure domains.",
        },
        {
          title: "Node healing guide",
          href: "https://docs.rustfs.com/en/operations/high-availability/node-healing",
          description: "Restore nodes or drives and monitor recovery.",
        },
        {
          title: "Erasure coding calculator",
          href: "/erasure-code-calculator/",
          description: "Explore capacity and redundancy tradeoffs.",
        },
      ]}
    />
  );
}
