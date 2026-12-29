import type { Metadata } from "next";
import Link from "next/link";

import { SITE_CONFIG } from "@/app.config";
import FeaturePage, { ProductBenefits, type FeaturePageFaqItem } from "@/components/business/feature-page";
import ProductSectionIllustration from "@/components/business/product-section-illustration";
import { cliSection, consoleSection, multiTenantSection } from "@/components/business/product/operations-sections";
import RcTryNowButton from "@/components/business/rc-try-now-button";

const path = "/product/cluster-operations/";
const title = "Cluster Operations | RustFS";
const description = "Manage RustFS clusters efficiently and flexibly with a feature-rich Web Console and the native rc command-line client.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: path },
  openGraph: { title, description, url: path, type: "website", images: [SITE_CONFIG.ogImagePath] },
  twitter: { card: "summary_large_image", title, description },
};

const faqs: FeaturePageFaqItem[] = [
  {
    question: "How do I sign in to the RustFS Console?",
    answer: (
      <>
        The Console listens on port 9001 by default. Sign in with the configured{" "}
        <code className="type-code">RUSTFS_ACCESS_KEY</code> and{" "}
        <code className="type-code">RUSTFS_SECRET_KEY</code>. Change default credentials before exposing the Console and
        review the <Link href="/product/security-compliance/" className="text-(--link) underline underline-offset-4">security controls</Link>.
      </>
    ),
  },
  {
    question: "Can I use mc to manage a RustFS cluster?",
    answer: (
      <>
        rc is not fully compatible with mc and has commands of its own. We recommend using the{" "}
        <Link href="/download/cli/" className="text-(--link) underline underline-offset-4">RustFS rc CLI</Link>{" "}
        to manage RustFS clusters.
      </>
    ),
  },
  {
    question: "Can tenants created by the RustFS Operator add storage pools?",
    answer: (
      <>
        Yes. Operator-managed tenants support adding multiple storage pools. Review the{" "}
        <Link href="/product/pool-expansion/" className="text-(--link) underline underline-offset-4">pool expansion guide</Link>{" "}
        and plan for your deployment&apos;s requirements.
      </>
    ),
  },
  {
    question: "Should I use the RustFS Operator or the Helm chart?",
    answer: (
      <>
        Choose the Operator to manage multiple isolated tenants. The Helm chart deploys a single RustFS cluster per
        release and does not provide Operator-style tenant management. Explore the{" "}
        <Link href="/download/server/" className="text-(--link) underline underline-offset-4">server installation options</Link>.
      </>
    ),
  },
];

export default function ClusterOperationsPage() {
  return (
    <FeaturePage
      title="Cluster Operations"
      variant="cluster-operations"
      demo={<ProductSectionIllustration variant="ops" sectionIndex={1} />}
      benefits={
        <ProductBenefits title="Manage storage across teams" items={[
          {
            title: "Manage clusters in one place",
            description: "Use the RustFS Console to manage buckets, update access policies, and expand storage pools.",
          },
          {
            title: "Automate routine tasks",
            description: "Turn recurring tasks into scripts with the rc CLI, from creating buckets to managing user permissions.",
          },
          {
            title: "Isolate tenant resources",
            description: "Use the RustFS Operator on Kubernetes to provision separate tenants with their own credentials and capacity limits.",
          },
        ]} />
      }
      sections={[
        consoleSection,
        {
          ...cliSection,
          action: <RcTryNowButton />,
        },
        multiTenantSection,
      ]}
      faqs={faqs}
    />
  );
}
