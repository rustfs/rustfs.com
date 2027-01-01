import { localizedAlternates } from "@/lib/localized-routes";
import ContactUsButton from "@/components/business/buttons/contact-us"
import StatsStrip from "@/components/business/stats-strip"
import { getDockerPulls } from "@/lib/docker"
import { getGitHubMetrics } from "@/lib/github"
import { cn } from "@/lib/utils"
import RustFSLogo from "@/public/rustfs.logo.svg"
import { ArrowUpRightIcon, CpuIcon, DatabaseIcon, GitBranchIcon, ShieldCheckIcon } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"
import type { ComponentType, ReactNode } from "react"

export const metadata: Metadata = {
  alternates: localizedAlternates("about/"),
  title: "About RustFS & Our Team | Open-Source Object Storage",
  description: "Meet the RustFS team and learn about its Apache 2.0-licensed, S3-compatible distributed object storage for AI, cloud-native, and data center workloads.",
  keywords: "about RustFS, RustFS project, open source object storage, distributed object storage, Rust infrastructure, NVIDIA Inception, RDMA storage, DPU hardware acceleration",
};

const milestones = [
  {
    date: "2024.02",
    title: "First line of code",
    description: "The team began building a Rust-native distributed object storage system.",
  },
  {
    date: "2025.07.02",
    title: "Open-sourced",
    description: "Released to the open-source community under the Apache 2.0 license.",
  },
  {
    date: "2025.10.27",
    title: "10,000 GitHub stars",
    description: "Open-source storage teams began adopting RustFS at scale.",
  },
  {
    date: "2026.01.20",
    title: "20,000 GitHub stars",
    description: "Community momentum doubled across storage and AI workloads.",
  },
  {
    date: "2026.04.09",
    title: "NVIDIA Inception",
    description: "RustFS joined NVIDIA Inception, a global accelerator program for AI and technology startups.",
  },
  {
    date: "2026.04.26",
    title: "Beta release",
    description: "Entered beta with production-focused S3-compatible storage validation.",
  },
  {
    date: "2026.07.20",
    title: "30,000 GitHub stars",
    description: "RustFS surpassed 30,000 GitHub stars across the global open-source community.",
  },
  {
    date: "2026.09.16",
    title: "RustFS 1.0.0 GA",
    description: "The core object storage engine reached general availability for production workloads.",
  },
];

const leadership = [
  {
    name: "Kevin Lee",
    role: "CEO & Founder",
    linkedin: "https://www.linkedin.com/in/rustkevin",
    description:
      "Kevin has worked in open-source education for many years. He began preparing the RustFS team in 2023, and the project’s first line of code was written in February 2024.",
  },
  {
    name: "Hector Ma",
    role: "CTO",
    linkedin: "https://www.linkedin.com/in/hector-ma-331bb8205/",
    description:
      "An open-source infrastructure veteran with experience at IBM and GitLab China. His areas of focus include DevOps, DevSecOps, cloud-native systems, and object storage.",
  },
];

const teamGithubProfiles = [
  { handle: "overtrue", href: "https://github.com/overtrue" },
  { handle: "houseme", href: "https://github.com/houseme" },
  { handle: "cxymds", href: "https://github.com/cxymds" },
  { handle: "GatewayJ", href: "https://github.com/GatewayJ" },
  { handle: "heihutu", href: "https://github.com/heihutu" },
];

function ValueCard({
  icon: Icon,
  title,
  description,
}: {
  icon: ComponentType<{ className?: string }>;
  title: string;
  description: ReactNode;
}) {
  return (
    <article className="border border-border bg-card p-6">
      <Icon className="size-5 text-brand" />
      <h3 className="mt-6 text-lg font-semibold text-foreground">{title}</h3>
      <p className="mt-3 text-sm leading-7 text-muted-foreground">{description}</p>
    </article>
  );
}

const docLinkClassName = "text-brand underline decoration-brand/40 underline-offset-4 transition-colors hover:decoration-brand";

