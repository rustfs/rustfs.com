import { SITE_CONFIG } from "@/app.config";
import { TrackedDownloadLink } from "@/components/business/buttons/download-link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ArrowRightIcon, BadgeCheckIcon } from "lucide-react";
import Link from "next/link";
import type { Metadata } from "next";
import type { ReactElement } from "react";

export const metadata: Metadata = {
  alternates: { canonical: "pricing/" },
  title: "Pricing & Enterprise Support | RustFS",
  description: "Self-host RustFS for free, buy support in RustFS Connect, or talk to our team about an enterprise deployment.",
  openGraph: {
    title: "Pricing & Enterprise Support | RustFS",
    description: "Self-host RustFS for free, buy support in RustFS Connect, or talk to our team about an enterprise deployment.",
    type: "website",
    url: `${SITE_CONFIG.primaryDomain}/pricing/`,
    images: [
      {
        url: `${SITE_CONFIG.primaryDomain}${SITE_CONFIG.ogImagePath}`,
        width: 1200,
        height: 630,
        alt: "RustFS — High-Performance S3 Object Storage",
      },
    ],
  },
};

const enterpriseServices = [
  "Dedicated RustFS support team",
  "S3-compatible object storage deployment guidance",
  "Specialist support for S3 over RDMA",
  "Specialist support for KV Bucket",
  "Hardware sizing and selection",
  "Software configuration recommendations",
  "Usable capacity estimates",
  "Cluster topology audits",
  "Data migration planning",
  "Hands-on data migration assistance",
  "Regular cluster health checks",
  "Support for hot and cold pool expansion",
  "Priority bug and security fixes, expedited patches, and security alerts",
  "Compatibility reviews for older RustFS versions",
  "Adaptations for legacy deployments",
  "Custom integration support for your applications and tools",
];

function PricingCard({
  label,
  title,
  description,
  points,
  chips,
  action,
  emphasized,
}: {
  label: string;
  title: string;
  description: string;
  points: string[];
  chips: string[];
  action: ReactElement;
  emphasized?: boolean;
}) {
  const isEmphasized = Boolean(emphasized);

  return (
    <article
      className={cn(
        "border border-border bg-card",
        isEmphasized && "border-brand"
      )}
    >
      <div className={cn("border-b border-border p-6", isEmphasized && "bg-brand/5")}>
        <p className="relative text-[11px] font-semibold uppercase tracking-[0.22em] text-brand">{label}</p>
        <h2 className="relative mt-4 type-headline-md text-foreground">{title}</h2>
        <div className="relative mt-5 flex flex-wrap gap-2">
          {chips.map((chip) => (
            <Badge
              key={chip}
              variant="outline"
              className={cn(
                "h-7 bg-background/45 px-2.5 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground",
                isEmphasized && "border-brand/40 bg-brand/5 text-brand"
              )}
            >
              {chip}
            </Badge>
          ))}
        </div>
        <p className="relative mt-4 text-sm leading-7 text-muted-foreground">{description}</p>
        <div className="pt-6">
          <Button asChild variant={isEmphasized ? "default" : "outline"} size="lg" className="h-11 px-4 text-sm font-semibold">
            {action}
          </Button>
        </div>
      </div>
      <ul>
        {points.map((point) => (
          <li key={point} className="flex gap-3 border-b border-border px-6 py-3 last:border-b-0">
            <BadgeCheckIcon aria-hidden="true" className={cn("motion-icon-tile mt-0.5 size-4 shrink-0", isEmphasized ? "text-brand" : "text-muted-foreground")} />
            <span className="text-sm leading-6 text-foreground">{point}</span>
          </li>
        ))}
      </ul>
    </article>
  );
}

export default function PricingPage() {
  return (
    <main className="relative z-10 flex-1 text-foreground">
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-brand">Pricing</p>
          <h1 className="mt-5 type-headline-lg sm:type-display-md lg:type-display-lg">
            RustFS plans and pricing
          </h1>
          <p className="type-body-lg mt-5 max-w-3xl text-muted-foreground">
            Self-host RustFS for free under Apache 2.0. Optional support covers every node in one
            cluster. Your subscription leaves storage features and capacity limits unchanged.
          </p>
          <Button asChild size="lg" className="mt-6 text-sm">
            <a href="https://connect.rustfs.com/buy">
              Buy RustFS support
              <ArrowRightIcon data-icon="inline-end" aria-hidden="true" />
            </a>
          </Button>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            <a className="font-medium text-brand underline underline-offset-4" href="https://connect.rustfs.com/register">
              Create a Connect account
            </a>{" "}
            with your email, or sign in with your email or linked GitHub account. Review the price
            and renewal terms in Stripe before you pay.
          </p>
        </div>

        <div className="mt-12 grid items-stretch gap-4 lg:grid-cols-2">
          <PricingCard
            label="Community support"
            title="Free"
            description="Self-host RustFS for development, testing, or production. Your team manages deployment, upgrades, and troubleshooting."
            chips={["Apache 2.0", "No license fees"]}
            action={
              <TrackedDownloadLink>
                Download RustFS
                <ArrowRightIcon data-icon="inline-end" className="size-4" />
              </TrackedDownloadLink>
            }
            points={[
              "S3-compatible storage on your infrastructure",
              "Installation guides for servers, Docker, and Kubernetes",
              "Self-managed migrations and cluster expansion",
              "Community help and issue tracking on GitHub",
            ]}
          />
          <PricingCard
            label="Dedicated support"
            title="Enterprise"
            description="Get dedicated help from design through production. We tailor pricing and service levels to your deployment."
            emphasized
            chips={["Everything in Free", `+ ${enterpriseServices.length} services`, "Custom pricing"]}
            action={
              <Link href="/contact-us/">
                Talk to our team
                <ArrowRightIcon data-icon="inline-end" className="size-4" />
              </Link>
            }
            points={enterpriseServices}
          />
        </div>
      </section>

      <section className="border-y border-border bg-muted/20">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="flex flex-col items-start justify-between gap-6 border border-brand/30 bg-brand/5 p-6 sm:p-8 lg:flex-row lg:items-center">
            <div>
              <h2 className="type-headline-sm sm:type-headline-md">How do I see my support plan in Console?</h2>
              <p className="type-body-md mt-2 max-w-2xl text-muted-foreground">
                Use an <code>rc</code> alias configured for your cluster’s Admin API v5 endpoint.
                Replace <code>prod</code> with that alias and run <code>rc admin license show prod</code>{" "}
                to get the deployment ID before checkout. After payment, open My services from your
                email. From any node, run <code>rc admin license import prod ./rustfs.license</code>{" "}
                with the downloaded filename, or run <code>rc admin license import prod -</code> and
                paste the signed link within five minutes. Open License in Console to check your plan
                and service dates. After renewal, import the new file.
              </p>
            </div>
            <Button asChild size="lg" className="text-sm">
              <a href="https://connect.rustfs.com/buy">
                Open My services
                <ArrowRightIcon data-icon="inline-end" aria-hidden="true" />
              </a>
            </Button>
          </div>
        </div>
      </section>
    </main>
  );
}
