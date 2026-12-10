'use client'

import { CheckIcon, XIcon } from "lucide-react";
import HomeSectionHeader from "./home-section-header";

const comparisonRows = [
  {
    other: "Memory safety depends on runtime and implementation discipline",
    rustfs: "Memory-safe implementation in Rust",
  },
  {
    other: "Telemetry and logging may leave local control boundaries",
    rustfs: "Self-hosted control plane that never phones home",
  },
  {
    other: "License terms can restrict commercial redistribution",
    rustfs: "Permissive Apache 2.0 license",
  },
  {
    other: "S3 behavior can differ across products and gateways",
    rustfs: "S3 API compatibility for common object-storage workflows",
  },
  {
    other: "Platform coverage often depends on separate editions",
    rustfs: "Broad multi-architecture support",
  },
  {
    other: "Pricing and support costs can escalate as storage grows",
    rustfs: "Predictable open-source foundation and support path",
  },
];

export default function HomeDifferents() {
  return (
    <section className="relative border-t border-border bg-background py-20 sm:py-24 lg:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <HomeSectionHeader
          eyebrow="How we compare"
          title="RustFS vs. legacy object storage"
          description="Choose RustFS when memory safety, S3 compatibility, open licensing, and predictable operations matter more than vendor lock-in."
        />

        <div className="border border-border bg-card/40">
          <div className="grid border-b border-border text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground lg:grid-cols-2">
            <div className="border-b border-border px-5 py-3 lg:border-b-0 lg:border-r">
              Other object storage
            </div>
            <div className="px-5 py-3 text-brand">
              RustFS
            </div>
          </div>

          <div className="divide-y divide-border">
            {comparisonRows.map((row) => (
              <div key={row.rustfs} className="grid lg:grid-cols-2">
                <div className="grid grid-cols-[3rem_1fr] border-b border-border text-muted-foreground lg:border-b-0 lg:border-r">
                  <span className="flex items-center justify-center border-r border-border">
                    <XIcon className="size-4" aria-hidden="true" />
                  </span>
                  <span className="px-5 py-4 text-base leading-7">{row.other}</span>
                </div>
                <div className="grid grid-cols-[3rem_1fr] text-foreground">
                  <span className="flex items-center justify-center border-r border-border text-brand">
                    <CheckIcon className="size-4" aria-hidden="true" />
                  </span>
                  <span className="px-5 py-4 text-base font-medium leading-7">
                    {row.rustfs}
                  </span>
                </div>
              </div>
            ))}
          </div>

        </div>
      </div>
    </section>
  )
}
