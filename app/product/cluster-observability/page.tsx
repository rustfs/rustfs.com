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
    question: "RustFS 的 Prometheus 同时支持 Pull 和 Push 模式么？",
    answer: (
      <>
        RustFS 目前只支持 Push 模式，metrics 由 RustFS 直接推送到远端 Prometheus 端点。如果需要 Pull 模式，参考 Prometheus 文档，添加{" "}
        <code className="type-code">--web.enable-otlp-receiver</code> 参数即可。
      </>
    ),
  },
  {
    question: "OpenTelemetry 需要自行安装么？",
    answer: (
      <>
        官方提供 <code className="type-code">docker-compose.yml</code>（
        <Link
          className="break-words text-(--link) underline underline-offset-4"
          href="https://github.com/rustfs/rustfs/blob/main/.docker/observability/docker-compose.yml"
        >
          https://<wbr />github.com/<wbr />rustfs/<wbr />rustfs/<wbr />blob/<wbr />main/<wbr />.docker/<wbr />observability/<wbr />docker-compose.yml
        </Link>
        ），<code className="type-code">docker compose up -d</code> 可以让所有服务运行起来，在{" "}
        <code className="type-code">/etc/default/rustfs</code> 配置文件中添加环境变量{" "}
        <code className="type-code">RUSTFS_OBS_ENDPOINT=http:otel-ip:4318</code>即可。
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
