import { labels, stories } from "./product/copy";
import DropInReplacement from "./product/drop-in-replacement";
import style from "./product/experience.module.css";
import { cn } from "@/lib/utils";
import AppleIcon from "@/public/svgs/brands/apple.svg";
import LinuxIcon from "@/public/svgs/brands/linux.svg";
import WindowsIcon from "@/public/svgs/brands/windows.svg";
import { DataFlowLine, DataFlowPulse, DiagramSurface } from "./data-flow-motion";
import ProductSectionIllustration from "./product-section-illustration";
import {
  ArrowRightIcon,
  BotIcon,
  BracesIcon,
  CassetteTapeIcon,
  Clock3Icon,
  CloudCogIcon,
  CloudIcon,
  DatabaseIcon,
  FolderIcon,
  HardDriveIcon,
  LockIcon,
  MonitorCogIcon,
  NetworkIcon,
  PlusIcon,
  ServerCogIcon,
  ShieldCheckIcon,
  SquareTerminalIcon,
  TimerResetIcon,
  WorkflowIcon,
  WrenchIcon,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

export interface FeaturePageSection {
  id?: string;
  title: string;
  beta?: boolean;
  description?: ReactNode;
  action?: ReactNode;
  items?: {
    title: string;
    description: ReactNode;
    href?: string;
    icon: LucideIcon;
  }[];
}

function sectionId(title: string, explicitId?: string) {
  return (
    explicitId ??
    title
      .toLowerCase()
      .replace(/&/g, "and")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
  );
}

export interface FeaturePageLink {
  label: string;
  href: string;
  variant?: "default" | "outline";
}

export interface FeaturePageFaqItem {
  question: string;
  answer: ReactNode;
}

export type FeaturePageVariant = "protocol" | "data" | "resilience" | "ops" | "security" | "replication" | "expansion" | "rdma" | "migration" | "cluster-operations" | "cluster-observability";

interface FeaturePageProps {
  title: string;
  sections: FeaturePageSection[];
  links?: FeaturePageLink[];
  variant: FeaturePageVariant;
  demo: ReactNode;
  benefits?: ReactNode;
  overview?: ReactNode;
  resources?: { title: string; href: string; description: string }[];
  faqsTitle?: string;
  faqs?: FeaturePageFaqItem[];
  children?: ReactNode;
}

export function ProductBenefits({ title, items }: {
  title: string;
  items: { title: string; description: ReactNode }[];
}) {
  return (
    <section className="border-t border-border py-8 lg:pb-16">
      <h2 className="font-display text-2xl font-semibold sm:type-headline-md">{title}</h2>
      <div className="mt-8 grid gap-6 lg:grid-cols-3 xl:gap-8">
        {items.map(({ title, description }) => (
          <article key={title} className="bg-card p-6 shadow-[0_8px_40px_rgb(0_0_0/0.06)] sm:p-8 dark:ring-1 dark:ring-border">
            <h3 className="font-display text-2xl font-semibold text-balance sm:text-3xl">{title}</h3>
            <p className="type-body-md mt-5 text-foreground [&_strong]:font-semibold">{description}</p>
          </article>
        ))}
      </div>
    </section>
  );
}

function ProductLinks({ links }: { links?: FeaturePageLink[] }) {
  const productLinks = links ?? [
    { label: "Contact RustFS", href: "/contact-us/" },
    { label: "Download", href: "/download/", variant: "outline" as const },
  ];

  return (
    <div className={style.links}>
      {productLinks.map(link => (
        <Link key={link.href} href={link.href} data-block-hover={link.variant === "outline" ? "compact" : "cta"}>
          {link.label}<ArrowRightIcon aria-hidden="true" />
        </Link>
      ))}
    </div>
  );
}

function VisualFrame({ children, label }: { children: ReactNode; label: string }) {
  return (
    <DiagramSurface label={label} className="flex h-full min-h-80 items-center overflow-hidden border border-border p-4 sm:p-8">
      <div className="@container w-full">{children}</div>
    </DiagramSurface>
  );
}

function DiagramNode({
  icon: Icon,
  label,
  accent = false,
}: {
  icon: LucideIcon;
  label: string;
  accent?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex items-center gap-3 border border-border bg-background px-4 py-4",
        accent && "border-brand/60 bg-brand/5"
      )}
    >
      <Icon className={cn("size-4 shrink-0 text-muted-foreground", accent && "text-brand")} />
      <span className="text-sm font-semibold text-foreground">{label}</span>
    </div>
  );
}

