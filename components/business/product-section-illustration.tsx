"use client";

import { DataFlowLine, DataFlowPulse, DiagramSurface, ShardCell, flowDelay } from "./data-flow-motion";
import styles from "./data-flow.module.css";
import { cn } from "@/lib/utils";
import AppleIcon from "@/public/svgs/brands/apple.svg";
import DockerIcon from "@/public/svgs/brands/docker.svg";
import KubernetesIcon from "@/public/svgs/brands/kubernetes.svg";
import LinuxIcon from "@/public/svgs/brands/linux.svg";
import WindowsIcon from "@/public/svgs/brands/windows.svg";
import GrafanaMark from "@/public/svgs/softwares/grafana-mark.svg";
import KafkaLogo from "@/public/svgs/softwares/kafka.svg";
import PrometheusMark from "@/public/svgs/softwares/prometheus-mark.svg";
import {
  ActivityIcon,
  BlocksIcon,
  BoxIcon,
  CheckIcon,
  CircleGaugeIcon,
  DatabaseIcon,
  FileKeyIcon,
  FileTextIcon,
  FingerprintIcon,
  FolderKeyIcon,
  GitBranchIcon,
  HardDriveIcon,
  KeyRoundIcon,
  Link2Icon,
  LockKeyholeIcon,
  PlusIcon,
  RadioTowerIcon,
  RefreshCwIcon,
  ServerIcon,
  ShieldCheckIcon,
  SquareTerminalIcon,
  TablePropertiesIcon,
  UserRoundCheckIcon,
  UsersIcon,
  type LucideIcon,
} from "lucide-react";
import { MotionConfig, motion } from "motion/react";
import Image from "next/image";
import type { ReactNode } from "react";

type ProductIllustrationVariant = "data" | "scale" | "ops" | "security" | "replication" | "expansion" | "rdma";

interface ProductSectionIllustrationProps {
  variant: ProductIllustrationVariant;
  sectionIndex: number;
}

function IllustrationFrame({ label, children }: { label: string; children: ReactNode }) {
  return (
    <DiagramSurface label={label} className="h-full min-h-80 overflow-hidden border border-border p-4 sm:p-7">
      <div className="flex h-full min-h-64 flex-col">
        <span className={styles.caption}>{label}</span>
        <div className="flex flex-1 items-center justify-center py-5">{children}</div>
      </div>
    </DiagramSurface>
  );
}

function Tile({
  icon: Icon,
  label,
  detail,
  accent = false,
  className,
}: {
  icon: LucideIcon;
  label: string;
  detail?: string;
  accent?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "border border-border bg-background/95 p-3",
        accent && "border-brand/60 bg-brand/5",
        className
      )}
    >
      <Icon className={cn("size-4 text-muted-foreground", accent && "text-brand")} />
      <p className="mt-3 text-xs font-semibold text-foreground">{label}</p>
      {detail ? (
        <p className="mt-1 font-mono text-[9px] uppercase tracking-[0.14em] text-muted-foreground">
          {detail}
        </p>
      ) : null}
    </div>
  );
}

function Reveal({ children, delay = 0, className }: { children: ReactNode; delay?: number; className?: string }) {
  return (
    <motion.div
      className={className}
      whileHover={{ y: -2 }}
      transition={{ duration: 0.2, delay: delay * 0.08, ease: "easeOut" }}
    >
      {children}
    </motion.div>
  );
}

