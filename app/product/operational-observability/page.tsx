import Operations from "@/components/business/product/operations";
import FeaturePage, { ProductBenefits, type FeaturePageSection } from "@/components/business/feature-page";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  alternates: { canonical: "product/operational-observability/" },
  title: "Cluster Operations & OpenTelemetry Observability | RustFS",
  description: "Manage RustFS clusters with the Web Console, the rc CLI, and native OpenTelemetry observability. Integrate with Prometheus, Grafana, and Loki for real-time cluster visibility.",
  keywords: [
    "RustFS",
    "cluster observability",
    "OpenTelemetry",
    "Prometheus",
    "Grafana",
    "Loki",
    "rc CLI",
    "storage console",
    "IAM security",
    "real-time cluster monitoring",
  ],
};

const sections: FeaturePageSection[] = [
  {
    id: "multi-tenant-management",
    title: "Multi-tenant management",
    description: (
      <>
        <Link
          href="https://docs.rustfs.com/en/installation/cloud-native/operator"
          target="_blank"
          rel="noreferrer"
          className="text-brand underline decoration-brand/40 underline-offset-4 transition-colors hover:decoration-brand"
        >
          RustFS Operator
        </Link>{" "}
        automates multi-tenant storage operations, from elastic capacity scaling to automated MNMD cluster provisioning with strict resource isolation.
      </>
    ),
    items: [
      {
        title: "Elastic storage auto-scaling",
        description: "Add storage pools through the Operator. Expansion still follows erasure-coding quorum rules and requires a coordinated restart—review the cluster lifecycle guide before planning maintenance.",
      },
      {
        title: "MNMD cluster provisioning",
        description: "Provision multi-node, multi-disk RustFS clusters with simultaneous multi-writer access for high-concurrency workloads.",
      },
      {
        title: "Tenant-aware resource isolation",
        description: "Enforce capacity quotas, IOPS limits, and isolated credentials across storage pools.",
      },
    ],
  },
  {
    title: "Console operations",
    items: [
      {
        title: "Intuitive data management",
        description: "Manage buckets, objects, and lifecycle policies directly from the Web Console.",
      },
      {
        title: "Granular security administration",
        description: "Manage IAM, audit logging, and data encryption.",
      },
      {
        title: "Centralized cluster orchestration",
        description: "Expand, rebalance, and decommission storage pools from a single control plane.",
      },
    ],
  },
  {
    id: "otel-support",
    title: "OpenTelemetry support",
    description: "Export logs, metrics, and traces to any OpenTelemetry-compatible observability stack.",
    items: [
      {
        title: "Full-stack observability",
        description: "Unify logs, traces, and metrics using native OpenTelemetry instrumentation.",
      },
      {
        title: "Streamlined container deployment",
        description: "Spin up Prometheus, Grafana, and Loki for metrics and logs.",
      },
      {
        title: "Flexible environment configuration",
        description: "Tune observability endpoints and export levels via environment configuration.",
      },
    ],
  },
  {
    title: "Cluster insights",
    description: "Give operators real-time visibility into node health, drive status, capacity, buckets, and object counts.",
    items: [
      {
        title: "Cluster status monitoring",
        description: "Monitor cluster nodes, drive health, and uptime at a glance.",
      },
      {
        title: "Capacity statistics",
        description: "Track total capacity and current usage in real time.",
      },
      {
        title: "Live bucket & object metrics",
        description: "Inspect bucket and object counts directly in the console.",
      },
    ],
  },
  {
    title: "RustFS client CLI",
    description: "Use rc for repeatable storage administration from local terminals, automation, and operational runbooks.",
    items: [
      {
        title: "Comprehensive command set",
        description: "Run bucket, object, cluster, and IAM operations from the command line.",
      },
      {
        title: "Cross-platform installs",
        description: "Install via prebuilt binaries or Docker on Linux, macOS, and Windows.",
      },
      {
        title: "Actively expanding coverage",
        description: "Regularly updated with additional cluster administration and automation commands.",
      },
    ],
  },
];

export default function OperationalObservabilityPage() {
  return (
    <FeaturePage
      demo={<Operations />}
      title="Operations & Observability"
      description={
        <>
          See the <a href="https://docs.rustfs.com/en/operations" className="text-(--link) underline underline-offset-4">operations guide</a> for
          cluster health checks and maintenance procedures. Use the Console for interactive checks and the rc CLI for repeatable tasks.
        </>
      }
      sections={sections}
      variant="ops"
      benefits={
        <ProductBenefits title="Why enterprises choose RustFS for storage operations" items={[
          {
            title: "Spot capacity pressure",
            description: "Compare usage across nodes and check drive health in the Console. Identify where space is running low before scheduling an expansion.",
          },
          {
            title: "Investigate incidents",
            description: "Send storage metrics, logs, and traces to your OpenTelemetry stack. Compare application errors with events on the storage cluster.",
          },
          {
            title: "Automate routine work",
            description: "Use the rc CLI for repeatable storage tasks and the RustFS Operator to provision tenant clusters on Kubernetes.",
          },
        ]} />
      }
    />
  );
}
