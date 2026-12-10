import Availability from "@/components/business/product/availability";
import FeaturePage, { type FeaturePageSection } from "@/components/business/feature-page";
import type { Metadata } from "next";

export const metadata: Metadata = {
  alternates: { canonical: "product/high-availability-scale/" },
  title: "RustFS High Availability & Scalability | Enterprise Distributed Storage",
  description:
    "Scale from petabytes to exabytes with distributed erasure coding, automated healing, and quorum-based durability.",
  keywords: [
    "RustFS",
    "distributed object storage",
    "high availability",
    "elastic scaling",
    "erasure coding",
    "self-healing",
    "S3-compatible",
    "enterprise storage solution",
    "data reliability",
  ],
};

const sections: FeaturePageSection[] = [
  {
    title: "Distributed deployment",
    items: [
      {
        title: "Enterprise-grade distributed architecture",
        description:
          "Designed for high availability across large-scale multi-node datasets.",
      },
      {
        title: "Flexible multi-node and multi-disk topologies",
        description:
          "Configure storage pools and failure domains to match your durability policies.",
      },
      {
        title: "Quorum-scoped fault tolerance",
        description:
          "With erasure coding, reads and writes continue while the erasure set maintains quorum. A documented 12+4 multi-node layout tolerates one server failure and up to four drive failures. EC:0 provides no redundancy.",
        href: "https://docs.rustfs.com/en/operations/cluster-lifecycle",
      },
    ],
  },
  {
    title: "EC configuration",
    items: [
      {
        title: "Distributed EC",
        description:
          "Protects data across drives and nodes to improve cluster resilience.",
        href: "/knowledge-center/erasure-coding-explained",
      },
      {
        title: "Tunable EC profiles",
        description:
          "Balance usable capacity against drive-failure tolerance per workload.",
      },
      {
        title: "EC Calculator",
        description:
          "Model raw capacity, usable capacity, and fault tolerance before deployment.",
      },
    ],
  },
  {
    title: "Elastic scaling",
    items: [
      {
        title: "Horizontal and vertical scaling",
        description:
          "Scale cluster capacity from petabytes to exabytes across nodes and storage pools.",
      },
      {
        title: "Automated data rebalancing",
        description:
          "Redistributes objects to keep drive utilization balanced across storage pools.",
      },
      {
        title: "Pool expansion",
        description:
          "Add capacity as a new storage pool while keeping existing pools intact, then restart and verify. Existing objects remain in place until rebalanced; expansion is not zero-downtime, and availability during restarts depends on maintaining quorum.",
        href: "https://docs.rustfs.com/en/operations/cluster-lifecycle",
      },
    ],
  },
  {
    title: "Node healing",
    items: [
      {
        title: "Automated healing",
        description:
          "Reconstructs missing shards automatically after drive or node failures.",
      },
      {
        title: "Data integrity verification",
        description:
          "Verifies object and shard integrity across cluster drives.",
      },
      {
        title: "Real-time progress tracking",
        description:
          "Monitor healing progress, degraded drives, and cluster health in real time.",
      },
    ],
  },
];

export default function HighAvailabilityScalePage() {
  return (
    <FeaturePage
      demo={<Availability />}
      title="High Availability & Scale"
      description="Distributed erasure coding keeps object storage available as long as each erasure set maintains read and write quorum. Clusters scale out by adding storage pools, within explicit quorum bounds rather than unlimited fault tolerance or zero-downtime expansion."
      sections={sections}
      variant="scale"
      highlightsTitle="Reliability & Efficiency"
      highlights={[
        {
          title: "Production-ready architecture",
          description: "Engineered for high availability and quorum-backed durability at petabyte scale.",
        },
        {
          title: "Cost efficiency",
          description: "Erasure coding lowers raw storage overhead and reduces ongoing operational effort.",
        },
        {
          title: "Flexible topologies",
          description: "Supports multi-node, multi-disk layouts tailored to your workload and growth targets.",
        },
      ]}
      links={[
        { label: "Download", href: "/download" },
        { label: "Deployment support", href: "/contact-us/", variant: "outline" },
      ]}
    />
  );
}
