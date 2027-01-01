import { localizedAlternates } from "@/lib/localized-routes";
import Operations from "@/components/business/product/operations";
import FeaturePage, { ProductBenefits } from "@/components/business/feature-page";
import { operationsSections } from "@/components/business/product/operations-sections";
import type { Metadata } from "next";

export const metadata: Metadata = {
  alternates: localizedAlternates("product/operational-observability/"),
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

export default function OperationalObservabilityPage() {
  return (
    <FeaturePage
      demo={<Operations />}
      title="Operations & Observability"
      sections={operationsSections}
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