function S3ProtocolVisual() {
  return (
    <VisualFrame label="S3 API compatibility">
      <div className="grid min-h-64 items-center gap-4 @min-[30rem]:grid-cols-[1fr_auto_minmax(16rem,1.5fr)]">
        <div className="grid gap-3">
          <DataFlowPulse delay={0}>
            <DiagramNode icon={BracesIcon} label="AWS SDKs" />
          </DataFlowPulse>
          <DataFlowPulse delay={0.18}>
            <DiagramNode icon={CloudIcon} label="Cloud apps" />
          </DataFlowPulse>
          <DataFlowPulse delay={0.36}>
            <DiagramNode icon={SquareTerminalIcon} label="S3 tools" />
          </DataFlowPulse>
        </div>
        <div className="flex items-center justify-center gap-2 text-brand @min-[30rem]:flex-col">
          <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em]">S3 API</span>
          <DataFlowLine direction="vertical" className="@min-[30rem]:hidden" />
          <DataFlowLine direction="horizontal" className="hidden @min-[30rem]:block" />
        </div>
        <DataFlowPulse delay={0.9} accent>
          <div className="border border-brand/60 bg-brand/5 p-5">
            <DatabaseIcon className="size-5 text-brand" />
            <p className="mt-5 text-xl font-semibold text-foreground">RustFS object layer</p>
            <div className="mt-6 grid grid-cols-[repeat(auto-fit,minmax(4rem,1fr))] gap-2">
              {["Object", "Bucket", "Policy"].map((label) => (
                <span
                  key={label}
                  className="border border-border bg-background px-2 py-3 text-center font-mono text-[9px] font-semibold uppercase tracking-[0.12em] text-muted-foreground"
                >
                  {label}
                </span>
              ))}
            </div>
          </div>
        </DataFlowPulse>
      </div>
    </VisualFrame>
  );
}

function WebDavProtocolVisual() {
  const platforms = [
    { label: "Windows", Icon: WindowsIcon },
    { label: "macOS", Icon: AppleIcon },
    { label: "Linux", Icon: LinuxIcon },
  ];

  return (
    <VisualFrame label="WebDAV">
      <div className="flex min-h-64 flex-col justify-center">
        <div className="grid grid-cols-3 gap-1 @sm:gap-3">
          {platforms.map(({ label, Icon }, index) => (
            <DataFlowPulse key={label} delay={index * 0.18}>
              <div className="border border-border bg-background px-1 py-4 text-center @sm:px-4">
                <Icon className="mx-auto size-5 text-muted-foreground" />
                <p className="mt-3 text-xs font-semibold text-foreground">{label}</p>
              </div>
            </DataFlowPulse>
          ))}
        </div>
        <DataFlowLine direction="vertical" className="mx-auto" />
        <DataFlowPulse className="mx-auto w-full max-w-md" delay={0.9} accent>
          <div className="flex items-center gap-4 border border-brand/60 bg-brand/5 p-5">
            <FolderIcon className="size-8 text-brand" />
            <div>
              <p className="text-lg font-semibold text-foreground">Mounted RustFS storage</p>
              <p className="mt-1 text-xs text-muted-foreground">Native WebDAV access</p>
            </div>
          </div>
        </DataFlowPulse>
      </div>
    </VisualFrame>
  );
}

function SwiftProtocolVisual() {
  return (
    <VisualFrame label="Swift API">
      <div className="mx-auto grid min-h-64 w-full max-w-md content-center">
        <DataFlowPulse accent>
          <DiagramNode icon={CloudCogIcon} label="OpenStack" accent />
        </DataFlowPulse>
        <DataFlowLine direction="vertical" className="mx-auto h-7" />
        <div className="grid grid-cols-2 gap-3">
          <DataFlowPulse delay={0.45}>
            <DiagramNode icon={NetworkIcon} label="Private cloud" />
          </DataFlowPulse>
          <DataFlowPulse delay={0.63}>
            <DiagramNode icon={BracesIcon} label="Swift clients" />
          </DataFlowPulse>
        </div>
        <DataFlowLine direction="vertical" className="mx-auto h-7" delay={0.45} />
        <DataFlowPulse delay={1.08} accent>
          <DiagramNode icon={CloudCogIcon} label="RustFS Swift endpoint" accent />
        </DataFlowPulse>
      </div>
    </VisualFrame>
  );
}

