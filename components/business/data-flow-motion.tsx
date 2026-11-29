"use client";

import { cn } from "@/lib/utils";
import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import styles from "./data-flow.module.css";

export const flowDelay = (seconds: number) => ({ "--flow-delay": `${seconds}s` }) as CSSProperties;

export function DiagramSurface({ children, label, className, id }: {
  children: ReactNode;
  label: string;
  className?: string;
  id?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let inView = false;
    const update = () => { el.dataset.visible = String(inView && !document.hidden); };
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      update();
    });
    observer.observe(el);
    document.addEventListener("visibilitychange", update);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", update);
    };
  }, []);

  return (
    <div ref={ref} id={id} role="group" aria-label={label} data-product-illustration={label}
      data-paused={paused} className={cn(styles.surface, className)}>
      {children}
      <button className={styles.toggle} type="button" onClick={() => setPaused(p => !p)}
        aria-label={`${paused ? "Play" : "Pause"} ${label} animation`}>
        {paused ? <Play /> : <Pause />}
      </button>
    </div>
  );
}

export function DataFlowLine({ direction, className, delay = 0, reverse = false, bus = false }: {
  direction: "horizontal" | "vertical";
  className?: string;
  delay?: number;
  reverse?: boolean;
  bus?: boolean;
}) {
  const horizontal = direction === "horizontal";
  return (
    <span aria-hidden="true" data-axis={direction} data-reverse={reverse || undefined} data-bus={bus || undefined}
      className={cn(styles.line, "relative block shrink-0", horizontal ? "h-px w-10" : "h-8 w-px", className)}
      style={flowDelay(delay)}>
      <span className={styles.packet} data-flow-motion="" />
    </span>
  );
}

export function DataFlowPulse({ children, className, delay = 0, accent = false }: {
  children: ReactNode;
  className?: string;
  delay?: number;
  accent?: boolean;
}) {
  return (
    <div className={cn(styles.pulse, className)} data-accent={accent || undefined}
      data-flow-motion="" style={flowDelay(delay)}>
      {children}
    </div>
  );
}

export function ShardCell({ label, index, className }: { label: string; index: number; className?: string }) {
  return (
    <span className={cn(styles.shard, className)} data-parity={label.startsWith("P") || undefined}
      data-flow-motion="" style={flowDelay(0.72 + index * 0.13)}>
      {label}
    </span>
  );
}