export default async function AboutPage() {
  const [dockerPulls, metrics] = await Promise.all([
    getDockerPulls(),
    getGitHubMetrics(),
  ]);

  return (
    <main className="relative z-10 flex-1 text-foreground">
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
        <div>
          <h1 className="type-display-md sm:type-display-lg text-foreground">
            Object storage built on a <span className="whitespace-nowrap">Rust-native</span>{" "}
            architecture
          </h1>
          <p className="type-body-lg mt-6 text-muted-foreground">
            RustFS is an Apache 2.0-licensed, S3-compatible distributed object storage system built in Rust for AI and data center workloads.
          </p>
          <p className="mt-4 max-w-4xl text-base leading-8 text-muted-foreground">
            RustFS is built for teams that need self-hosted storage for AI, cloud-native, and data center workloads. It helps organizations keep data and operations under their control while using familiar S3-compatible tools and workflows.
          </p>
          <p className="mt-4 text-base leading-8 text-muted-foreground">
            GitHub star and Docker Hub pull counts below use the same shared metrics source as the homepage. RustFS has surpassed 5 million installations worldwide, based on the milestone reported on December 22, 2026. RustFS is also a member of{" "}
            <a
              href="https://rustfs.com/blog/big-news-rustfs-joins-the-nvidia-inception-program/"
              className={docLinkClassName}
              rel="noreferrer"
              target="_blank"
            >
              NVIDIA Inception
            </a>
            , NVIDIA’s global accelerator program for startups.
          </p>
          <div className="mt-8">
            <StatsStrip metrics={metrics} dockerPulls={dockerPulls} />
          </div>
        </div>

        <div className="mt-12 grid gap-4 lg:grid-cols-2">
          <div className="border border-border bg-card p-6 lg:p-8">
            <span className="flex h-14 w-48 items-center">
              <RustFSLogo className="h-auto w-full" />
            </span>
            <h2 className="type-headline-md mt-10 max-w-xl text-foreground">
              A storage foundation that stays open, self-hosted, and programmable
            </h2>
            <p className="mt-5 text-sm leading-7 text-muted-foreground">
              RustFS handles bucket, object, IAM, lifecycle, and cluster workflows with{" "}
              <a
                href="https://docs.rustfs.com/en/administration/protocols/s3"
                className={docLinkClassName}
                rel="noreferrer"
                target="_blank"
              >
                S3 API compatibility for common object-storage operations
              </a>
              . Because it does not mirror every AWS S3 API edge case, configure your endpoint and validate the specific operations your workload depends on.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <ValueCard
              icon={ShieldCheckIcon}
              title="Apache 2.0 foundation"
              description="Open-source licensing keeps adoption, redistribution, and commercial deployment straightforward."
            />
            <ValueCard
              icon={DatabaseIcon}
              title="S3-compatible API"
              description="Applications connect using standard S3 SDKs and clients while RustFS manages the storage layer. Confirm required operations against the S3 protocol docs."
            />
            <ValueCard
              icon={CpuIcon}
              title="AI infrastructure path"
              description={
                <>
                  <Link href="/product/rdma/" className={docLinkClassName}>
                    S3 Over RDMA
                  </Link>{" "}
                  is an optional Apache-2.0 data path. On Linux, build with <code className="type-code">--features nixl</code> or <code className="type-code">--features cuobject</code>; both stay off until enabled. DPU offload and hardware encryption remain separate initiatives for data center workloads.
                </>
              }
            />
            <ValueCard
              icon={GitBranchIcon}
              title="Operator-first control"
              description="The Web Console, rc CLI, and OpenTelemetry signals are built for teams operating their own storage infrastructure."
            />
          </div>
        </div>
      </section>

      <section id="team" className="bg-muted/20">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
          <div className="grid gap-8 lg:grid-cols-[0.42fr_1fr]">
            <div>
              <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.22em] text-brand">
                The people behind RustFS
              </p>
              <h2 className="type-headline-md mt-4 text-foreground">
                Built by an experienced infrastructure team
              </h2>
            </div>
            <div>
              <p className="text-base leading-8 text-muted-foreground">
                RustFS brings together experience in open-source education, infrastructure engineering, DevOps, DevSecOps, cloud-native systems, and object storage. The team began taking shape in 2023, before development started in February 2024.
              </p>
              <div className="mt-8 grid gap-4 md:grid-cols-2">
                {leadership.map((member) => (
                  <article key={member.name} className="flex flex-col border border-border bg-card p-6">
                    <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-brand">
                      {member.role}
                    </p>
                    <h3 className="mt-3 text-xl font-semibold text-foreground">{member.name}</h3>
                    <p className="mt-3 flex-1 text-sm leading-7 text-muted-foreground">
                      {member.description}
                    </p>
                    <a
                      className={`${docLinkClassName} mt-5 inline-flex w-fit items-center gap-1.5 text-sm font-medium`}
                      href={member.linkedin}
                      rel="noreferrer"
                      target="_blank"
                    >
                      LinkedIn profile
                      <ArrowUpRightIcon className="size-4" aria-hidden="true" />
                    </a>
                  </article>
                ))}
              </div>
              <div className="mt-4 border border-border bg-card p-6">
                <h3 className="text-lg font-semibold text-foreground">The wider team</h3>
                <p className="mt-2 text-sm leading-7 text-muted-foreground">
                  Seven additional colleagues bring years of experience in IT. Approximately 80% focus on research and development and 20% on operations, including marketing and delivery.
                </p>
                <h4 className="mt-5 text-sm font-semibold text-foreground">Team GitHub profiles</h4>
                <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {teamGithubProfiles.map((profile) => (
                    <li key={profile.handle}>
                      <a
                        className={`${docLinkClassName} inline-flex items-center gap-1.5 text-sm`}
                        href={profile.href}
                        rel="noreferrer"
                        target="_blank"
                      >
                        @{profile.handle}
                        <ArrowUpRightIcon className="size-4" aria-hidden="true" />
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="product" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-[0.42fr_1fr]">
          <div>
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.22em] text-brand">
              Product &amp; development stage
            </p>
            <h2 className="type-headline-md mt-4 text-foreground">
              A self-hosted foundation for object data
            </h2>
          </div>
          <div>
            <p className="text-base leading-8 text-muted-foreground">
              RustFS is distributed object storage software for teams building AI and data pipelines, operating cloud-native platforms, or managing data center infrastructure. It provides an open-source alternative for storing and serving object data without giving up control of the deployment environment.
            </p>
            <div className="mt-8 grid gap-px border border-border bg-border md:grid-cols-2">
              <article className="bg-card p-6">
                <h3 className="text-lg font-semibold text-foreground">Storage and data workflows</h3>
                <p className="mt-3 text-sm leading-7 text-muted-foreground">
                  Manage buckets and objects, multipart uploads, lifecycle policies, erasure coding, and data tiering with RustFS tools, alongside common object operations through its S3-compatible API.
                </p>
                <Link href="/product/data-management/" className={`${docLinkClassName} mt-4 inline-flex items-center gap-1.5 text-sm font-medium`}>
                  Explore data management
                  <ArrowUpRightIcon className="size-4" aria-hidden="true" />
                </Link>
              </article>
              <article className="bg-card p-6">
                <h3 className="text-lg font-semibold text-foreground">Scale and operate</h3>
                <p className="mt-3 text-sm leading-7 text-muted-foreground">
                  Deploy distributed clusters with replication, self-healing, pool expansion, identity and access controls, and OpenTelemetry observability.
                </p>
                <Link href="/product/data-resilience/" className={`${docLinkClassName} mt-4 inline-flex items-center gap-1.5 text-sm font-medium`}>
                  Explore data resilience
                  <ArrowUpRightIcon className="size-4" aria-hidden="true" />
                </Link>
              </article>
              <article className="bg-card p-6">
                <h3 className="text-lg font-semibold text-foreground">Works with existing tools</h3>
                <p className="mt-3 text-sm leading-7 text-muted-foreground">
                  Connect common S3 SDKs, clients, backup systems, analytics tools, and AI pipelines. Validate the specific S3 operations your workload requires.
                </p>
                <Link href="/integration/" className={`${docLinkClassName} mt-4 inline-flex items-center gap-1.5 text-sm font-medium`}>
                  Browse integrations
                  <ArrowUpRightIcon className="size-4" aria-hidden="true" />
                </Link>
              </article>
              <article className="bg-card p-6">
                <h3 className="text-lg font-semibold text-foreground">Current release</h3>
                <p className="mt-3 text-sm leading-7 text-muted-foreground">
                  RustFS 1.0.0 GA was released on September 16, 2026. The core object storage engine is generally available; newer capabilities are labeled separately, including S3 Tables (Preview), KV Cache Buckets (Alpha), and hot pool expansion (Beta).
                </p>
                <Link href="/blog/announcing-rustfs-1-0-0-ga/" className={`${docLinkClassName} mt-4 inline-flex items-center gap-1.5 text-sm font-medium`}>
                  Read the GA announcement
                  <ArrowUpRightIcon className="size-4" aria-hidden="true" />
                </Link>
              </article>
            </div>
            <Link
              href="/demo/"
              className="motion-button mt-6 inline-flex min-h-12 items-center justify-center gap-2 bg-foreground px-5 text-sm font-semibold text-background hover:bg-foreground/90"
            >
              Explore the public demo
              <ArrowUpRightIcon className="size-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 pb-24 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-[0.42fr_1fr]">
          <div>
            <h2 className="type-headline-md text-foreground">
              Project timeline
            </h2>
            <p className="mt-4 text-sm leading-7 text-muted-foreground">
              Key milestones across RustFS engineering, open-source adoption, and AI infrastructure.
            </p>
          </div>

          <ol className="overflow-hidden border border-border bg-card">
            {[...milestones].reverse().map((item, index) => (
              <li
                key={`${item.date}-${item.title}`}
                className={cn(
                  "grid border-b border-border last:border-b-0 sm:grid-cols-[12.5rem_1fr]",
                  index === 0 && "bg-muted/20"
                )}
              >
                <div className="flex items-center gap-3 border-b border-border px-5 py-4 font-mono text-[10px] font-semibold uppercase tracking-[0.18em] sm:border-b-0 sm:border-r">
                  <time className="text-muted-foreground">{item.date}</time>
                </div>
                <div className="px-5 py-4">
                  <div>
                    <h3 className="text-lg font-semibold text-foreground">{item.title}</h3>
                    <p className="mt-2 text-sm leading-6 text-muted-foreground">{item.description}</p>
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="bg-muted/20">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="grid gap-8 border border-border bg-card p-8 lg:grid-cols-[1fr_auto] lg:items-end">
            <div>
              <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.22em] text-brand">RustFS</p>
              <h2 className="type-headline-md mt-4 text-foreground">Contact</h2>
              <address className="mt-5 text-base not-italic leading-8 text-muted-foreground">
                3550 Lenox Road NE<br />
                Atlanta, Georgia 30326
              </address>
            </div>
            <ContactUsButton href="/contact-us" label="Talk to our team" className="!h-12 !px-5 !py-0 leading-none" />
          </div>
        </div>
      </section>
    </main>
  );
}
