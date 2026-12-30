import { ArrowDownIcon, ArrowRightIcon, DatabaseIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { SITE_CONFIG } from "@/app.config";
import { productNavigation } from "@/data/navigation";

const title = "RustFS Product Overview | S3-Compatible Object Storage";
const description = "Explore RustFS object storage capabilities for access, data protection, scale, security, and operations.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/product/" },
  openGraph: { title, description, url: "/product/", type: "website", images: [SITE_CONFIG.ogImagePath] },
  twitter: { card: "summary_large_image", title, description },
};

function categoryId(title: string) {
  return title.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

export default function ProductOverviewPage() {
  return (
    <main className="relative z-10 flex-1 bg-background text-foreground">
      <section className="overflow-hidden border-b border-border">
        <div className="mx-auto grid max-w-7xl gap-12 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:items-center lg:gap-16 lg:px-8 lg:py-24">
          <div>
            <p className="type-label-md text-brand">RustFS product overview</p>
            <h1 className="type-headline-lg mt-5 sm:type-display-md">One object storage foundation. Built for your workloads.</h1>
            <p className="mt-6 max-w-2xl text-xl leading-[1.64] text-foreground">
              RustFS is open-source, S3-compatible object storage built in Rust. Connect your applications, protect data, and operate distributed storage on your infrastructure.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/download/" data-block-hover="cta" className="inline-flex min-h-11 items-center gap-2 bg-brand px-5 py-3 text-sm font-semibold text-white hover:bg-[#014FDD]">
                Download RustFS <ArrowRightIcon aria-hidden="true" className="size-4" />
              </Link>
              <a href="#capabilities" className="inline-flex min-h-11 items-center gap-2 border border-border px-5 py-3 text-sm font-semibold hover:bg-muted">
                Explore capabilities <ArrowDownIcon aria-hidden="true" className="size-4" />
              </a>
            </div>
            <p className="mt-6 text-sm text-muted-foreground">Apache 2.0 &nbsp; / &nbsp; S3 API &nbsp; / &nbsp; Rust core</p>
          </div>

          <div className="relative overflow-hidden border border-border bg-muted/40 p-5 sm:p-8">
            <div aria-hidden="true" className="absolute inset-0 opacity-40 [background-image:linear-gradient(90deg,var(--border)_1px,transparent_1px),linear-gradient(0deg,var(--border)_1px,transparent_1px)] [background-size:32px_32px]" />
            <div className="relative border border-border bg-background p-5 sm:p-7">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">One storage layer</p>
              <div className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {["AI / ML", "Analytics", "Backup", "Cloud-native"].map(item => (
                  <span key={item} className="border border-border bg-muted px-2 py-3 text-center text-xs font-semibold">{item}</span>
                ))}
              </div>
              <div className="mx-auto h-6 w-px bg-brand" aria-hidden="true" />
              <p className="border border-border bg-background px-4 py-3 text-center text-sm font-medium">S3 API &amp; supported protocols</p>
              <div className="mx-auto h-6 w-px bg-brand" aria-hidden="true" />
              <div className="border border-brand/60 bg-brand/5 px-5 py-5">
                <div className="flex items-center gap-3 text-brand">
                  <DatabaseIcon aria-hidden="true" className="size-5" />
                  <span className="font-semibold">RustFS object storage</span>
                </div>
                <p className="mt-2 text-sm text-muted-foreground">Distributed storage for your infrastructure</p>
              </div>
              <div className="mt-5 grid grid-cols-2 gap-2 text-xs text-muted-foreground sm:grid-cols-4">
                {["Data protection", "Security", "Scale", "Operations"].map(item => (
                  <span key={item} className="border-t border-border pt-3">{item}</span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="capabilities" className="scroll-mt-24 py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <p className="type-label-md text-brand">Explore the platform</p>
          <h2 className="type-headline-md mt-4 sm:type-headline-lg">Find the capabilities you need.</h2>
          <p className="type-body-lg mt-4 max-w-3xl text-foreground">
            Start with a task, then explore the product pages and documentation for configuration details and requirements.
          </p>
          <div className="mt-10 grid gap-px border border-border bg-border md:grid-cols-2 lg:grid-cols-3">
            {productNavigation.map(({ title: groupTitle, description: groupDescription, icon: Icon, links }) => (
              <article id={categoryId(groupTitle)} key={groupTitle} className="flex scroll-mt-24 flex-col bg-background p-6 sm:p-8">
                <Icon aria-hidden="true" className="size-6 text-brand" strokeWidth={1.75} />
                <h3 className="type-title mt-5">{groupTitle}</h3>
                <p className="type-body-md mt-3 text-foreground">{groupDescription}</p>
                <ul className="mt-6 border-t border-border">
                  {links.map(link => (
                    <li key={link.href} className="border-b border-border">
                      <Link href={link.href} className="group flex min-h-11 items-center justify-between gap-3 py-2 text-sm font-medium hover:text-brand">
                        {link.title}<ArrowRightIcon aria-hidden="true" className="size-4 shrink-0 text-brand motion-safe:transition-transform group-hover:translate-x-1" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </article>
            ))}
            <div className="flex flex-col justify-between bg-muted p-6 sm:p-8">
              <div>
                <p className="type-label-md text-brand">Start building</p>
                <h3 className="type-title mt-5">From evaluation to deployment.</h3>
                <p className="type-body-md mt-3 text-foreground">Try RustFS locally or talk to the team about production requirements.</p>
              </div>
              <div className="mt-6 flex flex-wrap gap-x-6 gap-y-3 text-sm font-semibold">
                <Link href="/download/" className="text-(--link) hover:underline">Download <span aria-hidden="true">→</span></Link>
                <Link href="/contact-us/" className="text-(--link) hover:underline">Contact RustFS <span aria-hidden="true">→</span></Link>
              </div>
            </div>
          </div>
          <p className="mt-6 max-w-4xl text-sm leading-6 text-muted-foreground">
            S3 Tables is Preview, KV Cache Buckets is Alpha, and hot pool expansion is Beta. Protocols, RDMA, security controls, and other features may require specific builds, hardware, or configuration; review each feature page before deployment.
          </p>
        </div>
      </section>
    </main>
  );
}
