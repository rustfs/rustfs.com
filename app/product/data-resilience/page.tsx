import type { Metadata } from "next";
import Link from "next/link";
import {
  ActivityIcon,
  CalculatorIcon,
  RefreshCwIcon,
  ScanSearchIcon,
  ShieldCheckIcon,
  SlidersHorizontalIcon,
} from "lucide-react";

import { SITE_CONFIG } from "@/app.config";
import FeaturePage, { ProductBenefits, type FeaturePageFaqItem, type FeaturePageSection } from "@/components/business/feature-page";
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

const faqs: FeaturePageFaqItem[] = [
  {
    question: "How do I choose an erasure coding (EC) configuration?",
    answer: (
      <>
        Start with how many drive failures each erasure set must tolerate. For a given set size,
        higher parity (for example, <code className="type-code">EC:4</code> instead of{" "}
        <code className="type-code">EC:2</code>) protects against more drive failures but leaves less
        usable capacity. Enter your server count, drives per server, and drive capacity in the{" "}
        <Link className="text-(--link) underline underline-offset-4" href="/erasure-code-calculator/">
          RustFS EC calculator
        </Link>{" "}
        to compare supported configurations.
      </>
    ),
  },
  {
    question: "Can I change the EC configuration after initializing a cluster?",
    answer:
      "No. Choose the EC layout before you initialize the cluster. Changing the layout in place can make existing data unreadable. If you need a different layout, create a cluster with the new configuration and migrate your data to it.",
  },
  {
    question: "Can I replace a drive while the cluster is online?",
    answer:
      "Yes, as long as the affected erasure set still has enough healthy drives to serve reads and writes with that drive offline. Take the drive offline, replace it, and bring the new drive online. RustFS self-healing reconstructs the missing shards from the remaining data and parity shards and writes them to the replacement drive.",
  },
];

const benefits = [
  {
    title: "Distributed deployment",
    description: "RustFS spreads data and parity shards across multiple servers and drives to help enterprise clusters withstand drive and node failures.",
  },
  {
    title: "Automatic data recovery",
    description: "When a drive fails, RustFS self-healing uses erasure coding to automatically rebuild missing shards and restore data integrity, provided enough healthy shards remain.",
  },
  {
    title: "Bit Rot Protection",
    description: (
      <>
        RustFS verifies <strong>shard-level checksums</strong> with HighwayHash-256 to detect{" "}
        <strong>silent data corruption</strong> (SDC) before returning data to applications.
        Erasure coding automatically rebuilds damaged shards to protect <strong>data integrity</strong>.
      </>
    ),
  },
];

export default function DataResiliencePage() {
  return (
    <FeaturePage
      title="Data Resilience"
      variant="resilience"
      demo={<Availability />}
      benefits={<ProductBenefits title="Protect and recover data" items={benefits} />}
      sections={sections}
      faqs={faqs}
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
