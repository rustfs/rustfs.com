import type { Metadata } from "next";
import Link from "next/link";
import {
  ActivityIcon, ArrowLeftRightIcon, ChartNoAxesCombinedIcon, CheckCircleIcon,
  ClipboardCheckIcon, DatabaseBackupIcon, HardDriveIcon, ListPlusIcon,
  ServerIcon, Settings2Icon, ShieldCheckIcon, TerminalIcon,
} from "lucide-react";

import { SITE_CONFIG } from "@/app.config";
import FeaturePage, { type FeaturePageFaqItem, type FeaturePageSection } from "@/components/business/feature-page";

const path = "/product/pool-expansion/";
const title = "Storage Pool Expansion and Management | RustFS";
const description =
  "Expand RustFS storage pools, rebalance existing objects, and safely decommission pools as your storage needs change.";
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
    title: "Hot expansion",
    beta: true,
    description: "Add storage capacity from the RustFS web console without restarting the cluster.",
    items: [
      {
        title: "Zero downtime",
        icon: ActivityIcon,
        description: "S3 reads and writes continue while you add storage pools.",
      },
      {
        title: "Online configuration checks",
        icon: CheckCircleIcon,
        description: "RustFS automatically validates each new pool’s configuration and checks that its services are online.",
      },
      {
        title: "Multi-pool expansion",
        icon: ListPlusIcon,
        description: "Add multiple storage pools in a single operation.",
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
        icon: ServerIcon,
        description: "Format the new drives and configure RustFS. Leave the new service stopped so it does not generate a separate deployment ID.",
      },
      {
        title: "Update the volume list",
        icon: Settings2Icon,
        description: (
          <>
            Stop RustFS on the existing servers. Append the new pools to <code className="type-code">RUSTFS_VOLUMES</code> and
            use the same ordered list on every server.
          </>
        ),
      },
      {
        title: "Restart and verify",
        icon: HardDriveIcon,
        description: (
          <>
            Start RustFS on all servers together. Use the <Link href="/download/cli/">RustFS CLI</Link> to
            run <code className="type-code">rc admin pool list</code> with your cluster alias and verify that every pool is online.
          </>
        ),
      },
    ],
  },
  {
    id: "data-rebalancing",
    title: "Data rebalancing",
    description: "Redistribute existing objects across active pools after expansion to balance storage utilization.",
    items: [
      {
        title: "Move existing objects",
        icon: ArrowLeftRightIcon,
        description: "New writes can use added capacity, but existing objects stay in their original pools until you start a rebalance.",
        href: "https://docs.rustfs.com/en/operations/scaling/data-rebalancing",
      },
      {
        title: "Monitor progress",
        icon: ChartNoAxesCombinedIcon,
        description: "Start, monitor, or stop rebalancing from the Console or rc. Objects already moved remain in their new pools if the operation is stopped.",
      },
      {
        title: "Plan the operation",
        icon: TerminalIcon,
        description: "Use at least two active pools, check cluster health and free capacity, and avoid running decommissioning at the same time.",
      },
    ],
  },
  {
    id: "pool-decommission",
    title: "Pool decommission",
    description: "Drain a selected pool into the remaining active pools before retiring its hardware or removing it from the cluster.",
    items: [
      {
        title: "Move data before removal",
        icon: DatabaseBackupIcon,
        description: "Start and monitor decommissioning from the Console or rc. Canceling does not move already relocated objects back.",
        href: "https://docs.rustfs.com/en/operations/scaling/storage-pool-decommission",
      },
      {
        title: "Check capacity and health",
        icon: ShieldCheckIcon,
        description: "Keep at least one active pool and enough free space for the data being drained plus 30% headroom. Verify cluster health and do not run a rebalance simultaneously.",
      },
      {
        title: "Complete the retirement",
        icon: ClipboardCheckIcon,
        description: "Confirm the drain completed without failures, then update the topology on the remaining nodes and restart as documented.",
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
              { "@type": "ListItem", position: 2, name: "Product", item: `${SITE_CONFIG.primaryDomain}/product/` },
              { "@type": "ListItem", position: 3, name: "Pool Expansion", item: `${SITE_CONFIG.primaryDomain}${path}` },
            ],
          }),
        }}
      />
    </FeaturePage>
  );
}
