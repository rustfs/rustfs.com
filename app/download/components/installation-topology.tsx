'use client'

import { DataFlowLine, DiagramSurface, flowDelay } from '@/components/business/data-flow-motion';
import { HardDriveIcon, NetworkIcon, ServerIcon, SquareStackIcon } from 'lucide-react';
import styles from '@/components/business/data-flow.module.css';
import { useState, type ComponentType, type KeyboardEvent } from 'react';

type Topology = {
  id: string;
  code: string;
  name: string;
  icon: ComponentType<{ className?: string }>;
  useCase: string;
  tradeoff: string;
  command: string[];
  notes: string[];
};

const topologies: Topology[] = [
  {
    id: 'single-disk',
    code: 'SNSD',
    name: 'Single-node, single-disk',
    icon: ServerIcon,
    useCase: 'Personal labs, local development, and non-production testing with minimal resource use.',
    tradeoff: 'No data redundancy. Keep this path for disposable validation, not durable production data.',
    command: ['rustfs /data'],
    notes: ['1 node', '1 disk path', 'No redundancy'],
  },
  {
    id: 'single-node-multi-disk',
    code: 'SNMD',
    name: 'Single-node, multi-disk',
    icon: SquareStackIcon,
    useCase: 'Small organizations managing tens of terabytes that need local erasure coding across drives.',
    tradeoff: 'Protects against drive failures, but availability still depends on a single node.',
    command: ['rustfs /disk{1...4}'],
    notes: ['1 node', 'Multiple disks', 'Local EC'],
  },
  {
    id: 'multi-node-multi-disk',
    code: 'MNMD',
    name: 'Multi-node, multi-disk',
    icon: NetworkIcon,
    useCase: 'Medium and large enterprises scaling from hundreds of terabytes to petabyte-scale object storage.',
    tradeoff: 'Requires upfront planning for networking, IAM, observability, capacity, upgrades, and day-two operations.',
    command: ['rustfs http://node{1...4}/disk{1...4}'],
    notes: ['Multiple nodes', 'Multiple disks', 'Production'],
  },
];

function ArrivalGlow({ delay = 0 }: { delay?: number }) {
  return <span aria-hidden="true" className={styles.arrival} data-flow-motion="" style={flowDelay(delay)} />;
}

function TopologyDiagram({ id, name }: { id: string; name: string }) {
  if (id === 'single-disk') {
    return (
      <DiagramSurface label={name} className="flex min-h-44 items-center justify-center p-4 sm:p-6">
        <div className="grid w-full max-w-72">
          <div className="mx-auto flex h-16 w-28 items-center justify-center border border-border bg-card">
            <ServerIcon className="mr-2 size-5 text-brand" /><span className="font-mono text-[11px]">Node 1</span>
          </div>
          <DataFlowLine direction="vertical" className="mx-auto h-8" />
          <div className="relative mx-auto flex h-12 w-32 items-center justify-center gap-2 overflow-hidden border border-border bg-card">
            <HardDriveIcon className="size-4 text-muted-foreground" /><span className="font-mono text-[10px]">Disk 1</span>
            <ArrivalGlow delay={0.74} />
          </div>
        </div>
      </DiagramSurface>
    );
  }

  if (id === 'single-node-multi-disk') {
    return (
      <DiagramSurface label={name} className="flex min-h-44 items-center justify-center p-4 sm:p-6">
        <div className="grid w-full max-w-80">
          <div className="mx-auto flex h-16 w-32 items-center justify-center border border-border bg-card">
            <ServerIcon className="mr-2 size-5 text-brand" /><span className="font-mono text-[11px]">Node 1</span>
          </div>
          <DataFlowLine direction="vertical" className="mx-auto h-8" />
          <div className="relative grid grid-cols-4 gap-2 pt-4">
            <div className="absolute left-[12.5%] right-[12.5%] top-0 h-px bg-border" />
            <DataFlowLine direction="horizontal" bus className="absolute left-[12.5%] right-[12.5%] top-0 w-auto" delay={0.35} />
            {[1, 2, 3, 4].map((disk) => (
              <div key={disk} className="relative grid h-12 place-content-center justify-items-center gap-1 border border-border bg-card before:absolute before:-top-4 before:left-1/2 before:h-4 before:w-px before:bg-border">
                <HardDriveIcon className="size-3.5 text-muted-foreground" /><span className="font-mono text-[9px]">Disk {disk}</span>
                <ArrivalGlow delay={0.9 + disk * 0.14} />
              </div>
            ))}
          </div>
        </div>
      </DiagramSurface>
    );
  }

  return (
    <DiagramSurface label={name} className="flex min-h-44 items-center justify-center p-3 sm:p-5">
      <div className="relative grid w-full max-w-96 grid-cols-4 gap-1.5 sm:gap-3 pt-5">
        <div className="absolute left-[12.5%] right-[12.5%] top-0 h-px bg-border" />
        <DataFlowLine direction="horizontal" bus className="absolute left-[12.5%] right-[12.5%] top-0 w-auto" delay={0.2} />
        {[1, 2, 3, 4].map((node) => (
          <div key={node} className="relative min-w-0 border border-border bg-card p-1 sm:p-2 before:absolute before:-top-5 before:left-1/2 before:h-5 before:w-px before:bg-border">
            <ArrivalGlow delay={0.75 + node * 0.18} />
            <div className="mb-2 grid h-10 place-content-center justify-items-center gap-1 border border-border bg-muted/35">
              <ServerIcon className="size-3.5 text-brand" /><span className="font-mono text-[9px]">N{node}</span>
            </div>
            <div className="grid grid-cols-2 gap-1">
              {[1, 2, 3, 4].map((disk) => (
                <div key={disk} className="h-6 border border-border bg-background" />
              ))}
            </div>
          </div>
        ))}
      </div>
    </DiagramSurface>
  );
}

