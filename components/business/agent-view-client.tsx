'use client';

import { ArrowLeftIcon, ArrowUpRightIcon, CheckIcon, CopyIcon, ExternalLinkIcon, FileTextIcon, TerminalIcon } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";

const ORIGIN = "https://rustfs.com";

interface AgentIndexEntry {
  route: string;
  title: string;
  description: string;
  category: string;
  htmlUrl: string;
  markdownPath: string;
  markdownUrl: string;
  htmlBytes: number;
  markdownBytes: number;
  estimatedTokens: number;
  savingsPct: number;
}

interface AgentIndexPayload {
  generatedAt: string;
  site: string;
  totalPages: number;
  pages: AgentIndexEntry[];
}

interface QuickDoc {
  id: string;
  label: string;
  path: string;
  mime: string;
}

const SPECIAL_DOCS: QuickDoc[] = [
  { id: "llms", label: "llms.txt", path: "/llms.txt", mime: "text/markdown" },
  { id: "llms-full", label: "llms-full.txt", path: "/llms-full.txt", mime: "text/markdown" },
  { id: "index-md", label: "index.md (Home)", path: "/index.md", mime: "text/markdown" },
  { id: "agents-json", label: "agents/index.json", path: "/agents/index.json", mime: "application/json" },
  { id: "skills", label: "agent-skills/index.json", path: "/.well-known/agent-skills/index.json", mime: "application/json" },
  { id: "api-catalog", label: "api-catalog (RFC 9727)", path: "/.well-known/api-catalog", mime: "application/linkset+json" },
  { id: "agent-card", label: "agent-card.json", path: "/.well-known/agent-card.json", mime: "application/json" },
];

const DISCOVERY_ENDPOINTS = [
  {
    endpoint: "/llms.txt",
    format: "text/markdown",
    standard: "llmstxt.org",
    purpose: "Curated top-level AI index covering product, downloads, docs, knowledge center, and Trust Center",
  },
  {
    endpoint: "/llms-full.txt",
    format: "text/markdown",
    standard: "llmstxt.org",
    purpose: "Single-file Markdown corpus aggregating core RustFS product, download, pricing, and architecture pages",
  },
  {
    endpoint: "/index.md",
    format: "text/markdown",
    standard: "Accept: text/markdown",
    purpose: "Zero-noise Markdown mirror for the homepage (every route has a sibling <route>/index.md)",
  },
  {
    endpoint: "/agents/index.json",
    format: "application/json",
    standard: "Site Manifest",
    purpose: "Complete machine-readable page directory with Markdown URLs, byte counts, and token estimates",
  },
  {
    endpoint: "/.well-known/agent-skills/index.json",
    format: "application/json",
    standard: "Agent Skills v0.2.0",
    purpose: "SHA-256 verified Agent Skills discovery manifest (rustfs-deploy, rustfs-s3-migrate)",
  },
  {
    endpoint: "/.well-known/api-catalog",
    format: "application/linkset+json",
    standard: "RFC 9727",
    purpose: "Machine-readable API & documentation catalog across rustfs.com, trust.rustfs.com, and docs.rustfs.com",
  },
  {
    endpoint: "/.well-known/agent-card.json",
    format: "application/json",
    standard: "A2A Agent Card",
    purpose: "Agent capability card exposing content negotiation, MCP support, and RustFS product capabilities",
  },
  {
    endpoint: "/docker-compose.yml",
    format: "text/yaml",
    standard: "Deploy Manifest",
    purpose: "Live upstream Docker Compose manifest proxied directly from rustfs/rustfs",
  },
  {
    endpoint: "/robots.txt",
    format: "text/plain",
    standard: "Content-Signal",
    purpose: "Explicit AI crawler allowlist (GPTBot, ClaudeBot, PerplexityBot, Google-Extended) + Content-Signal",
  },
  {
    endpoint: "/sitemap.xml",
    format: "application/xml",
    standard: "Sitemaps 0.9",
    purpose: "Canonical XML sitemap of all indexable routes",
  },
];

