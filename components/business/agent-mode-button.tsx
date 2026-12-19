'use client';

import { TerminalIcon } from "lucide-react";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";

function normalizeFrom(pathname: string | null): string {
  if (!pathname || pathname === "/agent" || pathname === "/agent/") {
    return "/";
  }
  return pathname.endsWith("/") ? pathname : `${pathname}/`;
}

function subscribeLocation(callback: () => void): () => void {
  window.addEventListener("popstate", callback);
  return () => window.removeEventListener("popstate", callback);
}

function getReturnHrefSnapshot(): string {
  try {
    const from = new URLSearchParams(window.location.search).get("from");
    if (from && from.startsWith("/") && !from.startsWith("//")) {
      return from;
    }
  } catch {
    // ignore invalid query strings
  }
  return "/";
}

function getServerSnapshot(): string {
  return "/";
}

export default function AgentModeButton({
  className = "",
  mobile = false,
}: {
  className?: string;
  mobile?: boolean;
}) {
  const pathname = usePathname();
  const isAgentPage = pathname === "/agent" || pathname === "/agent/";
  const returnHref = useSyncExternalStore(
    subscribeLocation,
    getReturnHrefSnapshot,
    getServerSnapshot,
  );

  const targetHref = isAgentPage
    ? returnHref
    : `/agent/?from=${encodeURIComponent(normalizeFrom(pathname))}`;

  if (mobile) {
    return (
      <a
        href={targetHref}
        className={`mt-2 flex w-full items-center justify-between border border-border bg-muted/50 px-3 py-2.5 font-mono text-xs font-medium uppercase tracking-[0.08em] text-foreground transition-colors hover:border-[#0062FF] hover:text-(--nav-link) ${className}`}
      >
        <span className="inline-flex items-center gap-2">
          <TerminalIcon aria-hidden="true" className="size-4 text-[#0062FF]" strokeWidth={1.75} />
          {isAgentPage ? "Return to Human View" : "Agent Mode (Markdown / llms.txt)"}
        </span>
        <span aria-hidden="true">→</span>
      </a>
    );
  }

  return (
    <a
      href={targetHref}
      aria-label={
        isAgentPage
          ? "Switch back to Human View"
          : "Open Agent Mode (Markdown & machine-readable view for AI)"
      }
      title={
        isAgentPage
          ? "Switch back to Human View"
          : "View this page in Agent Mode (Markdown, llms.txt, JSON)"
      }
      className={`inline-flex h-8 items-center gap-1.5 border border-border bg-muted/40 px-2.5 font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-foreground transition-colors hover:border-[#0062FF] hover:bg-background hover:text-(--nav-link) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0062FF] ${className}`}
    >
      <TerminalIcon aria-hidden="true" className="size-3.5 text-[#0062FF]" strokeWidth={1.75} />
      <span>{isAgentPage ? "Human" : "Agent"}</span>
    </a>
  );
}
