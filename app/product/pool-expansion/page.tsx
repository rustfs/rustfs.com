import type { Metadata } from "next";
import Link from "next/link";

import { SITE_CONFIG } from "@/app.config";
import FeaturePage, { type FeaturePageFaqItem, type FeaturePageSection } from "@/components/business/feature-page";

const path = "/product/pool-expansion/";
const title = "Storage Pool Expansion for S3 Object Storage | RustFS";
const description =
  "Expand a RustFS cluster without downtime in three web console steps, or add storage pools manually during a planned restart. Compare hot and cold expansion.";
const cover = `${SITE_CONFIG.primaryDomain}/images/blog/pool-expansion-cold-and-hot-expansion/cover.png`;

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: path },
  openGraph: {
    title,
    description,
    url: path,
    siteName: "RustFS",
    type: "website",
    images: [{ url: cover, width: 2400, height: 1260, alt: "RustFS hot and cold pool expansion" }],
  },
  twitter: { card: "summary_large_image", site: SITE_CONFIG.twitterHandle, title, description, images: [cover] },
};

const sections: FeaturePageSection[] = [
  {
    id: "hot-expansion",
    title: "Hot expansion (Beta)",
    description: "Add capacity in three steps in the RustFS web console while S3 reads and writes continue.",
    items: [
      {
        title: "Stage the new pool",
        description: "In Pool Management → Expansion, select Enter Maintenance Mode. Append the new pool address without changing the order of existing pools.",
      },
      {
        title: "Run online preflight checks",
        description: "Select Check Configuration, then Run Preflight Check. RustFS checks for duplicate endpoints and incompatible erasure layouts, and verifies that every new drive is online.",
      },
      {
        title: "Apply the change without a restart",
        description: "Once both checks pass, select Exit Maintenance & Hot-Reload. Verify the new pool in Pool Management. Hot reload cannot run during rebalancing or pool decommissioning.",
      },
    ],
  },
  {
    id: "cold-expansion",
    title: "Cold expansion",
    description: "Configure the servers manually during a maintenance window. No web console is required. S3 requests pause briefly during the restart.",
    items: [
      {
        title: "Prepare the servers",
        description: "Format the new drives and configure RustFS. Leave the new service stopped so it does not generate a separate deployment ID.",
      },
      {
        title: "Update the volume list",
        description: (
          <>
            Stop RustFS on the existing servers. Append the new pools to <code className="type-code">RUSTFS_VOLUMES</code> and
            use the same ordered list on every server.
          </>
        ),
      },
      {
        title: "Restart and verify",
        description: (
          <>
            Start RustFS on all servers together. Use the <Link href="/download/cli/">RustFS CLI</Link> to
            run <code className="type-code">rc admin pool list</code> with your cluster alias and verify that every pool is online.
          </>
        ),
      },
    ],
  },
];

const faqs: FeaturePageFaqItem[] = [
  {
    question: "What requirements must existing and new pools meet during expansion?",
    answer: (
      <>
        The striping and erasure coding (EC) configuration must be identical across existing and new pools. Specifically,
        these three environment variables must have the same values:{" "}
        <code className="type-code">RUSTFS_ERASURE_SET_DRIVE_COUNT</code>,{" "}
        <code className="type-code">RUSTFS_STORAGE_CLASS_STANDARD</code>, and{" "}
        <code className="type-code">RUSTFS_STORAGE_CLASS_RRS</code>.
      </>
    ),
  },
  {
    question: "Does pool expansion cause service downtime?",
    answer:
      "Hot expansion runs online with zero downtime and does not interrupt S3 services. Cold expansion requires restarting all nodes, which causes a brief service interruption lasting only a few seconds.",
  },
  {
    question: "Do existing and new pools need the exact same node count, drive count, and configuration?",
    answer:
      "No. Only the striping and EC configuration must match. For example, if an existing pool uses a 4x4 topology, the new pool can use 4x4, 4x8, 8x8, or another compatible topology.",
  },
  {
    question: "Is there a limit on the number of pools you can add?",
    answer: "No. There is no limit on the number of pools, and you can continuously expand a cluster with multiple pools.",
  },
  {
    question: "Can existing and new pools run different RustFS versions?",
    answer:
      "Different RustFS versions may introduce data compatibility issues. We recommend running the same RustFS version across both existing and new pools.",
  },
];