function FtpProtocolVisual() {
  return (
    <VisualFrame label="FTP / FTPS">
      <div className="grid min-h-64 items-center gap-5 @md:grid-cols-[1fr_auto_1fr]">
        <div className="grid gap-3">
          <DataFlowPulse>
            <DiagramNode icon={MonitorCogIcon} label="Legacy apps" />
          </DataFlowPulse>
          <DataFlowPulse delay={0.18}>
            <DiagramNode icon={TimerResetIcon} label="Batch jobs" />
          </DataFlowPulse>
        </div>
        <div className="flex flex-col items-center gap-3 text-brand">
          <DataFlowLine direction="vertical" className="@md:hidden" />
          <DataFlowLine direction="horizontal" className="hidden @md:block" />
          <DataFlowPulse delay={0.58} accent>
            <span className="flex size-12 items-center justify-center border border-brand/60 bg-brand/5">
              <LockIcon className="size-5" />
            </span>
          </DataFlowPulse>
          <span className="font-mono text-[9px] font-semibold uppercase tracking-[0.16em]">FTPS / TLS</span>
          <DataFlowLine direction="vertical" className="@md:hidden" delay={0.45} />
          <DataFlowLine direction="horizontal" className="hidden @md:block" delay={0.45} />
        </div>
        <DataFlowPulse delay={1.08} accent>
          <div className="border border-brand/60 bg-brand/5 p-5">
            <ServerCogIcon className="size-5 text-brand" />
            <p className="mt-5 text-xl font-semibold text-foreground">RustFS transfer endpoint</p>
            <p className="mt-2 text-xs leading-5 text-muted-foreground">Encrypted file transfer to object storage</p>
          </div>
        </DataFlowPulse>
      </div>
    </VisualFrame>
  );
}

function McpProtocolVisual() {
  return (
    <VisualFrame label="MCP">
      <div className="mx-auto flex min-h-64 w-full max-w-lg flex-col justify-center">
        <div className="grid grid-cols-3 gap-1 @sm:gap-3">
          {[
            { label: "AI agent", Icon: BotIcon },
            { label: "Automation", Icon: WorkflowIcon },
            { label: "Tool client", Icon: WrenchIcon },
          ].map(({ label, Icon }, index) => (
            <DataFlowPulse key={label} delay={index * 0.18}>
              <div className="border border-border bg-background px-1 py-4 text-center @sm:px-4">
                <Icon className="mx-auto size-5 text-muted-foreground" />
                <p className="mt-3 text-xs font-semibold text-foreground">{label}</p>
              </div>
            </DataFlowPulse>
          ))}
        </div>
        <DataFlowLine direction="vertical" className="mx-auto h-6" />
        <DataFlowPulse delay={0.7} accent>
          <DiagramNode icon={WrenchIcon} label="Scoped MCP tools" accent />
        </DataFlowPulse>
        <DataFlowLine direction="vertical" className="mx-auto h-6" delay={0.45} />
        <DataFlowPulse delay={1.25} accent>
          <DiagramNode icon={DatabaseIcon} label="RustFS objects and operations" accent />
        </DataFlowPulse>
      </div>
    </VisualFrame>
  );
}

function ProtocolIllustration({ section }: { section: FeaturePageSection }) {
  const title = section.title.toLowerCase();

  if (title.includes("webdav")) return <WebDavProtocolVisual />;
  if (title.includes("swift")) return <SwiftProtocolVisual />;
  if (title.includes("ftp")) return <FtpProtocolVisual />;
  if (title.includes("mcp")) return <McpProtocolVisual />;
  return <S3ProtocolVisual />;
}

const securityIllustrationIndexes: Record<string, number> = {
  "identity-and-access-management": 0,
  "data-encryption": 1,
  "security-audit": 2,
  authentication: 3,
  mtls: 4,
};

