import { labels, stories } from "./product/copy";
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
  CloudCogIcon,
  CloudIcon,
  DatabaseIcon,
  FolderIcon,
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
  items?: {
    title: string;
    description: ReactNode;
    href?: string;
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

export type FeaturePageVariant = "protocol" | "data" | "scale" | "ops" | "security" | "replication" | "expansion" | "rdma";

interface FeaturePageProps {
  title: string;
  description?: ReactNode;
  sections: FeaturePageSection[];
  links?: FeaturePageLink[];
  variant: FeaturePageVariant;
  demo: ReactNode;
  benefits?: ReactNode;
  highlightsTitle?: string;
  highlights?: {
    title: string;
    description: string;
  }[];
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
      <h2 className="type-headline-sm sm:type-headline-md">{title}</h2>
      <div className="mt-6 grid gap-px border border-border bg-border md:grid-cols-3">
        {items.map(item => (
          <article key={item.title} className="bg-muted p-6">
            <h3 className="type-title">{item.title}</h3>
            <p className="type-body-md mt-2 text-muted-foreground">{item.description}</p>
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
      </header>
      <div className={style.chapterBody}>
        <div className={style.art}>
          <SectionIllustration variant={variant} sectionIndex={sectionIndex} section={section} />
        </div>
        <div className={style.facts}>
          {section.items?.map(item => (
            <article key={item.title}>
              <ItemHeading>{item.href ? <Link href={item.href}>{item.title}</Link> : item.title}</ItemHeading>
              <p>{item.description}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

export default function FeaturePage({
  title, description, sections, links, variant, demo, benefits, highlightsTitle, highlights, faqsTitle, faqs, children,
}: FeaturePageProps) {
  const story = stories[variant];
  const anchors = sections.map(section => ({ title: section.title, id: sectionId(section.title, section.id) }));

  return (
    <main className={cn(style.page, "relative z-10 flex-1")} data-kind={variant}>
      <div className={style.frame}>
        <section className={style.hero}>
          <div className={style.lead}>
            <div className={style.crumb}>{labels.product}<span aria-hidden="true" />{title}</div>
            <h1 className="type-headline-lg">{story.headline.map(part => <span key={part}>{part}</span>)}</h1>
            <div>
              <p>{story.summary}</p>
              <ProductLinks links={links} />
            </div>
          </div>
          <div className={style.scene}>{demo}</div>
        </section>

        {benefits}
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
        {(description || highlights?.length) && (
          <details className={style.notes}>
            <summary>{highlightsTitle ?? labels.reference}</summary>
            {description && <p>{description}</p>}
            {highlights && <dl>{highlights.map(item => (
              <div key={item.title}><dt>{item.title}</dt><dd>{item.description}</dd></div>
            ))}</dl>}
          </details>
        )}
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
                    <p className="type-body-md text-muted-foreground">{item.answer}</p>
                  </div>
                </details>
              ))}
            </div>
          </section>
        )}
        <footer className={style.nextStep}>
          <Link href={story.href} data-block-hover="cta">{story.next}<ArrowRightIcon aria-hidden="true" /></Link>
          {story.href !== labels.contactHref && <Link href={labels.contactHref}>{labels.contact}</Link>}
        </footer>
      </div>
    </main>
  );
}