function PoolDiagram() {
  return (
    <figure className="border border-border bg-muted p-4 sm:p-6">
      <figcaption className="type-label-md flex flex-wrap justify-between gap-2 text-muted-foreground">
        <span>Example cluster</span>
        <span>4 drives per pool</span>
      </figcaption>
      <div className="type-headline-md mt-4">2 pools → 4 pools</div>
      <div className="mt-6 grid grid-cols-2 gap-3">
        {["Pool 0", "Pool 1", "+ Pool 2", "+ Pool 3"].map((pool, index) => (
          <div key={pool} className={index < 2 ? "border border-border bg-card p-4" : "bg-brand p-4 text-brand-foreground"}>
            <div className="type-label-md">{pool}</div>
            <div className="mt-4 grid grid-cols-4 gap-2" aria-hidden="true">
              {[0, 1, 2, 3].map((drive) => <span key={drive} className="aspect-square bg-current" />)}
            </div>
          </div>
        ))}
      </div>
    </figure>
  );
}

function ExpansionBenefits() {
  return (
    <section className="border-t border-border py-8 lg:pb-16">
      <h2 className="type-headline-sm sm:type-headline-md">Why enterprises choose pool expansion</h2>
      <div className="mt-6 grid gap-px border border-border bg-border md:grid-cols-3">
        <article className="bg-muted p-6">
          <h3 className="type-title">Grow capacity on demand</h3>
          <p className="type-body-md mt-2 text-muted-foreground">
            Add as many pools as you need, one at a time or in batches. Existing objects stay in place until you rebalance.
          </p>
        </article>
        <article className="bg-muted p-6">
          <h3 className="type-title">Meet uptime requirements</h3>
          <p className="type-body-md mt-2 text-muted-foreground">
            Keep critical workloads online with hot expansion, or schedule cold expansion during planned server maintenance.
          </p>
        </article>
        <article className="bg-muted p-6">
          <h3 className="type-title">Extend your existing cluster</h3>
          <p className="type-body-md mt-2 text-muted-foreground">
            Keep one distributed storage architecture as you grow.
            {" "}<Link className="text-(--link) underline underline-offset-4" href="/contact-us/">Get enterprise support</Link> for planning and rollout.
          </p>
        </article>
      </div>
    </section>
  );
}

export default function PoolExpansionPage() {
  return (
    <FeaturePage
      variant="expansion"
      title="Pool Expansion"
      demo={<PoolDiagram />}
      benefits={<ExpansionBenefits />}
      sections={sections}
      faqs={faqs}
      links={[
        { label: "Contact RustFS", href: "/contact-us/" },
        { label: "Download", href: "/download", variant: "outline" },
      ]}
    >
      <p className="type-body-md border-t border-border pt-6 text-muted-foreground">
        <strong className="text-foreground">Before you expand:</strong> Match the existing
        {" "}<Link className="text-(--link) underline underline-offset-4" href="/knowledge-center/erasure-coding-explained/">erasure coding</Link> layout,
        including the number of drives per set and the parity settings for each storage class.
      </p>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_CONFIG.primaryDomain}/` },
              { "@type": "ListItem", position: 2, name: "High Availability & Scale", item: `${SITE_CONFIG.primaryDomain}/product/high-availability-scale/` },
              { "@type": "ListItem", position: 3, name: "Pool Expansion", item: `${SITE_CONFIG.primaryDomain}${path}` },
            ],
          }),
        }}
      />
    </FeaturePage>
  );
}
