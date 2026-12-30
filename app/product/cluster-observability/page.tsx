import type { Metadata } from "next";
import Link from "next/link";

import { SITE_CONFIG } from "@/app.config";
import FeaturePage, { ProductBenefits, type FeaturePageFaqItem } from "@/components/business/feature-page";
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

const faqs: FeaturePageFaqItem[] = [
  {
    question: "Does RustFS Prometheus support both pull and push modes?",
    answer: (
      <>
        RustFS currently supports push mode only. Metrics are pushed directly by RustFS to a remote Prometheus endpoint. If you need pull mode, see the Prometheus documentation and add the{" "}
        <code className="type-code">--web.enable-otlp-receiver</code> flag.
      </>
    ),
  },
  {
    question: "Do I need to install OpenTelemetry myself?",
    answer: (
      <>
        An official <code className="type-code">docker-compose.yml</code> is provided (
        <Link
          className="break-words text-(--link) underline underline-offset-4"
          href="https://github.com/rustfs/rustfs/blob/main/.docker/observability/docker-compose.yml"
        >
          https://<wbr />github.com/<wbr />rustfs/<wbr />rustfs/<wbr />blob/<wbr />main/<wbr />.docker/<wbr />observability/<wbr />docker-compose.yml
        </Link>
        ). Running <code className="type-code">docker compose up -d</code> starts all of the services. Then add the environment variable{" "}
        <code className="type-code">RUSTFS_OBS_ENDPOINT=http:otel-ip:4318</code> to the{" "}
        <code className="type-code">/etc/default/rustfs</code> configuration file.
      </>
    ),
  },
];

export default function ClusterObservabilityPage() {
  return (
    <FeaturePage
      title="Cluster Observability"
      variant="cluster-observability"
      demo={<Operations />}
      benefits={
        <ProductBenefits title="Track cluster health and capacity" items={[
          {
            title: "Spot hardware issues",
            description: "Check node status, drive health, and uptime in the console to see which parts of the cluster need attention.",
          },
          {
            title: "Plan for growth",
            description: "Compare storage usage with total capacity and track bucket and object counts to decide when to add space.",
          },
          {
            title: "Investigate incidents",
            description: "Export metrics, logs, and traces through OpenTelemetry to investigate storage issues alongside application activity.",
          },
        ]} />
      }
      sections={[telemetrySection, clusterInsightsSection]}
      faqs={faqs}
    >
      <p className="text-sm leading-6 text-muted-foreground">
        Configure RustFS to export telemetry to an OpenTelemetry Collector. The Docker Compose observability profile provides a reference deployment of the Collector, Prometheus, Grafana, and Loki; these services must be started and configured.
      </p>
    </FeaturePage>
  );
}