export default function InstallationTopology() {
  const [activeId, setActiveId] = useState(topologies[0].id);
  const activeTopology = topologies.find((item) => item.id === activeId) ?? topologies[0];

  const handleTopologyKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex = index;

    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      nextIndex = (index + 1) % topologies.length;
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      nextIndex = (index - 1 + topologies.length) % topologies.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = topologies.length - 1;
    } else {
      return;
    }

    event.preventDefault();
    setActiveId(topologies[nextIndex].id);
    event.currentTarget.parentElement
      ?.querySelectorAll<HTMLButtonElement>('[role="tab"]')
      [nextIndex]?.focus();
  };

  return (
    <section id="topology" className="scroll-mt-24 py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div>
          <div className="mb-10">
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-brand">Deployment topology</p>
            <h2 className="mt-4 w-full type-headline-md sm:type-headline-lg text-foreground">
              Choose a topology that matches your failure domain.
            </h2>
            <p className="mt-4 w-full text-sm leading-7 text-muted-foreground">
              You can start RustFS on a single machine, while production deployments require planning drives, nodes, and failure-recovery targets.
            </p>
          </div>
        </div>

        <div className="border border-border bg-card">
          <div
            role="tablist"
            aria-label="Deployment topology"
            className="grid divide-y divide-border border-b border-border md:grid-cols-3 md:divide-x md:divide-y-0"
          >
            {topologies.map((item, index) => {
              const Icon = item.icon;
              const isActive = item.id === activeTopology.id;

              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-controls={`topology-panel-${item.id}`}
                  id={`topology-tab-${item.id}`}
                  onClick={() => setActiveId(item.id)}
                  onKeyDown={(event) => handleTopologyKeyDown(event, index)}
                  tabIndex={isActive ? 0 : -1}
                  className={[
                    'motion-button flex min-h-24 items-center gap-4 border-l-2 border-l-transparent p-5 text-left transition-colors',
                    isActive ? 'border-l-brand bg-brand/10 text-foreground' : 'text-muted-foreground hover:bg-muted/20 hover:text-foreground',
                  ].join(' ')}
                >
                  <span
                    className={[
                      'flex size-8 shrink-0 items-center justify-center',
                      isActive ? 'text-brand' : 'text-foreground',
                    ].join(' ')}
                  >
                    <Icon className="size-5" />
                  </span>
                  <span>
                    <span className="block text-[11px] font-semibold uppercase tracking-[0.2em] text-brand">{item.code}</span>
                    <span className="mt-1 block text-base font-semibold leading-snug">{item.name}</span>
                  </span>
                </button>
              );
            })}
          </div>

          <div
            id={`topology-panel-${activeTopology.id}`}
            role="tabpanel"
            aria-labelledby={`topology-tab-${activeTopology.id}`}
            className="grid lg:grid-cols-[0.86fr_1.14fr]"
          >
            <div className="border-b border-border p-6 sm:p-8 lg:border-b-0 lg:border-r">
              <div className="border border-border">
                <div className="grid grid-cols-[1fr_auto] border-b border-border text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                  <span className="px-3 py-3">Topology layout</span>
                  <span className="border-l border-border px-3 py-3 text-brand">{activeTopology.code}</span>
                </div>
                <TopologyDiagram key={activeTopology.id} id={activeTopology.id} name={activeTopology.name} />
                <div className="grid border-t border-border text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground sm:grid-cols-3">
                  {activeTopology.notes.map((note) => (
                    <span key={note} className="border-b border-border px-3 py-3 last:border-b-0 sm:border-b-0 sm:border-r sm:last:border-r-0">
                      {note}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid">
              <div className="grid gap-8 border-b border-border px-6 py-7 sm:px-8 md:grid-cols-2">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Best for</p>
                  <p className="mt-3 text-sm leading-7 text-foreground">{activeTopology.useCase}</p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Trade-offs</p>
                  <p className="mt-3 text-sm leading-7 text-muted-foreground">{activeTopology.tradeoff}</p>
                </div>
              </div>

              <div className="p-6 sm:p-8">
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Example command</p>
                <code className="mt-4 block min-w-0 whitespace-pre-wrap break-words border border-border bg-background p-4 font-mono text-sm leading-6 text-foreground">
                  {activeTopology.command.join('\n')}
                </code>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
