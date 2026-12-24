import Link from "next/link";
import {
  ActivityIcon, BarChart3Icon, BoxesIcon, ChartNoAxesCombinedIcon, CircleGaugeIcon,
  CloudCogIcon, DatabaseIcon, FileTerminalIcon, HardDriveIcon, LayersIcon,
  MonitorCogIcon, NetworkIcon, RefreshCwIcon, ShieldCheckIcon, TerminalIcon,
} from "lucide-react";

import type { FeaturePageSection } from "@/components/business/feature-page";

export const multiTenantSection: FeaturePageSection = {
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
      icon: HardDriveIcon,
      description: "Add storage pools through the Operator. Expansion still follows erasure-coding quorum rules and requires a coordinated restart—review the cluster lifecycle guide before planning maintenance.",
    },
    {
      title: "MNMD cluster provisioning",
      icon: NetworkIcon,
      description: "Provision multi-node, multi-disk RustFS clusters with simultaneous multi-writer access for high-concurrency workloads.",
    },
    {
      title: "Tenant-aware resource isolation",
      icon: LayersIcon,
      description: "Enforce capacity quotas, IOPS limits, and isolated credentials across storage pools.",
    },
  ],
};

export const consoleSection: FeaturePageSection = {
  title: "Console operations",
  items: [
    {
      title: "Intuitive data management",
      icon: DatabaseIcon,
      description: "Manage buckets, objects, and lifecycle policies directly from the Web Console.",
    },
    {
      title: "Granular security administration",
      icon: ShieldCheckIcon,
      description: "Manage IAM, audit logging, and data encryption.",
    },
    {
      title: "Centralized cluster orchestration",
      icon: MonitorCogIcon,
      description: "Expand, rebalance, and decommission storage pools from a single control plane.",
    },
  ],
};

export const telemetrySection: FeaturePageSection = {
  id: "otel-support",
  title: "OpenTelemetry support",
  description: "Export logs, metrics, and traces to any OpenTelemetry-compatible observability stack.",
  items: [
    {
      title: "Full-stack observability",
      icon: ChartNoAxesCombinedIcon,
      description: "Unify logs, traces, and metrics using native OpenTelemetry instrumentation.",
    },
    {
      title: "Streamlined container deployment",
      icon: BoxesIcon,
      description: "Spin up Prometheus, Grafana, and Loki for metrics and logs.",
    },
    {
      title: "Flexible environment configuration",
      icon: CloudCogIcon,
      description: "Tune observability endpoints and export levels via environment configuration.",
    },
  ],
};

export const clusterInsightsSection: FeaturePageSection = {
  title: "Cluster insights",
  description: "Give operators real-time visibility into node health, drive status, capacity, buckets, and object counts.",
  items: [
    {
      title: "Cluster status monitoring",
      icon: ActivityIcon,
      description: "Monitor cluster nodes, drive health, and uptime at a glance.",
    },
    {
      title: "Capacity statistics",
      icon: CircleGaugeIcon,
      description: "Track total capacity and current usage in real time.",
    },
    {
      title: "Live bucket & object metrics",
      icon: BarChart3Icon,
      description: "Inspect bucket and object counts directly in the console.",
    },
  ],
};

export const cliSection: FeaturePageSection = {
  title: "RustFS client CLI",
  description: "Use rc for repeatable storage administration from local terminals, automation, and operational runbooks.",
  items: [
    {
      title: "Comprehensive command set",
      icon: TerminalIcon,
      description: "Run bucket, object, cluster, and IAM operations from the command line.",
    },
    {
      title: "Cross-platform installs",
      icon: FileTerminalIcon,
      description: "Install via prebuilt binaries or Docker on Linux, macOS, and Windows.",
    },
    {
      title: "Actively expanding coverage",
      icon: RefreshCwIcon,
      description: "Regularly updated with additional cluster administration and automation commands.",
    },
  ],
};

export const operationsSections = [
  multiTenantSection,
  consoleSection,
  telemetrySection,
  clusterInsightsSection,
  cliSection,
];
