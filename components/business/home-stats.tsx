'use client'

import { ActivityIcon, Code2Icon, GaugeIcon, HardDriveIcon, NetworkIcon, ShieldCheckIcon } from "lucide-react";
import { DataFlowLine, DataFlowPulse, DiagramSurface, flowDelay } from "./data-flow-motion";
import styles from "./data-flow.module.css";
import { cn } from "@/lib/utils";
import HomeSectionHeader from "./home-section-header";

const reasons = [
  {
    title: "High Performance",
    token: "perf",
    description: "Built in Rust for low overhead on the data path.",
  },
  {
    title: "Security & Compliance",
    token: "trust",
    description: "Self-hosted IAM, encryption, and audit logging that you configure and control. Not a compliance certification.",
  },
  {
    title: "Availability & Scale",
    token: "scale",
    description: "Distributed architecture with horizontal and vertical scaling, built to avoid single points of failure.",
  },
  {
    title: "Developer-First Experience",
    token: "dx",
    description: "Cross-platform support, flexible installation options, and streamlined deployment.",
  },
  {
    title: "Open Source",
    token: "oss",
    description: "Licensed under Apache 2.0 — permissive, commercial-friendly, and free of vendor lock-in.",
  },
  {
    title: "S3-Compatible",
    token: "s3",
    description: "S3 API compatibility for existing tools, clients, and SDKs.",
  },
];

const compatibilityRows = [
  {
    title: "AWS SDKs",
    detail: "Use familiar SDKs, configure the RustFS endpoint, and validate the operations you depend on.",
    meta: "S3 API",
  },
  {
    title: "S3 clients",
    detail: "Reuse familiar mc and CLI workflows for migrations and administration.",
    meta: "MC / CLI",
  },
  {
    title: "Cloud apps",
    detail: "Connect S3-aware analytics, backup, and AI pipelines.",
    meta: "S3",
  },
];

const reasonIcons = [ShieldCheckIcon, NetworkIcon, Code2Icon, GaugeIcon];

export default function HomeStats() {
  return (
    <section
      className="relative overflow-hidden border-t border-border bg-background py-20 text-foreground sm:py-24"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <HomeSectionHeader
          eyebrow="Production foundation"
          title="Why RustFS"
          description="Purpose-built object storage engineered for demanding AI, cloud-native, and enterprise workloads."
        />
        <div className="grid gap-4 lg:grid-cols-12">
          <article className="motion-card overflow-hidden border border-border bg-card lg:col-span-5">
            <DiagramSurface id="parallel-io" label="Parallel I/O path" className="flex h-52 scroll-mt-24 flex-col border-b border-border px-3 pt-4 sm:px-5">
              <div className="flex items-center justify-between">
                <span className={styles.caption}>Parallel I/O path</span>
                <span className="font-mono text-[9px] font-semibold uppercase tracking-wider text-brand">Rust core</span>
              </div>
              <div className="grid flex-1 items-center">
                <div className={styles.ioGrid}>
                  <div className={styles.ioNode}><ActivityIcon /><span>S3 requests</span></div>
                  <DataFlowLine direction="horizontal" className="w-full" />
                  <DataFlowPulse delay={0.7} accent>
                    <div className={cn(styles.ioNode, styles.scheduler)}>
                      <GaugeIcon />
                      <span>RustFS I/O<small>scheduler</small></span>
                    </div>
                  </DataFlowPulse>
                  <DataFlowLine direction="horizontal" className="w-full" delay={0.72} bus />
                  <div className={styles.disks}>
                    <DataFlowLine direction="vertical" className={styles.riser} delay={1.44} reverse bus />
                    <DataFlowLine direction="vertical" className={styles.riser} delay={1.44} bus />
                    {["Disk 01", "Disk 02", "Disk 03"].map((disk, index) => {
                      const dispatch = index === 1 ? 1.44 : 2.16;
                      return (
                        <div key={disk} className={styles.output}>
                          <DataFlowLine direction="horizontal" className="w-full" delay={dispatch} />
                          <div className={styles.disk}>
                            <HardDriveIcon />
                            <span>{disk}</span>
                            <span aria-hidden="true" className={styles.diskLight} style={flowDelay(dispatch + 0.7)} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </DiagramSurface>

            <div className="p-6 sm:p-8">
              <h3 className="type-headline-sm text-foreground">
                {reasons[0].title}
              </h3>
              <p className="type-body-md mt-4 text-muted-foreground">
                {reasons[0].description}
              </p>
              <div className="mt-8 border border-border bg-background p-4">
                <pre className="type-code overflow-x-auto text-muted-foreground">
                  <code>{`[rustfs]
runtime = "memory-safe"
io = "low-overhead"
mode = "distributed"`}</code>
                </pre>
              </div>
            </div>
          </article>

          <div className="flex overflow-hidden border border-border bg-card lg:col-span-7">
            <div className="grid min-h-full w-full grid-rows-4 divide-y divide-border">
              {reasons.slice(1, 5).map((item, index) => {
                const Icon = reasonIcons[index];

                return (
                  <article
                    key={item.title}
                    className="grid min-h-0 gap-4 px-5 py-5 sm:grid-cols-[3rem_1fr_auto] sm:items-center"
                  >
                    <span className="flex size-11 items-center justify-center bg-background text-brand">
                      <Icon className="size-4" />
                    </span>
                    <div>
                      <h3 className="text-base font-semibold text-foreground">{item.title}</h3>
                      <p className="mt-2 text-base leading-7 text-muted-foreground">{item.description}</p>
                    </div>
                    <code className="w-fit text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                      {item.token}
                    </code>
                  </article>
                );
              })}
            </div>
          </div>

          <article className="grid overflow-hidden border border-border bg-card lg:col-span-12 lg:grid-cols-4">
            <div className="border-b border-border p-6 lg:border-b-0 lg:border-r">
              <code className="text-[10px] uppercase tracking-[0.14em] text-brand">{reasons[5].token}</code>
              <h3 className="mt-3 text-xl font-semibold text-foreground">{reasons[5].title}</h3>
              <p className="mt-2 max-w-md text-base leading-7 text-muted-foreground">{reasons[5].description}</p>
            </div>
            {compatibilityRows.map((item) => (
              <div key={item.title} className="border-b border-border p-6 last:border-b-0 lg:border-b-0 lg:border-r lg:last:border-r-0">
                <code className="text-[10px] font-semibold uppercase tracking-[0.14em] text-brand">{item.meta}</code>
                <h4 className="mt-3 text-base font-semibold text-foreground">{item.title}</h4>
                <p className="mt-2 text-base leading-7 text-muted-foreground">{item.detail}</p>
              </div>
            ))}
          </article>
        </div>
      </div>
    </section>
  )
}