function SectionIllustration({
  variant,
  sectionIndex,
  section,
}: {
  variant: FeaturePageVariant;
  sectionIndex: number;
  section: FeaturePageSection;
}) {
  if (variant === "protocol") {
    return <ProtocolIllustration section={section} />;
  }
  if (variant === "data") {
    if (section.id === "tiered-storage") {
      return (
        <VisualFrame label="Tiered storage">
          <div className="mx-auto w-full max-w-md py-2">
            <div className="border border-brand/40 bg-background p-4 shadow-sm">
              <div className="flex items-center gap-3">
                <span className="grid size-10 shrink-0 place-items-center border border-brand/30 bg-brand/5 text-brand">
                  <DatabaseIcon aria-hidden="true" className="size-5" />
                </span>
                <div className="min-w-0">
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-brand">01 / Source tier</p>
                  <p className="mt-1 text-sm font-semibold text-foreground">All data</p>
                </div>
              </div>
            </div>
            <DataFlowLine direction="vertical" className="mx-auto h-7" />
            <div className="border border-border bg-background p-4 shadow-sm">
              <div className="flex items-center gap-3">
                <span className="grid size-10 shrink-0 place-items-center border border-border bg-muted text-muted-foreground">
                  <Clock3Icon aria-hidden="true" className="size-5" />
                </span>
                <div className="min-w-0">
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">02 / Lifecycle rule</p>
                  <p className="mt-1 text-sm font-semibold text-foreground">Transition after configured age</p>
                </div>
              </div>
            </div>
            <DataFlowLine direction="vertical" className="mx-auto h-7" delay={0.3} />
            <div className="border border-brand/40 bg-brand/5 p-4 shadow-sm">
              <div className="flex items-center gap-3">
                <span className="grid size-10 shrink-0 place-items-center border border-brand/30 bg-background text-brand">
                  <CloudIcon aria-hidden="true" className="size-5" />
                </span>
                <div className="min-w-0">
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-brand">03 / Remote tier</p>
                  <p className="mt-1 text-sm font-semibold text-foreground">Cold data</p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <span className="inline-flex items-center gap-1.5 border border-border bg-background px-2 py-1 text-xs text-muted-foreground">
                  <HardDriveIcon aria-hidden="true" className="size-3.5" /> HDD-backed
                </span>
                <span className="inline-flex items-center gap-1.5 border border-border bg-background px-2 py-1 text-xs text-muted-foreground">
                  <CassetteTapeIcon aria-hidden="true" className="size-3.5" /> Tape-backed*
                </span>
              </div>
            </div>
            <p className="mt-2 text-[10px] leading-relaxed text-muted-foreground">* Tape backing depends on remote target support.</p>
          </div>
        </VisualFrame>
      );
    }
    return <ProductSectionIllustration variant="data" sectionIndex={section.id === "s3-tables" ? 2 : 1} />;
  }
  if (variant === "rdma" && section.id === "kv-bucket") {
    return <ProductSectionIllustration variant="data" sectionIndex={3} />;
  }
  if (variant === "resilience") {
    return <ProductSectionIllustration variant="scale" sectionIndex={section.id === "self-healing" ? 3 : 1} />;
  }
  if (variant === "migration") {
    if (sectionIndex === 0) return <ProductSectionIllustration variant="data" sectionIndex={0} />;
    return <DropInReplacement />;
  }
  if (variant === "cluster-operations" || variant === "cluster-observability") {
    const indexes = variant === "cluster-operations" ? [1, 4, 0] : [2, 3];
    return <ProductSectionIllustration variant="ops" sectionIndex={indexes[sectionIndex] ?? 0} />;
  }
  if (variant === "security" && section.id === "worm-object-protection") {
    return (
      <VisualFrame label={section.title}>
        <div className="mx-auto grid min-h-64 w-full max-w-md content-center gap-3">
          <DiagramNode icon={DatabaseIcon} label="Versioned object" />
          <DataFlowLine direction="vertical" className="mx-auto h-7" />
          <DiagramNode icon={LockIcon} label={section.title} accent />
          <DataFlowLine direction="vertical" className="mx-auto h-7" />
          <DiagramNode icon={ShieldCheckIcon} label="Protected object version" />
        </div>
      </VisualFrame>
    );
  }

  const illustrationIndex = variant === "security"
    ? securityIllustrationIndexes[sectionId(section.title, section.id)] ?? sectionIndex
    : sectionIndex;
  return <ProductSectionIllustration variant={variant} sectionIndex={illustrationIndex} />;
}