function sanitizeFrom(raw: string | null): string {
  if (!raw) return "/";
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) return "/";
  if (trimmed === "/agent" || trimmed === "/agent/") return "/";
  return trimmed.endsWith("/") ? trimmed : `${trimmed}/`;
}

function routeToMarkdownPath(route: string): string {
  if (!route || route === "/") return "/index.md";
  return `${route.replace(/\/+$/, "")}/index.md`;
}

export default function AgentViewClient() {
  const [fromRoute, setFromRoute] = useState<string>("/");
  const [activeDocPath, setActiveDocPath] = useState<string>("/index.md");
  const [activeMime, setActiveMime] = useState<string>("text/markdown");
  const [content, setContent] = useState<string>("Loading machine-readable payload...");
  const [loading, setLoading] = useState<boolean>(true);
  const [indexData, setIndexData] = useState<AgentIndexPayload | null>(null);
  const [routeFilter, setRouteFilter] = useState<string>("");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const loadDocument = useCallback(async (docPath: string, mimeHint?: string) => {
    setActiveDocPath(docPath);
    setActiveMime(
      mimeHint ||
        (docPath.endsWith(".json")
          ? "application/json"
          : docPath.endsWith("api-catalog")
            ? "application/linkset+json"
            : "text/markdown"),
    );
    setLoading(true);
    try {
      const res = await fetch(docPath);
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const text = await res.text();
      setContent(text);
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      setContent(
        `Could not load ${docPath} (${msg}).\n\nRun \`pnpm run build\` to generate per-page Markdown mirrors and AI discovery artifacts in out/.`,
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const from = sanitizeFrom(params.get("from"));
    setFromRoute(from);

    const explicitDoc = params.get("doc");
    const initialPath =
      explicitDoc && explicitDoc.startsWith("/") && !explicitDoc.startsWith("//")
        ? explicitDoc
        : routeToMarkdownPath(from);

    void loadDocument(initialPath);

    fetch("/agents/index.json")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: AgentIndexPayload | null) => {
        if (data && Array.isArray(data.pages)) {
          setIndexData(data);
        }
      })
      .catch(() => {
        // Optional during dev before postbuild runs
      });
  }, [loadDocument]);

  const activeEntry = useMemo(() => {
    if (!indexData) return null;
    return indexData.pages.find((p) => p.markdownPath === activeDocPath) || null;
  }, [indexData, activeDocPath]);

  const filteredPages = useMemo(() => {
    if (!indexData) return [];
    const q = routeFilter.trim().toLowerCase();
    if (!q) return indexData.pages.slice(0, 18);
    return indexData.pages
      .filter(
        (p) =>
          p.route.toLowerCase().includes(q) ||
          p.title.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q),
      )
      .slice(0, 24);
  }, [indexData, routeFilter]);

  const stats = useMemo(() => {
    const bytes = new TextEncoder().encode(content).length;
    const tokens = Math.max(1, Math.ceil(bytes / 4));
    return { bytes, tokens };
  }, [content]);

  const copyWithFeedback = useCallback(async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    setCopiedId(id);
    window.setTimeout(() => {
      setCopiedId((cur) => (cur === id ? null : cur));
    }, 1600);
  }, []);

  const activeFullUrl = `${ORIGIN}${activeDocPath}`;
  const activeRouteUrl = activeEntry ? activeEntry.htmlUrl : `${ORIGIN}${fromRoute}`;
  const llmPrompt = `Read the official RustFS documentation and page content at ${activeFullUrl} (site index: ${ORIGIN}/llms.txt, public verification portal: https://trust.rustfs.com/llms.txt). Answer accurately using only verified facts from these sources.`;
  const curlCommand =
    activeDocPath.endsWith("/index.md") || activeDocPath === "/index.md"
      ? `curl -H "Accept: text/markdown" ${activeRouteUrl}`
      : `curl -s ${activeFullUrl}`;

  const encodedPrompt = encodeURIComponent(llmPrompt);

  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
      {/* Top Human / Agent Switcher Banner */}
      <div className="border border-border bg-card p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-5">
          <div className="inline-flex items-center border border-border bg-muted/40" role="group" aria-label="Display mode">
            <a
              href={fromRoute}
              className="inline-flex h-8 items-center gap-1.5 px-3 font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-muted-foreground transition-colors hover:text-foreground"
            >
              <ArrowLeftIcon className="size-3.5" aria-hidden="true" />
              Human View
            </a>
            <span
              aria-current="page"
              className="inline-flex h-8 items-center gap-1.5 bg-foreground px-3 font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-background"
            >
              <TerminalIcon className="size-3.5" aria-hidden="true" />
              Agent View
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] uppercase tracking-[0.08em] text-muted-foreground">
            <span>SOURCE:</span>
            <code className="border border-border bg-muted px-2 py-1 text-xs normal-case tracking-normal text-foreground">
              {fromRoute}
            </code>
          </div>
        </div>

        <div className="mt-6 max-w-3xl">
          <p className="font-mono text-xs font-medium uppercase tracking-[0.08em] text-[#0062FF] dark:text-[#5C99FF]">
            AGENT VIEW · ZERO-NOISE MARKDOWN &amp; PROTOCOL DISCOVERY
          </p>
          <h1 className="mt-3 font-[family-name:var(--font-archivo)] text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            RustFS Website for AI Agents
          </h1>
          <p className="mt-3 text-base leading-7 text-muted-foreground">
            Every page on <code className="font-mono text-sm text-foreground">rustfs.com</code> is
            published as clean Markdown with YAML frontmatter and negotiated automatically via{" "}
            <code className="font-mono text-sm text-foreground">Accept: text/markdown</code>. Built
            for Claude Code, Cursor, ChatGPT, Perplexity, and autonomous research agents.
          </p>
        </div>

        {/* Primary Action Bar */}
        <div className="mt-6 flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void copyWithFeedback("doc", content)}
            className="inline-flex h-10 items-center gap-2 bg-[#0062FF] px-4 text-sm font-medium text-white transition-colors hover:bg-[#014FDD]"
          >
            {copiedId === "doc" ? (
              <CheckIcon className="size-4" aria-hidden="true" />
            ) : (
              <CopyIcon className="size-4" aria-hidden="true" />
            )}
            <span>{copiedId === "doc" ? "Copied Markdown" : "Copy Active Markdown"}</span>
          </button>

          <button
            type="button"
            onClick={() => void copyWithFeedback("prompt", llmPrompt)}
            className="inline-flex h-10 items-center gap-2 border border-border bg-background px-4 text-sm font-medium text-foreground transition-colors hover:border-foreground"
          >
            {copiedId === "prompt" ? (
              <CheckIcon className="size-4 text-[#037E3F]" aria-hidden="true" />
            ) : (
              <FileTextIcon className="size-4" aria-hidden="true" />
            )}
            <span>{copiedId === "prompt" ? "Prompt Copied" : "Copy LLM Prompt"}</span>
          </button>

          <button
            type="button"
            onClick={() => void copyWithFeedback("curl", curlCommand)}
            className="inline-flex h-10 items-center gap-2 border border-border bg-background px-4 text-sm font-medium text-foreground transition-colors hover:border-foreground"
          >
            {copiedId === "curl" ? (
              <CheckIcon className="size-4 text-[#037E3F]" aria-hidden="true" />
            ) : (
              <TerminalIcon className="size-4" aria-hidden="true" />
            )}
            <span>{copiedId === "curl" ? "curl Copied" : "Copy curl Command"}</span>
          </button>

          <a
            href={activeDocPath}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-10 items-center gap-2 border border-border bg-background px-4 text-sm font-medium text-foreground transition-colors hover:border-foreground"
          >
            <span>Open Raw File</span>
            <ExternalLinkIcon className="size-3.5" aria-hidden="true" />
          </a>

          <div className="ml-auto flex flex-wrap items-center gap-2">
            <a
              href={`https://chatgpt.com/?q=${encodedPrompt}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-9 items-center gap-1 border border-border bg-muted/40 px-3 font-mono text-[11px] uppercase tracking-[0.06em] text-muted-foreground transition-colors hover:border-foreground hover:text-foreground"
            >
              ChatGPT <ArrowUpRightIcon className="size-3" aria-hidden="true" />
            </a>
            <a
              href={`https://claude.ai/new?q=${encodedPrompt}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-9 items-center gap-1 border border-border bg-muted/40 px-3 font-mono text-[11px] uppercase tracking-[0.06em] text-muted-foreground transition-colors hover:border-foreground hover:text-foreground"
            >
              Claude <ArrowUpRightIcon className="size-3" aria-hidden="true" />
            </a>
            <a
              href={`https://www.perplexity.ai/search?q=${encodedPrompt}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-9 items-center gap-1 border border-border bg-muted/40 px-3 font-mono text-[11px] uppercase tracking-[0.06em] text-muted-foreground transition-colors hover:border-foreground hover:text-foreground"
            >
              Perplexity <ArrowUpRightIcon className="size-3" aria-hidden="true" />
            </a>
          </div>
        </div>
      </div>

      {/* Live Markdown / JSON Inspector */}
      <section className="mt-10" aria-labelledby="inspector-title">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.08em] text-muted-foreground">
              LIVE PAYLOAD INSPECTOR
            </p>
            <h2
              id="inspector-title"
              className="mt-1 font-[family-name:var(--font-archivo)] text-2xl font-bold text-foreground"
            >
              Inspect Clean Markdown &amp; Discovery Manifests
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
            <span className="border border-border bg-card px-2.5 py-1 text-foreground">
              {activeMime}
            </span>
            <span className="border border-border bg-card px-2.5 py-1 text-foreground">
              {stats.bytes.toLocaleString("en-US")} bytes
            </span>
            <span className="border border-border bg-card px-2.5 py-1 text-foreground">
              ~{stats.tokens.toLocaleString("en-US")} tokens
            </span>
            {activeEntry && activeEntry.savingsPct > 0 ? (
              <span className="border border-[#0062FF] bg-[#0062FF]/10 px-2.5 py-1 text-[#014FDD] dark:text-[#5C99FF]">
                -{activeEntry.savingsPct}% vs HTML
              </span>
            ) : null}
          </div>
        </div>

        {/* Document Switcher Strip */}
        <div className="mt-4 flex flex-wrap border border-b-0 border-border bg-muted/40">
          {fromRoute !== "/" ? (
            <button
              type="button"
              onClick={() => void loadDocument(routeToMarkdownPath(fromRoute), "text/markdown")}
              className={`h-10 border-r border-border px-3.5 font-mono text-xs transition-colors ${
                activeDocPath === routeToMarkdownPath(fromRoute)
                  ? "border-b-2 border-b-[#0062FF] bg-card font-semibold text-foreground"
                  : "text-muted-foreground hover:bg-card hover:text-foreground"
              }`}
            >
              Current: {routeToMarkdownPath(fromRoute)}
            </button>
          ) : null}
          {SPECIAL_DOCS.map((doc) => {
            const selected = activeDocPath === doc.path;
            return (
              <button
                key={doc.id}
                type="button"
                onClick={() => void loadDocument(doc.path, doc.mime)}
                className={`h-10 border-r border-border px-3.5 font-mono text-xs transition-colors ${
                  selected
                    ? "border-b-2 border-b-[#0062FF] bg-card font-semibold text-foreground"
                    : "text-muted-foreground hover:bg-card hover:text-foreground"
                }`}
              >
                {doc.label}
              </button>
            );
          })}
        </div>

        {/* Ink Code Viewer */}
        <div className="border border-border bg-[#0B0E14] text-[#F4F6F9]">
          <div className="flex items-center justify-between border-b border-[#2B313A] px-4 py-2.5">
            <span className="truncate font-mono text-xs text-[#9AA0AC]">{activeFullUrl}</span>
            <button
              type="button"
              onClick={() => void copyWithFeedback("viewer", content)}
              className="inline-flex items-center gap-1.5 border border-[#2B313A] px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.06em] text-[#F4F6F9] transition-colors hover:border-[#5C99FF]"
            >
              {copiedId === "viewer" ? (
                <CheckIcon className="size-3.5 text-[#6BDFCA]" aria-hidden="true" />
              ) : (
                <CopyIcon className="size-3.5" aria-hidden="true" />
              )}
              <span>{copiedId === "viewer" ? "Copied" : "Copy"}</span>
            </button>
          </div>
          <pre className="max-h-[540px] overflow-auto p-4 font-mono text-[13px] leading-relaxed whitespace-pre-wrap break-words text-[#EAEDF2]">
            {loading ? "Loading..." : content}
          </pre>
        </div>
      </section>

      {/* Per-Page Markdown Browser (from /agents/index.json) */}
      {indexData && indexData.pages.length > 0 ? (
        <section className="mt-12" aria-labelledby="pages-title">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.08em] text-muted-foreground">
                SITE-WIDE MARKDOWN MIRRORS ({indexData.totalPages} ROUTES)
              </p>
              <h2
                id="pages-title"
                className="mt-1 font-[family-name:var(--font-archivo)] text-2xl font-bold text-foreground"
              >
                Browse Any Page in Agent Mode
              </h2>
            </div>
            <input
              type="search"
              value={routeFilter}
              onChange={(e) => setRouteFilter(e.target.value)}
              placeholder="Filter routes (e.g. rdma, pricing, blog, migration)..."
              aria-label="Filter Markdown routes"
              className="h-10 w-full border border-border bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-[#0062FF] focus:outline-none sm:w-80"
            />
          </div>

          <div className="mt-4 grid grid-cols-1 gap-px border border-border bg-border md:grid-cols-2 lg:grid-cols-3">
            {filteredPages.map((page) => {
              const selected = activeDocPath === page.markdownPath;
              return (
                <button
                  key={page.route}
                  type="button"
                  onClick={() => void loadDocument(page.markdownPath, "text/markdown")}
                  className={`flex flex-col items-start justify-between gap-2 bg-card p-4 text-left transition-colors hover:bg-muted/60 ${
                    selected ? "ring-2 ring-inset ring-[#0062FF]" : ""
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#014FDD] dark:text-[#5C99FF]">
                      {page.category}
                    </span>
                    <span className="font-mono text-[11px] text-muted-foreground">
                      ~{page.estimatedTokens} tok · -{page.savingsPct}%
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-foreground line-clamp-1">
                    {page.title}
                  </div>
                  <div className="font-mono text-xs text-muted-foreground break-all">
                    {page.markdownPath}
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* CLI & Content Negotiation Examples */}
      <section className="mt-12" aria-labelledby="cli-title">
        <p className="font-mono text-xs uppercase tracking-[0.08em] text-muted-foreground">
          HTTP CONTENT NEGOTIATION · RFC 9110 &amp; RFC 8288
        </p>
        <h2
          id="cli-title"
          className="mt-1 font-[family-name:var(--font-archivo)] text-2xl font-bold text-foreground"
        >
          Programmatic Access for Coding Agents &amp; Pipelines
        </h2>
        <div className="mt-4 border border-border bg-[#0B0E14] text-[#EAEDF2]">
          <div className="flex items-center justify-between border-b border-[#2B313A] px-4 py-2.5">
            <span className="font-mono text-xs text-[#9AA0AC]">bash</span>
            <button
              type="button"
              onClick={() =>
                void copyWithFeedback(
                  "cli-all",
                  [
                    'curl -H "Accept: text/markdown" https://rustfs.com/',
                    'curl -H "Accept: text/markdown" https://rustfs.com/product/rdma/',
                    "curl -s https://rustfs.com/llms.txt",
                    "curl -s https://rustfs.com/.well-known/agent-skills/index.json | jq .",
                  ].join("\n"),
                )
              }
              className="inline-flex items-center gap-1.5 border border-[#2B313A] px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.06em] text-[#F4F6F9] hover:border-[#5C99FF]"
            >
              {copiedId === "cli-all" ? "Copied" : "Copy"}
            </button>
          </div>
          <pre className="overflow-x-auto p-4 font-mono text-[13px] leading-relaxed">
{`$ curl -H "Accept: text/markdown" https://rustfs.com/
$ curl -H "Accept: text/markdown" https://rustfs.com/product/rdma/
$ curl -s https://rustfs.com/llms.txt
$ curl -s https://rustfs.com/.well-known/agent-skills/index.json | jq .`}
          </pre>
        </div>
      </section>

      {/* Protocol Discovery Directory */}
      <section className="mt-12" aria-labelledby="directory-title">
        <p className="font-mono text-xs uppercase tracking-[0.08em] text-muted-foreground">
          PROTOCOL DISCOVERY
        </p>
        <h2
          id="directory-title"
          className="mt-1 font-[family-name:var(--font-archivo)] text-2xl font-bold text-foreground"
        >
          Machine-Readable Endpoints &amp; Standards
        </h2>
        <div className="mt-4 overflow-x-auto border border-border">
          <table className="w-full border-collapse text-left text-sm">
            <thead className="border-b border-border bg-muted/50 font-mono text-[11px] uppercase tracking-[0.08em] text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Endpoint</th>
                <th className="px-4 py-3">Format</th>
                <th className="px-4 py-3">Standard</th>
                <th className="px-4 py-3">Purpose</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border bg-card">
              {DISCOVERY_ENDPOINTS.map((row) => (
                <tr key={row.endpoint}>
                  <td className="px-4 py-3 font-mono text-xs">
                    <a
                      href={row.endpoint}
                      className="text-[#014FDD] underline-offset-4 hover:underline dark:text-[#5C99FF]"
                    >
                      {row.endpoint}
                    </a>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{row.format}</td>
                  <td className="px-4 py-3 font-mono text-xs text-foreground">{row.standard}</td>
                  <td className="px-4 py-3 text-muted-foreground">{row.purpose}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Cross-Site RustFS AI Ecosystem */}
      <section className="mt-12" aria-labelledby="eco-title">
        <p className="font-mono text-xs uppercase tracking-[0.08em] text-muted-foreground">
          RUSTFS AI ECOSYSTEM
        </p>
        <h2
          id="eco-title"
          className="mt-1 font-[family-name:var(--font-archivo)] text-2xl font-bold text-foreground"
        >
          Connected Agent-Ready Properties
        </h2>
        <div className="mt-4 grid grid-cols-1 gap-px border border-border bg-border md:grid-cols-3">
          <a
            href="https://trust.rustfs.com/agent/?from=%2F"
            className="flex flex-col gap-2 bg-card p-5 transition-colors hover:bg-muted/60"
          >
            <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-muted-foreground">
              VERIFICATION PORTAL
            </span>
            <span className="font-mono text-sm font-semibold text-[#014FDD] dark:text-[#5C99FF]">
              trust.rustfs.com/agent/ →
            </span>
            <span className="text-sm text-muted-foreground">
              Live Warp benchmarks, Jepsen consistency, DST chaos, Auto-testing, and 33 fuzz targets
              in Markdown &amp; JSON.
            </span>
          </a>
          <a
            href="https://docs.rustfs.com/en"
            className="flex flex-col gap-2 bg-card p-5 transition-colors hover:bg-muted/60"
          >
            <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-muted-foreground">
              TECHNICAL MANUALS
            </span>
            <span className="font-mono text-sm font-semibold text-[#014FDD] dark:text-[#5C99FF]">
              docs.rustfs.com →
            </span>
            <span className="text-sm text-muted-foreground">
              Deployment topologies, erasure coding, S3 API, MCP server, IAM/OIDC, and rc CLI
              documentation.
            </span>
          </a>
          <a
            href="https://design.rustfs.com/en/agents/"
            className="flex flex-col gap-2 bg-card p-5 transition-colors hover:bg-muted/60"
          >
            <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-muted-foreground">
              DESIGN TOKENS
            </span>
            <span className="font-mono text-sm font-semibold text-[#014FDD] dark:text-[#5C99FF]">
              design.rustfs.com/en/agents/ →
            </span>
            <span className="text-sm text-muted-foreground">
              Official machine-readable DESIGN.md specification, color tokens, typography, and SVG
              brand guidelines.
            </span>
          </a>
        </div>
      </section>
    </main>
  );
}