function S3ManagementVisual() {
  return (
    <IllustrationFrame label="Object lifecycle">
      <div className="grid w-full max-w-lg grid-cols-[minmax(0,0.8fr)_auto_minmax(0,1.2fr)] items-center gap-3">
        <div className="grid gap-2">
          <Tile icon={BoxIcon} label="Multipart object" detail="uploading" />
          <Tile icon={FileTextIcon} label="Object metadata" detail="versioned" />
        </div>
        <DataFlowLine direction="horizontal" className="w-8 sm:w-12" />
        <div className="border border-brand/60 bg-brand/5 p-4">
          <div className="flex items-center gap-3">
            <DatabaseIcon className="size-5 text-brand" />
            <div>
              <p className="text-sm font-semibold text-foreground">S3 bucket</p>
              <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted-foreground">policy active</p>
            </div>
          </div>
          <div className="mt-5 grid grid-cols-3 gap-2">
            {["Hot", "Warm", "Archive"].map((tier, index) => (
              <Reveal key={tier} delay={index * 0.12}>
                <div className="border border-border bg-background px-2 py-3 text-center">
                  <span className="font-mono text-[9px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                    {tier}
                  </span>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </div>
    </IllustrationFrame>
  );
}

function S3TablesVisual() {
  return (
    <IllustrationFrame label="S3 Tables">
      <div className="w-full max-w-lg">
        <div className="grid grid-cols-4 gap-2">
          {["01", "02", "03", "04"].map((file, index) => (
            <Reveal key={file} delay={index * 0.08}>
              <div className="border border-border bg-background p-3 text-center">
                <FileTextIcon className="mx-auto size-4 text-muted-foreground" />
                <span className="mt-2 block font-mono text-[9px] text-muted-foreground">PARQUET {file}</span>
              </div>
            </Reveal>
          ))}
        </div>
        <DataFlowLine direction="vertical" className="mx-auto h-7" />
        <div className="border border-brand/60 bg-brand/5 p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <TablePropertiesIcon className="size-5 text-brand" />
              <p className="text-sm font-semibold text-foreground">Managed table</p>
            </div>
            <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-brand">Iceberg</span>
          </div>
          <div className="mt-4 space-y-2">
            {[78, 58, 88].map((width) => (
              <span
                key={width}
                className="block h-1.5 bg-brand/35"
                style={{ width: `${width}%` }}
              />
            ))}
          </div>
        </div>
      </div>
    </IllustrationFrame>
  );
}

function OnDemandMigrationVisual() {
  const runtime = [
    { label: "Source-hit ratio", value: "—" },
    { label: "Migrated data", value: "31.7 MiB" },
    { label: "Migrated objects", value: "1,000" },
    { label: "In-flight pulls", value: "0" },
    { label: "Queue depth", value: "0" },
    { label: "Circuit breaker", value: "Closed" },
  ];
  const backfill = [
    { label: "Listed", value: "1,000" },
    { label: "Pulled", value: "1,000" },
    { label: "Skipped", value: "0" },
    { label: "Failed objects", value: "0" },
    { label: "Data", value: "31.7 MiB" },
    { label: "Updated", value: "2026-11-17" },
  ];

  return (
    <IllustrationFrame label="Migration status (sample)">
      <div className="grid w-full max-w-lg gap-3">
        <div className="border border-border bg-background p-3">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs font-semibold text-foreground">Runtime status</p>
            <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted-foreground">
              live counters
            </span>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {runtime.map((item, index) => (
              <Reveal key={item.label} delay={index * 0.05}>
                <div className="border border-border bg-card px-2 py-2">
                  <p className="font-mono text-[9px] font-semibold uppercase leading-tight tracking-[0.1em] text-muted-foreground">
                    {item.label}
                  </p>
                  <p className="mt-1 text-sm font-semibold tabular-nums text-foreground">{item.value}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
        <span aria-hidden="true" className="mx-auto block h-px w-10 bg-border" />
        <div className="border border-brand/60 bg-brand/5 p-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-foreground">Background backfill</p>
              <p className="mt-1 font-mono text-[9px] uppercase tracking-[0.14em] text-muted-foreground">
                latest job
              </p>
            </div>
            <span className="border border-brand/60 bg-background px-2 py-1 font-mono text-[9px] font-semibold uppercase tracking-[0.12em] text-brand">
              completed
            </span>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {backfill.map((item, index) => (
              <Reveal key={item.label} delay={0.2 + index * 0.05}>
                <div className="border border-border bg-background px-2 py-2">
                  <p className="font-mono text-[9px] font-semibold uppercase leading-tight tracking-[0.1em] text-muted-foreground">
                    {item.label}
                  </p>
                  <p className="mt-1 text-sm font-semibold tabular-nums text-foreground">{item.value}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </div>
    </IllustrationFrame>
  );
}

function DistributedVisual({
  entityLabel = "Node",
}: {
  entityLabel?: "Node" | "Site";
}) {
  return (
    <IllustrationFrame label="Distributed cluster">
      <div className="relative w-full max-w-md p-3">
        <div className="absolute left-1/2 top-1/2 h-px w-2/3 -translate-x-1/2 bg-border" />
        <div className="absolute left-1/2 top-1/2 h-2/3 w-px -translate-y-1/2 bg-border" />
        <div className="relative grid grid-cols-2 gap-8">
          {["A", "B", "C", "D"].map((suffix, index) => (
            <Reveal key={suffix} delay={index * 0.1}>
              <Tile
                icon={ServerIcon}
                label={`${entityLabel} ${suffix}`}
                detail={index === 3 ? "recovering" : "available"}
                accent={index === 3}
              />
            </Reveal>
          ))}
        </div>
        <span aria-hidden="true" data-flow-motion="" className={cn(styles.signal, "absolute left-1/2 top-1/2 size-2 -translate-1/2 bg-brand")} />
      </div>
    </IllustrationFrame>
  );
}

function ErasureCodingVisual() {
  const blocks = ["D1", "D2", "D3", "P1", "P2"];

  return (
    <IllustrationFrame label="Erasure set">
      <div className="w-full max-w-lg">
        <div className="mx-auto flex max-w-xs items-center justify-center gap-3 border border-border bg-background p-4">
          <BlocksIcon className="size-5 text-brand" />
          <span className="text-sm font-semibold text-foreground">Object data</span>
        </div>
        <DataFlowLine direction="vertical" className="mx-auto h-8" />
        <div className="grid grid-cols-5 gap-2">
          {blocks.map((block, index) => (
            <ShardCell key={block} label={block} index={index} className="aspect-square" />
          ))}
        </div>
        <div className="mt-3 flex justify-between font-mono text-[9px] uppercase tracking-[0.14em] text-muted-foreground">
          <span>data shards</span>
          <span>parity</span>
        </div>
      </div>
    </IllustrationFrame>
  );
}

function ScalingVisual() {
  const groups = [2, 4, 6];

  return (
    <IllustrationFrame label="Online expansion">
      <div className="grid w-full max-w-lg grid-cols-3 items-end gap-3">
        {groups.map((count, groupIndex) => (
          <Reveal key={count} delay={groupIndex * 0.16}>
            <div className={cn("border border-border bg-background p-3", groupIndex === 2 && "border-brand/60 bg-brand/5")}>
              <div className="grid grid-cols-2 gap-1.5">
                {Array.from({ length: count }).map((_, index) => (
                  <span
                    key={index}
                    className={cn("h-5 border border-border bg-card", groupIndex === 2 && "border-brand/30")}
                  />
                ))}
              </div>
              <span className="mt-3 block font-mono text-[9px] uppercase tracking-[0.14em] text-muted-foreground">
                {groupIndex === 0 ? "PB" : groupIndex === 1 ? "PB+" : "EB ready"}
              </span>
            </div>
          </Reveal>
        ))}
      </div>
    </IllustrationFrame>
  );
}

function HealingVisual() {
  return (
    <IllustrationFrame label="Self-healing">
      <div className="w-full max-w-lg">
        <div className="grid grid-cols-4 gap-2">
          {["A", "B", "C", "D"].map((block, index) => (
            <div
              key={block}
              className={cn(
                "relative flex aspect-square items-center justify-center overflow-hidden border border-border bg-background font-mono text-xs text-muted-foreground",
                index === 2 && "border-brand/60 text-brand"
              )}
            >
              {block}
              {index === 2 ? (
                <span aria-hidden="true" className={styles.scan} data-flow-motion="" />
              ) : null}
            </div>
          ))}
        </div>
        <div className="mt-4 flex items-center justify-between border border-brand/60 bg-brand/5 px-4 py-3">
          <div className="flex items-center gap-3">
            <RefreshCwIcon className="size-4 shrink-0 text-brand" />
            <span className="text-xs font-semibold text-foreground">Reconstructing shard C</span>
          </div>
          <span className={cn(styles.verified, "font-mono text-[9px] uppercase tracking-wider")}>verified</span>
        </div>
      </div>
    </IllustrationFrame>
  );
}

function ConsoleVisual() {
  return (
    <IllustrationFrame label="RustFS Console">
      <div className="grid w-full max-w-lg grid-cols-[4.5rem_1fr] border border-border bg-background">
        <div className="border-r border-border p-3">
          <DatabaseIcon className="size-5 text-brand" />
          <div className="mt-5 space-y-2">
            {[22, 32, 26, 36].map((width) => (
              <span key={width} className="block h-1 bg-muted-foreground/25" style={{ width }} />
            ))}
          </div>
        </div>
        <div className="p-4">
          <div className="grid grid-cols-3 gap-2">
            {[
              ["Nodes", "12"],
              ["Capacity", "84%"],
              ["Objects", "1.5M"],
            ].map(([label, value], index) => (
              <Reveal key={label} delay={index * 0.1}>
                <div className="border border-border bg-card p-2.5">
                  <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted-foreground">{label}</span>
                  <strong className="mt-2 block text-sm text-foreground">{value}</strong>
                </div>
              </Reveal>
            ))}
          </div>
          <div className="mt-3 border border-border bg-card p-3">
            <div className="flex items-center justify-between text-[9px] text-muted-foreground">
              <span>Cluster capacity</span>
              <span>healthy</span>
            </div>
            <div className="mt-3 h-2 bg-background">
              <span
                className="block h-full bg-brand"
                style={{ width: "84%" }}
              />
            </div>
          </div>
        </div>
      </div>
    </IllustrationFrame>
  );
}

function OtelVisual() {
  const targets = [
    { label: "Prometheus", icon: <PrometheusMark className="size-5 text-[#E6522C]" /> },
    { label: "Grafana", icon: <GrafanaMark className="size-5 text-[#F46800]" /> },
    {
      label: "Loki",
      icon: <Image src="/images/brands/loki-logo.png" alt="" width={20} height={20} unoptimized className="size-5 object-contain" />,
    },
  ];

  return (
    <IllustrationFrame label="OpenTelemetry pipeline">
      <div className="grid w-full max-w-lg grid-cols-[minmax(0,0.7fr)_auto_minmax(0,1.3fr)] items-center gap-3">
        <div className="grid gap-2">
          <div className="flex items-center gap-3 border border-border bg-background p-3">
            <DockerIcon className="size-5 text-[#2496ED]" />
            <span className="text-xs font-semibold text-foreground">Docker</span>
          </div>
          <div className="flex items-center gap-3 border border-border bg-background p-3">
            <KubernetesIcon className="size-5 text-[#326CE5]" />
            <span className="text-xs font-semibold text-foreground">Kubernetes</span>
          </div>
        </div>
        <div className="flex flex-col items-center gap-2">
          <DataFlowLine direction="horizontal" className="w-8 sm:w-10" />
          <span className="font-mono text-[9px] font-semibold uppercase tracking-[0.14em] text-brand">OTel</span>
        </div>
        <div className="grid gap-2">
          {targets.map((target, index) => (
            <Reveal key={target.label} delay={index * 0.12}>
              <div className="grid h-11 grid-cols-[1.25rem_1fr] items-center gap-3 border border-border bg-background px-4 text-foreground">
                <span className="flex size-5 items-center justify-center">{target.icon}</span>
                <span className="text-sm font-semibold leading-none">{target.label}</span>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </IllustrationFrame>
  );
}

function InsightsVisual() {
  return (
    <IllustrationFrame label="Live cluster insights">
      <div className="grid w-full max-w-lg grid-cols-[1fr_0.9fr] gap-3">
        <div className="border border-border bg-background p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-foreground">Node health</span>
            <ActivityIcon className="size-4 text-brand" />
          </div>
          <div className="mt-5 grid grid-cols-8 gap-1">
            {Array.from({ length: 32 }).map((_, index) => (
              <span
                key={index}
                className="aspect-square bg-brand/55"
                style={{ opacity: index % 7 === 0 ? 0.45 : 1 }}
              />
            ))}
          </div>
          <p className="mt-4 font-mono text-[9px] uppercase tracking-[0.14em] text-muted-foreground">30 days available</p>
        </div>
        <div className="grid gap-3">
          <Tile icon={CircleGaugeIcon} label="84% used" detail="capacity" accent />
          <Tile icon={BoxIcon} label="1.5M objects" detail="live count" />
        </div>
      </div>
    </IllustrationFrame>
  );
}

function MultiTenantVisual() {
  const tenants = [
    { label: "Tenant A", quota: "5 TB" },
    { label: "Tenant B", quota: "2 TB" },
    { label: "Tenant C", quota: "500 GB" },
  ];

  return (
    <IllustrationFrame label="Operator-managed multi-tenancy">
      <div className="grid w-full max-w-lg grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3">
        <div className="grid gap-2">
          {tenants.map((tenant, index) => (
            <Reveal key={tenant.label} delay={index * 0.1}>
              <Tile icon={UsersIcon} label={tenant.label} detail={tenant.quota} />
            </Reveal>
          ))}
        </div>
        <div className="flex flex-col items-center gap-2">
          <DataFlowLine direction="horizontal" className="w-8" />
          <DataFlowPulse accent delay={0.7} className="flex size-11 items-center justify-center border border-brand/60 bg-brand/5">
            <BlocksIcon className="size-5 text-brand" />
          </DataFlowPulse>
          <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-brand">Operator</span>
        </div>
        <div className="grid gap-2">
          <Tile icon={DatabaseIcon} label="Pool 01" detail="auto-scaling" accent />
          <Tile icon={ServerIcon} label="Pool 02" detail="MNMD cluster" />
        </div>
      </div>
    </IllustrationFrame>
  );
}

function CliVisual() {
  return (
    <IllustrationFrame label="rc client">
      <div className="w-full max-w-lg">
        <div className="border border-border bg-muted/60 p-4">
          <div className="flex items-center gap-2 font-mono text-[10px] text-muted-foreground">
            <span className="text-brand">$</span>
            <span>rc admin info production</span>
            <span aria-hidden="true" className={cn(styles.signal, "h-3 w-px bg-brand")} data-flow-motion="" />
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2">
            {["nodes 12", "drives 96", "status online"].map((item, index) => (
              <Reveal key={item} delay={0.3 + index * 0.1}>
                <span className="block border border-border px-2 py-2 font-mono text-[9px] text-muted-foreground">{item}</span>
              </Reveal>
            ))}
          </div>
        </div>
        <div className="mt-3 grid grid-cols-4 gap-2">
          {[
            { label: "Linux", Icon: LinuxIcon },
            { label: "macOS", Icon: AppleIcon },
            { label: "Windows", Icon: WindowsIcon },
            { label: "Docker", Icon: DockerIcon },
          ].map(({ label, Icon }) => (
            <div key={label} className="border border-border bg-background p-2 text-center">
              <Icon className="mx-auto size-4 text-muted-foreground" />
              <span className="mt-2 block font-mono text-[9px] uppercase tracking-[0.1em] text-muted-foreground">{label}</span>
            </div>
          ))}
        </div>
      </div>
    </IllustrationFrame>
  );
}

function IamVisual() {
  return (
    <IllustrationFrame label="Policy decision">
      <div className="grid w-full max-w-lg grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3">
        <div className="grid gap-2">
          <Tile icon={UsersIcon} label="Users & groups" />
          <Tile icon={FingerprintIcon} label="Temporary identity" />
        </div>
        <div className="flex flex-col items-center gap-2">
          <DataFlowLine direction="horizontal" className="w-8" />
          <span className="flex size-10 items-center justify-center border border-brand/60 bg-brand/5">
            <ShieldCheckIcon className="size-4 text-brand" />
          </span>
          <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-brand">allow</span>
        </div>
        <Tile icon={FolderKeyIcon} label="Scoped resources" detail="least privilege" accent />
      </div>
    </IllustrationFrame>
  );
}

function EncryptionVisual() {
  return (
    <IllustrationFrame label="Server-side encryption">
      <div className="grid w-full max-w-lg grid-cols-[1fr_auto_1fr] items-center gap-3">
        <Tile icon={FileTextIcon} label="Plaintext object" detail="upload" />
        <div className="flex flex-col items-center gap-2">
          <DataFlowLine direction="horizontal" className="w-8" />
          <DataFlowPulse accent delay={0.7} className="flex size-12 items-center justify-center border border-brand/60 bg-brand/5">
            <LockKeyholeIcon className="size-5 text-brand" />
          </DataFlowPulse>
          <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-brand">KMS key</span>
        </div>
        <div className="border border-brand/60 bg-brand/5 p-4">
          <FileKeyIcon className="size-5 text-brand" />
          <p className="mt-3 text-xs font-semibold text-foreground">Encrypted object</p>
          <div className="mt-3 grid grid-cols-4 gap-1">
            {[0, 1, 2, 3, 4, 5, 6, 7].map((block) => (
              <span data-flow-motion=""
                key={block}
                className={cn(styles.signal, "h-3 bg-brand/45")}
                style={flowDelay(1 + block * 0.08)}
              />
            ))}
          </div>
        </div>
      </div>
    </IllustrationFrame>
  );
}

function AuditVisual() {
  return (
    <IllustrationFrame label="Audit stream">
      <div className="grid w-full max-w-lg grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3">
        <div className="grid gap-2">
          {[
            ["PUT", "bucket-a/report"],
            ["DENY", "policy/update"],
            ["GET", "archive/object"],
          ].map(([verb, path], index) => (
            <Reveal key={path} delay={index * 0.08}>
              <div className="border border-border bg-background p-2.5 font-mono text-[9px] text-muted-foreground">
                <span className="mr-2 text-brand">{verb}</span>{path}
              </div>
            </Reveal>
          ))}
        </div>
        <DataFlowLine direction="horizontal" className="w-8 sm:w-10" />
        <div className="grid gap-2">
          <div className="flex h-12 items-center border border-border bg-background px-3">
            <KafkaLogo className="h-8 w-28 max-w-full text-foreground" />
          </div>
          <div className="flex h-12 items-center gap-3 border border-border bg-background px-3">
            <RadioTowerIcon className="size-4 text-muted-foreground" />
            <span className="text-xs font-semibold text-foreground">Pulsar</span>
          </div>
        </div>
      </div>
    </IllustrationFrame>
  );
}

function AuthenticationVisual() {
  return (
    <IllustrationFrame label="OIDC sign-in">
      <div className="grid w-full max-w-lg grid-cols-[1fr_auto_1fr] items-center gap-3">
        <Tile icon={UserRoundCheckIcon} label="Identity provider" detail="SSO session" />
        <div className="flex flex-col items-center gap-2">
          <DataFlowLine direction="horizontal" className="w-8" />
          <span className="font-mono text-[9px] font-semibold uppercase tracking-[0.14em] text-brand">OIDC</span>
        </div>
        <div className="grid gap-2">
          <Tile icon={CircleGaugeIcon} label="Console" accent />
          <Tile icon={SquareTerminalIcon} label="rc CLI" />
        </div>
      </div>
    </IllustrationFrame>
  );
}

function MtlsVisual() {
  return (
    <IllustrationFrame label="Mutual TLS">
      <div className="w-full max-w-lg">
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
          <Tile icon={ServerIcon} label="RustFS node A" detail="certificate valid" accent />
          <div className="flex flex-col items-center gap-3">
            <DataFlowLine direction="horizontal" className="w-10" />
            <div className="flex size-10 items-center justify-center border border-brand/60 bg-brand/5">
              <KeyRoundIcon className="size-4 text-brand" />
            </div>
            <DataFlowLine direction="horizontal" reverse className="w-10" />
          </div>
          <Tile icon={ServerIcon} label="RustFS node B" detail="certificate valid" accent />
        </div>
        <div className="mt-4 flex items-center justify-center gap-2 text-brand">
          <CheckIcon className="size-4" />
          <span className="font-mono text-[9px] font-semibold uppercase tracking-[0.14em]">mutual identity verified</span>
        </div>
      </div>
    </IllustrationFrame>
  );
}

function BucketMultiTargetVisual() {
  const toggles = [
    { label: "Use TLS", on: true },
    { label: "Existing objects", on: true },
    { label: "Delete markers", on: true },
    { label: "Replicate deletes", on: true },
  ];

  return (
    <IllustrationFrame label="Bucket replication rule">
      <div className="w-full max-w-lg border border-border bg-background shadow-[0_12px_40px_-24px_rgba(0,0,0,0.45)]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-2.5">
          <div className="flex items-center gap-2">
            <GitBranchIcon className="size-3.5 text-brand" />
            <span className="text-[11px] font-semibold text-foreground">Add Replication Rule</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="border border-border bg-card px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.12em] text-muted-foreground">
              priority 1
            </span>
            <span className="border border-brand/50 bg-brand/10 px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.12em] text-brand">
              asynchronous
            </span>
          </div>
        </div>

        <div className="grid gap-2 border-b border-border p-3 sm:grid-cols-[1fr_auto_1fr] sm:items-stretch">
          <Reveal>
            <div className="flex h-full flex-col border border-brand/60 bg-brand/5 p-3">
              <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-brand">Source bucket</span>
              <div className="mt-2 flex items-center gap-2">
                <DatabaseIcon className="size-4 text-brand" />
                <span className="text-xs font-semibold text-foreground">source-bucket</span>
              </div>
              <p className="mt-2 font-mono text-[9px] uppercase tracking-[0.1em] text-muted-foreground">
                versioned · local
              </p>
              <div className="mt-auto flex flex-wrap gap-1 pt-3">
                <span className="border border-border bg-background px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.1em] text-muted-foreground">
                  prefix logs/
                </span>
                <span className="border border-border bg-background px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.1em] text-muted-foreground">
                  tag env=prod
                </span>
              </div>
            </div>
          </Reveal>

          <div className="flex items-center justify-center gap-2 sm:flex-col">
            <DataFlowLine direction="vertical" className="h-5 sm:hidden" />
            <DataFlowLine direction="horizontal" className="hidden w-9 sm:block" />
            <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted-foreground">replicate</span>
          </div>

          <Reveal delay={0.1}>
            <div className="flex h-full flex-col border border-border bg-card p-3">
              <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted-foreground">
                Destination bucket
              </span>
              <div className="mt-2 flex items-center gap-2">
                <DatabaseIcon className="size-4 text-muted-foreground" />
                <span className="text-xs font-semibold text-foreground">dest-bucket</span>
              </div>
              <p className="mt-2 truncate font-mono text-[9px] text-muted-foreground">
                https://site2.rustfs.com
              </p>
              <p className="mt-auto pt-3 font-mono text-[9px] uppercase tracking-[0.1em] text-muted-foreground">
                region us-east-1 · standard
              </p>
            </div>
          </Reveal>
        </div>

        <div className="grid gap-3 p-3 sm:grid-cols-2">
          <div>
            <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted-foreground">Options</span>
            <div className="mt-2 space-y-1.5">
              {toggles.map((item, index) => (
                <Reveal key={item.label} delay={0.12 + index * 0.05}>
                  <div className="flex items-center justify-between border border-border bg-card px-2 py-1.5">
                    <span className="text-[10px] font-medium text-foreground">{item.label}</span>
                    <span
                      className={cn(
                        "relative h-3.5 w-6 rounded-full",
                        item.on ? "bg-foreground" : "bg-muted-foreground/25"
                      )}
                    >
                      <span
                        className={cn(
                          "absolute top-0.5 size-2.5 rounded-full bg-background",
                          item.on ? "right-0.5" : "left-0.5"
                        )}
                      />
                    </span>
                  </div>
                </Reveal>
              ))}
            </div>
          </div>

          <div>
            <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted-foreground">Limits</span>
            <div className="mt-2 grid gap-2">
              <Reveal delay={0.2}>
                <div className="border border-border bg-card p-2.5">
                  <p className="font-mono text-[9px] uppercase tracking-[0.1em] text-muted-foreground">
                    Health check interval
                  </p>
                  <p className="mt-1 text-[12px] font-semibold text-foreground">
                    60 <span className="font-mono text-[9px] font-normal text-muted-foreground">seconds</span>
                  </p>
                </div>
              </Reveal>
              <Reveal delay={0.28}>
                <div className="border border-border bg-card p-2.5">
                  <p className="font-mono text-[9px] uppercase tracking-[0.1em] text-muted-foreground">Bandwidth limit</p>
                  <p className="mt-1 text-[12px] font-semibold text-foreground">
                    100 <span className="font-mono text-[9px] font-normal text-muted-foreground">GiB/s</span>
                  </p>
                </div>
              </Reveal>
              <div className="flex items-center justify-between px-0.5 font-mono text-[9px] uppercase tracking-[0.12em] text-muted-foreground">
                <span>multi-target ready</span>
                <span className="text-brand">monitor replication</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </IllustrationFrame>
  );
}

function FourSiteMeshVisual() {
  const peers = [
    { name: "Site 1", endpoint: "https://site1.rustfs.com", current: true },
    { name: "Site 2", endpoint: "https://site2.rustfs.com", current: false },
    { name: "Site 3", endpoint: "https://site3.rustfs.com", current: false },
  ];

  return (
    <IllustrationFrame label="Site replication console">
      <div className="w-full max-w-lg border border-border bg-background shadow-[0_12px_40px_-24px_rgba(0,0,0,0.45)]">
        <div className="flex items-center justify-between border-b border-border px-3 py-2.5">
          <div className="flex items-center gap-2">
            <GitBranchIcon className="size-3.5 text-brand" />
            <span className="text-[11px] font-semibold text-foreground">Site Replication</span>
          </div>
          <span className="inline-flex items-center gap-1 border border-foreground/80 bg-foreground px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.12em] text-background">
            <PlusIcon className="size-2.5" />
            add site
          </span>
        </div>

        <div className="grid gap-2 border-b border-border p-3 sm:grid-cols-2">
          <Reveal>
            <div className="border border-brand/50 bg-brand/5 p-3">
              <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted-foreground">
                Replication summary
              </span>
              <div className="mt-3 grid grid-cols-2 gap-x-2 gap-y-2.5">
                {[
                  ["Status", "Enabled"],
                  ["Sites", "3"],
                  ["Objects", "13"],
                  ["Size", "40.9 MiB"],
                ].map(([label, value]) => (
                  <div key={label}>
                    <p className="text-[12px] font-semibold text-foreground">{value}</p>
                    <p className="font-mono text-[9px] uppercase tracking-[0.1em] text-muted-foreground">{label}</p>
                  </div>
                ))}
              </div>
            </div>
          </Reveal>

          <Reveal delay={0.08}>
            <div className="border border-border bg-card p-3">
              <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted-foreground">
                Replicated scope
              </span>
              <div className="mt-3 grid grid-cols-[repeat(auto-fit,minmax(max(3.5rem,30%),1fr))] gap-x-2 gap-y-2.5">
                {[
                  ["Buckets", "4"],
                  ["Policies", "8"],
                  ["Users", "0"],
                  ["Groups", "0"],
                  ["ILM rules", "0"],
                  ["ILM expiry", "Off"],
                ].map(([label, value]) => (
                  <div key={label}>
                    <p className="text-[12px] font-semibold text-foreground">{value}</p>
                    <p className="font-mono text-[9px] uppercase tracking-[0.1em] text-muted-foreground">{label}</p>
                  </div>
                ))}
              </div>
            </div>
          </Reveal>
        </div>

        <div className="p-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-foreground">Peer Sites</span>
            <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted-foreground">membership · sync</span>
          </div>

          <div className="mt-2 overflow-hidden border border-border">
            <div className="grid grid-cols-[1.15fr_1.25fr_0.6fr] gap-1 border-b border-border bg-card px-2 py-1.5 font-mono text-[9px] uppercase tracking-[0.12em] text-muted-foreground">
              <span>Site</span>
              <span>Endpoint</span>
              <span className="text-right">Sync</span>
            </div>
            {peers.map((peer, index) => (
              <Reveal key={peer.endpoint} delay={0.12 + index * 0.08}>
                <div
                  className={cn(
                    "grid grid-cols-[1.15fr_1.25fr_0.6fr] items-center gap-1 border-b border-border px-2 py-2 last:border-b-0",
                    peer.current && "bg-brand/5"
                  )}
                >
                  <div className="flex min-w-0 items-center gap-1.5">
                    <ServerIcon className={cn("size-3 shrink-0", peer.current ? "text-brand" : "text-muted-foreground")} />
                    <span className="truncate text-[10px] font-semibold text-foreground">{peer.name}</span>
                    {peer.current ? (
                      <span className="shrink-0 border border-border bg-background px-1 py-px font-mono text-[6px] uppercase tracking-[0.1em] text-muted-foreground">
                        current
                      </span>
                    ) : null}
                  </div>
                  <span className="truncate font-mono text-[9px] text-muted-foreground">{peer.endpoint}</span>
                  <span className="justify-self-end border border-foreground/80 bg-foreground px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.1em] text-background">
                    enabled
                  </span>
                </div>
              </Reveal>
            ))}
          </div>

          <div className="mt-2 flex items-center justify-between font-mono text-[9px] uppercase tracking-[0.14em] text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <Link2Icon className="size-3 text-brand" />
              full mesh · bidirectional
            </span>
            <span className="text-brand">automatic service accounts</span>
          </div>
        </div>
      </div>
    </IllustrationFrame>
  );
}

function HotExpansionVisual() {
  return (
    <IllustrationFrame label="Pool management / Expansion">
      <div className="w-full min-w-0 max-w-lg border border-border bg-background text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border p-3">
          <span className="flex items-center gap-2 font-semibold">
            <DatabaseIcon className="size-4 text-brand" aria-hidden="true" /> Target configuration
          </span>
          <span className="type-label-sm text-(--link)">Maintenance mode</span>
        </div>
        <div className="grid grid-cols-2 gap-2 p-3">
          <div className="border border-border bg-muted p-3">
            <span className="type-label-sm text-muted-foreground">Existing</span>
            <p className="mt-2 font-semibold">Pool 0</p>
          </div>
          <div className="border border-brand p-3 text-(--link)">
            <span className="type-label-sm">New</span>
            <p className="mt-2 flex items-center gap-1 font-semibold">
              <PlusIcon aria-hidden="true" className="size-3" /> Pool 1
            </p>
          </div>
        </div>
        <div className="type-label-sm bg-muted px-3 py-2 text-muted-foreground">Preflight checks</div>
        {["Unique endpoints", "Erasure layout and parity", "All new drives online"].map(check => (
          <div key={check} className="flex items-center justify-between gap-2 border-b border-border px-3 py-2">
            {check}
            <span className="type-label-sm flex items-center gap-1 text-(--link)">
              <CheckIcon className="size-3.5" aria-hidden="true" /> Pass
            </span>
          </div>
        ))}
        <div className="flex flex-wrap items-center gap-3 p-3 font-medium">
          <span className="flex items-center gap-2">
            <span className="size-2.5 bg-[#02A855]" /> S3 online
          </span>
          <DataFlowLine direction="horizontal" className="flex-1" />
          <span className="text-(--link)">Ready for hot reload</span>
        </div>
      </div>
    </IllustrationFrame>
  );
}

function ColdExpansionVisual() {
  return (
    <IllustrationFrame label="Server configuration / Cold expansion">
      <div className="flex w-full min-w-0 max-w-lg flex-col items-center text-xs">
        <div className="w-full border border-border bg-background">
          <div className="flex items-center gap-2 border-b border-border p-3 font-mono">
            <FileTextIcon aria-hidden="true" className="size-4 text-brand" /> /etc/default/rustfs
          </div>
          <div className="bg-[#0B0E14] p-3 font-mono leading-5 text-[#F4F6F9] [overflow-wrap:anywhere]">
            <span className="text-[#C3DBFE]">RUSTFS_VOLUMES=</span>&quot;<wbr />
            <span>http://node01:9000/data{"{1...4}"}</span>{" "}
            <span className="text-[#5C99FF]">http://node02:9000/data{"{1...4}"}&quot;</span>
          </div>
        </div>
        <DataFlowLine direction="vertical" className="h-5" />
        <div className="flex items-center gap-2 border border-border bg-background px-3 py-2 font-medium">
          <RefreshCwIcon className="size-4 text-brand" aria-hidden="true" /> Restart all servers together
        </div>
        <DataFlowLine direction="vertical" className="h-5" />
        <div className="grid w-full grid-cols-2 gap-2">
          {["Pool 0", "Pool 1"].map(pool => (
            <div key={pool} className="border border-border bg-background p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold">{pool}</span>
                <span className="type-label-sm flex items-center gap-2 text-muted-foreground">
                  <span className="size-2.5 bg-[#02A855]" /> Online
                </span>
              </div>
              <div className="mt-3 grid grid-cols-4 gap-1">
                {[0, 1, 2, 3].map(drive => (
                  <div key={drive} className="flex justify-center bg-muted py-2 text-(--link)">
                    <HardDriveIcon aria-hidden="true" className="size-4" />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </IllustrationFrame>
  );
}

function RdmaControlVisual() {
  return (
    <IllustrationFrame label="S3 HTTPS and RDMA">
      <div className="grid w-full max-w-lg items-center gap-3">
        <Tile icon={SquareTerminalIcon} label="Signed S3 request" detail="HTTPS control plane" />
        <DataFlowLine direction="vertical" className="mx-auto h-6" />
        <div className="grid gap-3 sm:grid-cols-2">
          <Tile icon={LockKeyholeIcon} label="Auth and selection" detail="stays on HTTPS" />
          <Tile icon={RadioTowerIcon} label="One-sided RDMA" detail="object bytes" accent />
        </div>
      </div>
    </IllustrationFrame>
  );
}

function RdmaTransportsVisual() {
  return (
    <IllustrationFrame label="Linux Cargo features">
      <div className="grid w-full max-w-lg gap-3 sm:grid-cols-2">
        <Tile icon={RadioTowerIcon} label="NIXL / UCX" detail="optional feature" accent />
        <Tile icon={ServerIcon} label="cuObject" detail="optional feature" accent />
      </div>
    </IllustrationFrame>
  );
}

function RdmaIoVisual() {
  return (
    <IllustrationFrame label="Separate paths">
      <div className="grid w-full max-w-lg items-center gap-3 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
        <Tile icon={SquareTerminalIcon} label="Client buffer" detail="registered memory" />
        <DataFlowLine direction="horizontal" className="mx-auto w-8 sm:w-10" />
        <div className="grid gap-2">
          <Tile icon={ServerIcon} label="RustFS server" detail="erasure shards" accent />
          <Tile icon={HardDriveIcon} label="NVMe over RDMA" detail="backend only" />
        </div>
      </div>
    </IllustrationFrame>
  );
}

function RdmaLabVisual() {
  return (
    <IllustrationFrame label="Laboratory run">
      <div className="grid w-full max-w-lg gap-3 sm:grid-cols-2">
        <Tile icon={RadioTowerIcon} label="RDMA" detail="matched concurrency" accent />
        <Tile icon={ServerIcon} label="HTTP" detail="same lab run" />
      </div>
    </IllustrationFrame>
  );
}

function KvBucketVisual() {
  return (
    <IllustrationFrame label="KV Bucket">
      <div className="grid w-full max-w-lg items-center gap-3 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1.15fr)]">
        <Tile icon={BoxIcon} label="KV-cache pages" detail="content hash" />
        <div className="flex flex-col items-center gap-2">
          <span className="font-mono text-[9px] font-semibold uppercase tracking-[0.14em] text-brand">NIXL</span>
          <DataFlowLine direction="horizontal" className="w-8 sm:w-12" />
        </div>
        <div className="border border-brand/60 bg-brand/5 p-4">
          <DatabaseIcon className="size-5 text-brand" />
          <p className="mt-3 text-sm font-semibold text-foreground">KV Bucket (Alpha)</p>
          <p className="mt-1 font-mono text-[9px] uppercase tracking-[0.14em] text-muted-foreground">one owner drive</p>
        </div>
      </div>
    </IllustrationFrame>
  );
}

const illustrations: Record<ProductIllustrationVariant, ((props: { sectionIndex: number }) => ReactNode)> = {
  expansion: ({ sectionIndex }) => sectionIndex === 0 ? <HotExpansionVisual /> : <ColdExpansionVisual />,
  data: ({ sectionIndex }) =>
    sectionIndex === 0 ? (
      <OnDemandMigrationVisual />
    ) : sectionIndex === 1 ? (
      <S3ManagementVisual />
    ) : sectionIndex === 2 ? (
      <S3TablesVisual />
    ) : (
      <KvBucketVisual />
    ),
  rdma: ({ sectionIndex }) => {
    const visuals = [
      <RdmaControlVisual key="control" />,
      <RdmaTransportsVisual key="transports" />,
      <RdmaIoVisual key="io" />,
      <RdmaLabVisual key="lab" />,
    ];
    return visuals[sectionIndex] ?? visuals[0];
  },
  scale: ({ sectionIndex }) => {
    const visuals = [
      <DistributedVisual key="distributed" />,
      <ErasureCodingVisual key="ec" />,
      <ScalingVisual key="scaling" />,
      <HealingVisual key="healing" />,
    ];
    return visuals[sectionIndex] ?? visuals[0];
  },
  ops: ({ sectionIndex }) => {
    const visuals = [
      <MultiTenantVisual key="multi-tenant" />,
      <ConsoleVisual key="console" />,
      <OtelVisual key="otel" />,
      <InsightsVisual key="insights" />,
      <CliVisual key="cli" />,
    ];
    return visuals[sectionIndex] ?? visuals[0];
  },
  security: ({ sectionIndex }) => {
    const visuals = [<IamVisual key="iam" />, <EncryptionVisual key="encryption" />, <AuditVisual key="audit" />, <AuthenticationVisual key="authentication" />, <MtlsVisual key="mtls" />];
    return visuals[sectionIndex] ?? visuals[0];
  },
  replication: ({ sectionIndex }) => {
    const visuals = [
      <BucketMultiTargetVisual key="bucket-multi-target" />,
      <FourSiteMeshVisual key="four-site-mesh" />,
    ];
    return visuals[sectionIndex] ?? visuals[0];
  },
};

export default function ProductSectionIllustration({ variant, sectionIndex }: ProductSectionIllustrationProps) {
  return <MotionConfig reducedMotion="user">{illustrations[variant]({ sectionIndex })}</MotionConfig>;
}