function FeatureSection({
  section,
  sectionIndex,
  variant,
}: {
  section: FeaturePageSection;
  sectionIndex: number;
  variant: FeaturePageVariant;
}) {
  const standalone = !stories[variant].guide;
  const Heading = standalone ? "h2" : "h3";
  const ItemHeading = standalone ? "h3" : "h4";

  return (
    <section id={sectionId(section.title, section.id)} className={style.chapter}>
      <header>
        <Heading className={standalone ? "type-headline-md" : "type-headline-sm"}>
          {section.title}
          {section.beta && <sup className="ml-1.5 text-xs font-semibold text-(--link)">Beta</sup>}
        </Heading>
        {section.description && <p>{section.description}</p>}
        {section.action ? <div className="mt-4">{section.action}</div> : null}
      </header>
      <div className={style.chapterBody}>
        <div className={style.art}>
          <SectionIllustration variant={variant} sectionIndex={sectionIndex} section={section} />
        </div>
        <div className={style.facts}>
          {section.items?.map(item => {
            const Icon = item.icon;
            return (
              <article key={item.title}>
                <span className={style.factIcon} aria-hidden="true"><Icon /></span>
                <div className={style.factContent}>
                  <ItemHeading>{item.href ? <Link href={item.href}>{item.title}</Link> : item.title}</ItemHeading>
                  <p>{item.description}</p>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export default function FeaturePage({
  title, sections, links, variant, demo, benefits, overview, resources, faqsTitle, faqs, children,
}: FeaturePageProps) {
  const story = stories[variant];
  const anchors = sections.map(section => ({ title: section.title, id: sectionId(section.title, section.id) }));

  return (
    <main className={cn(style.page, "relative z-10 flex-1")} data-kind={variant}>
      <div className={style.frame}>
        <section className={style.hero}>
          <div className={style.lead}>
            <div className={style.crumb}>{variant === "replication" ? labels.product : <Link href="/product/" className="hover:text-(--link) hover:underline">{labels.product}</Link>}<span aria-hidden="true" />{title}</div>
            <h1 className="type-headline-lg">{story.headline.map(part => <span key={part}>{part}</span>)}</h1>
            <div>
              <p>{story.summary}</p>
              <ProductLinks links={links} />
            </div>
          </div>
          <div className={style.scene}>{demo}</div>
        </section>

        {benefits}
        {overview}
        <div className={style.guide}>
          {story.guide && (
            <header className={style.guideHead}>
              <h2 className="type-headline-md">{story.guide}</h2>
              <nav aria-label={labels.index} className={style.sectionIndex}>
                {anchors.map(link => <a key={link.id} href={`#${link.id}`}>{link.title}</a>)}
              </nav>
            </header>
          )}
          <div className={style.guideContent}>
            <div className={style.chapters}>
              {sections.map((section, index) => (
                <FeatureSection key={section.id ?? section.title} variant={variant} section={section} sectionIndex={index} />
              ))}
            </div>
            {children && <div className={style.referenceTable}>{children}</div>}
          </div>
        </div>
        {faqs && faqs.length > 0 && (
          <section id="faq" className="border-t border-border py-10 lg:py-14">
            <h2 className="type-headline-sm sm:type-headline-md">{faqsTitle ?? labels.faq}</h2>
            <div className="mt-6 border-t border-border">
              {faqs.map(item => (
                <details key={item.question} className="group border-b border-border">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-left [&::-webkit-details-marker]:hidden">
                    <span className="type-title text-foreground">{item.question}</span>
                    <span
                      aria-hidden="true"
                      className="flex size-8 shrink-0 items-center justify-center border border-border bg-muted text-foreground motion-safe:transition-colors group-hover:border-brand group-hover:text-brand"
                    >
                      <PlusIcon className="size-4 motion-safe:transition-transform duration-200 group-open:rotate-45" />
                    </span>
                  </summary>
                  <div className="pb-5 pr-12">
                    <p className="type-body-lg text-foreground">{item.answer}</p>
                  </div>
                </details>
              ))}
            </div>
          </section>
        )}
        {resources && resources.length > 0 && (
          <section className="border-t border-border py-10 lg:py-14">
            <h2 className="type-headline-sm sm:type-headline-md">Related resources</h2>
            <div className="mt-6 grid gap-px border border-border bg-border md:grid-cols-3">
              {resources.map(resource => (
                <Link key={resource.href} href={resource.href} className="group bg-background p-6 hover:bg-muted motion-safe:transition-colors">
                  <span className="flex items-center justify-between gap-3 font-semibold group-hover:text-(--link)">
                    {resource.title}<ArrowRightIcon aria-hidden="true" className="size-4 shrink-0" />
                  </span>
                  <span className="type-body-md mt-2 block text-foreground">{resource.description}</span>
                </Link>
              ))}
            </div>
          </section>
        )}
        <footer className={style.nextStep}>
          <Link href={labels.contactHref}>{labels.contact}</Link>
        </footer>
      </div>
    </main>
  );
}
