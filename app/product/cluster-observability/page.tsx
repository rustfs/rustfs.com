import type { Metadata } from "next";

import { SITE_CONFIG } from "@/app.config";
import FeaturePage from "@/components/business/feature-page";
import Operations from "@/components/business/product/operations";
import { clusterInsightsSection, telemetrySection } from "@/components/business/product/operations-sections";

const path = "/product/cluster-observability/";
const title = "Cluster Observability | RustFS";
const description = "Monitor RustFS cluster activity with OpenTelemetry and a reference stack for Grafana, Prometheus, and Loki.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: path },
  openGraph: { title, description, url: path, type: "website", images: [SITE_CONFIG.ogImagePath] },
  twitter: { card: "summary_large_image", title, description },
};

export default function ClusterObservabilityPage() {
  return (
    <FeaturePage
      title="Cluster Observability"
      variant="cluster-observability"
      demo={<Operations />}
      sections={[telemetrySection, clusterInsightsSection]}
    >
      <p className="text-sm leading-6 text-muted-foreground">
        Configure RustFS to export telemetry to an OpenTelemetry Collector. The Docker Compose observability profile provides a reference deployment of the Collector, Prometheus, Grafana, and Loki; these services must be started and configured.
      </p>
    </FeaturePage>
  );
}
