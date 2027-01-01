'use client'

import type { GitHubMetrics } from "@/lib/github"
import ContactUsButton from "./buttons/contact-us"
import DownloadLink from "./buttons/download-link"
import ShardSculpture from "./shard-sculpture"
import StatsStrip from "./stats-strip"

interface HomeHeroProps {
  dockerPulls: number;
  metrics: GitHubMetrics;
}

const stackItems = [
  { label: "Apache 2.0", value: "open source" },
  { label: "S3 API", value: "compatible" },
  { label: "Rust core", value: "memory-safe" },
  { label: "AI workloads", value: "petabyte-ready" },
];

const heroButtonClassName = "!h-14 !min-h-14 w-full !px-0 !py-0 leading-none sm:!w-48";

export default function HomeHero({ dockerPulls, metrics }: HomeHeroProps) {
  return (
    <section className="relative isolate overflow-hidden pt-8 pb-16 sm:pt-12 lg:pb-20">
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[78%] bg-[linear-gradient(115deg,transparent_36%,color-mix(in_srgb,var(--brand)_5%,transparent))] [mask-image:linear-gradient(to_bottom,black_72%,transparent)]" />
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <ShardSculpture>
          <div className="contents lg:relative lg:z-10 lg:block">
            <div className="order-1">
              <p className="type-label-md mb-5 text-brand">
                Rust-native object storage
              </p>
              <h1 className="type-headline-lg w-full text-primary sm:type-display-md xl:type-display-lg">
                Storage Built for the AI Era
              </h1>
            </div>
            <p className="type-body-md order-5 w-full text-muted-foreground md:type-body-lg lg:mt-6">
              RustFS is open-source, <a href="https://docs.rustfs.com/en/reference/s3-compatibility" className="underline underline-offset-4">S3-compatible</a> object storage built in Rust and licensed under Apache 2.0. Self-host your training data, model weights, and backups.
            </p>

            <dl className="order-6 grid grid-cols-2 gap-x-6 gap-y-5 text-sm lg:mt-8 xl:grid-cols-4">
              {stackItems.map((item) => (
                <div key={item.label} className="relative pl-4">
                  <span className="absolute left-0 top-1 h-8 w-px bg-border" />
                  <dt className="font-semibold text-foreground">{item.label}</dt>
                  <dd className="mt-1 text-xs text-muted-foreground">{item.value}</dd>
                </div>
              ))}
            </dl>

            <div className="order-2 grid grid-cols-2 gap-3 sm:flex sm:gap-4 lg:mt-9">
              <DownloadLink className={`${heroButtonClassName} shadow-none focus-visible:outline-[#0062FF]`} />
              <ContactUsButton className={`${heroButtonClassName} bg-muted text-foreground shadow-none hover:bg-foreground hover:text-background active:bg-foreground active:text-background focus-visible:outline-border`} />
            </div>
          </div>
        </ShardSculpture>

        <StatsStrip className="mt-10" dockerPulls={dockerPulls} metrics={metrics} />
      </div>
    </section>
  )
}
