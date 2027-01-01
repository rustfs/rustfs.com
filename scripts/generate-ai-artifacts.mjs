#!/usr/bin/env node
/**
 * Generate AI-Native & Agent-Ready artifacts for rustfs.com right after `next build`.
 *
 * Architecture (Source & Schema First):
 *   1. Authored MDX routes (`/blog/<slug>/`, `/knowledge-center/<slug>/`) compile directly
 *      from `content/**\/index.mdx` via `gray-matter`, preserving 100% of GFM tables and code fences.
 *   2. Interactive React tool routes (`/erasure-code-calculator/`, `/rustfs-config-generator/`)
 *      emit deterministic engineering formulas and the complete `/etc/default/rustfs` env-var specification.
 *   3. Remaining static pages convert `#main-content` with a GFM `<table>` rule, breadcrumb/span
 *      de-gluing, and decorative 3D-canvas instruction filtering.
 *
 * Outputs (under out/):
 *   - Per-route clean Markdown mirrors: out/index.md & out/<route>/index.md
 *   - out/agents/index.json
 *   - out/llms.txt & out/llms-full.txt
 *   - out/.well-known/agent-skills/{rustfs-deploy,rustfs-s3-migrate}/SKILL.md
 *   - out/.well-known/agent-skills/index.json (schemas.agentskills.io v0.2.0 + SHA-256 digests)
 *   - out/.well-known/api-catalog (RFC 9727 linkset+json)
 */

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import matter from "gray-matter";
import TurndownService from "turndown";
import { dockerTrial, helmTrial } from "../lib/install-commands.ts";
import { SITE_CONFIG } from "../app.config.ts";
import { readRedirectSources } from "./redirect-sources.mjs";

const BASE_URL = SITE_CONFIG.primaryDomain;
const TRUST_URL = "https://trust.rustfs.com";
const DOCS_URL = `${SITE_CONFIG.docsDomain}/en`;
const DESIGN_AGENTS_URL = "https://design.rustfs.com/en/agents/";
const OUT_DIR = path.resolve("out");

const EXCLUDED_ROUTES = new Set([
  "/404/",
  "/_not-found/",
  ...readRedirectSources(),
  "/agent/",
]);

const CATEGORY_ORDER = [
  "home",
  "product",
  "download",
  "pricing",
  "knowledge-center",
  "tools",
  "integration",
  "blog",
  "company",
  "legal",
  "other",
];

function writeFileEnsureDir(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, "utf8");
}

function sha256Digest(content) {
  return "sha256:" + crypto.createHash("sha256").update(content, "utf8").digest("hex");
}

function decodeHtmlEntities(str) {
  if (!str) return "";
  return str
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;|&#x27;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCharCode(parseInt(h, 16)));
}

function yamlEscape(str) {
  return String(str || "")
    .replace(/\\/g, "\\\\")
    .replace(/"/g, '\\"')
    .replace(/\s+/g, " ")
    .trim();
}

function htmlHasNoindex(html) {
  const tags = html.match(/<meta\b[^>]*>/gi) ?? [];
  return tags.some(
    (tag) =>
      /\bname=["'](?:robots|googlebot)["']/i.test(tag) &&
      /\bcontent=["'][^"']*\bnoindex\b/i.test(tag),
  );
}

function extractTitle(html, route) {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (match && match[1].trim()) {
    return decodeHtmlEntities(match[1]).replace(/\s+/g, " ").trim();
  }
  return route === "/" ? "RustFS" : `RustFS — ${route.replace(/^\/|\/$/g, "")}`;
}

function extractDescription(html) {
  const tags = html.match(/<meta\b[^>]*>/gi) ?? [];
  for (const tag of tags) {
    if (/\bname=["']description["']/i.test(tag)) {
      const m = tag.match(/\bcontent=["']([^"']*)["']/i);
      if (m && m[1].trim()) {
        return decodeHtmlEntities(m[1]).replace(/\s+/g, " ").trim();
      }
    }
  }
  return "";
}

/**
 * Locate authored MDX source file for `/blog/<slug>/` or `/knowledge-center/<slug>/`.
 */
function findMdxSourceForRoute(route) {
  if (route.startsWith("/blog/") && route !== "/blog/" && !route.startsWith("/blog/tag/") && route !== "/blog/integration/") {
    const slug = route.replace(/^\/blog\//, "").replace(/\/$/, "");
    const blogDir = path.resolve("content", "blog");
    if (fs.existsSync(blogDir)) {
      const match = fs.readdirSync(blogDir).find((d) => d === slug || d.endsWith(`-${slug}`));
      if (match) {
        const mdxFile = path.join(blogDir, match, "index.mdx");
        if (fs.existsSync(mdxFile)) return mdxFile;
      }
    }
  }
  if (route.startsWith("/knowledge-center/") && route !== "/knowledge-center/") {
    const slug = route.replace(/^\/knowledge-center\//, "").replace(/\/$/, "");
    const kcDir = path.resolve("content", "knowledge-center");
    if (fs.existsSync(kcDir)) {
      const match = fs.readdirSync(kcDir).find((d) => d === slug || d.endsWith(`-${slug}`));
      if (match) {
        const mdxFile = path.join(kcDir, match, "index.mdx");
        if (fs.existsSync(mdxFile)) return mdxFile;
      }
    }
  }
  return null;
}

/**
 * Rewrite root-relative Markdown links `](/foo)` to absolute URLs outside fenced code blocks.
 */
function absolutizeMarkdownLinks(md) {
  const parts = md.split(/(```[\s\S]*?```)/g);
  return parts
    .map((chunk, idx) => {
      if (idx % 2 === 1) return chunk;
      return chunk.replace(/\]\(\/(?!\/)([^)]*)\)/g, `](${BASE_URL}/$1)`);
    })
    .join("");
}

function renderMdxSourceToMarkdown(mdxPath, fallbackTitle) {
  const raw = fs.readFileSync(mdxPath, "utf8");
  const parsed = matter(raw);
  const title = parsed.data?.title || fallbackTitle;
  const date = parsed.data?.date ? String(parsed.data.date).slice(0, 10) : null;
  const body = absolutizeMarkdownLinks(parsed.content.trim());
  const hasH1 = /^#\s+/m.test(body);
  const headerLines = [];
  if (!hasH1 && title) {
    headerLines.push(`# ${title}`, "");
  }
  if (date) {
    headerLines.push(`_Published: ${date}_`, "");
  }
  return cleanMarkdown([...headerLines, body].join("\n"));
}

/**
 * Deterministic engineering specifications for interactive React calculator/generator routes
 * so AI agents receive exact formulas and `/etc/default/rustfs` variable contracts instead of empty UI form labels.
 */
const DETERMINISTIC_TOOL_SPECS = {
  "/erasure-code-calculator/": [
    "# RustFS Erasure Code Calculator & Sizing Reference",
    "",
    "Deterministic sizing rules and formulas for planning RustFS erasure-coded clusters.",
    "",
    "## Sizing Formulas",
    "",
    "- **Total Drives**: `N_drives = servers * drives_per_server`",
    "- **Raw Capacity**: `C_raw = N_drives * drive_size_tib`",
    "- **Stripe Width**: `W = K + M` (where `K` = data shards, `M` = parity shards, `2 <= W <= 16`)",
    "- **Storage Efficiency**: `efficiency = K / (K + M)`",
    "- **Usable Capacity**: `C_usable = C_raw * (K / (K + M))`",
    "- **Per-Set Fault Tolerance**: Up to `M` concurrent drive (or failure-domain) losses per erasure set without data loss.",
    "- **Write Quorum**: Standard read quorum is `K` shards; write quorum is `K + 1` (or `K` when `M == 0`).",
    "",
    "## Production Topology Rules",
    "",
    "| Configuration | Stripe (`K + M`) | Efficiency | Drive Fault Tolerance | Production Guidance |",
    "| --- | --- | ---: | ---: | --- |",
    "| Single drive (`EC:0`) | `1 + 0` | 100.0% | 0 drives | Local testing / rehearsal only; no drive fault tolerance. |",
    "| Small 4-node cluster (`EC 4+2`) | `4 + 2` (6) | 66.7% | 2 drives / set | Entry multi-node durability layout. |",
    "| Standard 8-drive set (`EC 6+2`) | `6 + 2` (8) | 75.0% | 2 drives / set | Balanced efficiency for medium pools. |",
    "| Standard 16-drive set (`EC 12+4`) | `12 + 4` (16) | 75.0% | 4 drives / set | Recommended default for 4+ node × 4+ drive production clusters. |",
    "| High-durability 16-drive set (`EC 8+8`) | `8 + 8` (16) | 50.0% | 8 drives / set | Maximum fault tolerance for critical retention pools. |",
    "",
    "- A production multi-node, multi-drive (MNMD) cluster requires **at least 4 servers**.",
    "- `N_drives` in each pool must be divisible by the chosen stripe width `W = K + M` (`2 <= W <= 16`).",
    "- `RUSTFS_VOLUMES` must be identical across all nodes in the cluster, including endpoint order.",
    "- Configure standard parity via `RUSTFS_STORAGE_CLASS_STANDARD=EC:M` (for example `EC:4` on a 16-drive stripe yields `12 + 4`).",
  ].join("\n"),

  "/rustfs-config-generator/": [
    "# RustFS Configuration Generator (`/etc/default/rustfs` Reference)",
    "",
    "Authoritative environment variable specification for `/etc/default/rustfs` (systemd service config) and container deployments.",
    "",
    "## Security & Operational Invariants",
    "",
    "- Set file permissions on `/etc/default/rustfs` to `chmod 600` owned by `root:rustfs` or `rustfs:rustfs`.",
    "- **Never** use default `rustfsadmin` credentials in shared or production environments; generate unique high-entropy `RUSTFS_ACCESS_KEY` and `RUSTFS_SECRET_KEY` values.",
    "- Legacy `MINIO_ROOT_USER` and `MINIO_ROOT_PASSWORD` are deprecated fallbacks; always configure `RUSTFS_ACCESS_KEY` and `RUSTFS_SECRET_KEY`.",
    "- Multi-pool `RUSTFS_VOLUMES` arguments require ellipsis (`...`) expansion on every pool and identical ordering across every node.",
    "",
    "## Environment Variable Reference",
    "",
    "| Variable | Default / Example | Required | Description |",
    "| --- | --- | :---: | --- |",
    "| `RUSTFS_VOLUMES` | `/data` or `http://node-{1...4}:9000/data/disk{1...4}` | Yes | Local path or distributed pool expansion endpoints. |",
    "| `RUSTFS_ADDRESS` | `:9000` | Yes | S3 API bind address and port (also serves `/health/ready`). |",
    "| `RUSTFS_ACCESS_KEY` | _(unique >= 12 chars)_ | Yes | Root administrative S3 access key. |",
    "| `RUSTFS_SECRET_KEY` | _(unique >= 24 chars)_ | Yes | Root administrative S3 secret key. |",
    "| `RUSTFS_ADMIN_LEGACY_ON_S3` | Unset | No | Set to `false` for a separate management listener. |",
    "| `RUSTFS_CONSOLE_ENABLE` | `true` | No | Enable embedded Web Management Console (`true` / `false`). |",
    "| `RUSTFS_CONSOLE_ADDRESS` | `:9001` | No | Web Console bind address and port. |",
    "| `RUSTFS_SERVER_DOMAINS` | `s3.example.com` | No | Enables S3 virtual-hosted-style bucket requests (`<bucket>.s3.example.com`). |",
    "| `RUSTFS_STORAGE_CLASS_STANDARD` | `EC:4` | No | Standard parity count `EC:<M>` within the erasure set. |",
    "| `RUSTFS_OBS_LOGGER_LEVEL` | `error` | No | Log verbosity: `debug`, `info`, `warn`, or `error`. |",
    "| `RUSTFS_OBS_LOG_DIRECTORY` | `/var/log/rustfs` | No | Directory for persistent server logs. |",
    "| `RUSTFS_OBS_ENDPOINT` | `http://localhost:4318` | No | OpenTelemetry OTLP collector endpoint for traces/metrics/logs. |",
    "| `RUSTFS_KMS_ENABLE` | `false` | No | Enable server-side KMS key management (`true` / `false`). |",
    "| `RUSTFS_KMS_BACKEND` | `local` | No | KMS backend type: `local` or `vault`. |",
    "| `RUSTFS_KMS_KEY_DIR` | `/var/lib/rustfs/kms` | No | Key storage directory when `RUSTFS_KMS_BACKEND=local`. |",
    "| `RUSTFS_KMS_LOCAL_MASTER_KEY` | _(hex/base64 key)_ | No | Master key material for the local KMS backend. |",
    "| `RUSTFS_KMS_VAULT_ADDRESS` | `https://vault.example.com:8200` | No | HashiCorp Vault server URL when `RUSTFS_KMS_BACKEND=vault`. |",
    "| `RUSTFS_KMS_VAULT_TOKEN` | _(vault token)_ | No | Authentication token for HashiCorp Vault KMS backend. |",
    "| `RUSTFS_KMS_VAULT_MOUNT_PATH` | `transit` | No | Transit/KV mount path on HashiCorp Vault. |",
    "",
    "## Minimal Production `/etc/default/rustfs` Template",
    "",
    "```ini",
    'RUSTFS_VOLUMES="http://node-{1...4}.internal:9000/mnt/nvme{1...4}"',
    'RUSTFS_ADDRESS=":9000"',
    "RUSTFS_ADMIN_LEGACY_ON_S3=false",
    'RUSTFS_CONSOLE_ENABLE="true"',
    'RUSTFS_CONSOLE_ADDRESS=":9001"',
    'RUSTFS_ACCESS_KEY="<CHANGE_ME_UNIQUE_ACCESS_KEY>"',
    'RUSTFS_SECRET_KEY="<CHANGE_ME_UNIQUE_SECRET_KEY>"',
    'RUSTFS_STORAGE_CLASS_STANDARD="EC:4"',
    'RUSTFS_OBS_LOGGER_LEVEL="warn"',
    'RUSTFS_OBS_LOG_DIRECTORY="/var/log/rustfs"',
    "```",
  ].join("\n"),
};

function extractMainHtml(html) {
  const mainContentIdx = html.indexOf('id="main-content"');
  if (mainContentIdx !== -1) {
    const startTagClose = html.indexOf(">", mainContentIdx);
    const footerIdx = html.indexOf("<footer", startTagClose);
    if (startTagClose !== -1 && footerIdx !== -1 && footerIdx > startTagClose) {
      return html.slice(startTagClose + 1, footerIdx);
    }
  }
  const mainMatch = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i);
  if (mainMatch) return mainMatch[1];
  const bodyMatch = html.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i);
  return bodyMatch ? bodyMatch[1] : html;
}

function stripNoiseHtml(fragment) {
  return fragment
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<(script|style|noscript|template|iframe|canvas|svg|form)\b[^>]*>[\s\S]*?<\/\1>/gi, "")
    .replace(/<(header|footer|nav|aside)\b[^>]*>[\s\S]*?<\/\1>/gi, "")
    .replace(/<(span|div|p)\b[^>]*class=["'][^"']*\bsr-only\b[^"']*["'][^>]*>[\s\S]*?<\/\1>/gi, "")
    .replace(/<[^>]*\baria-hidden=["']true["'][^>]*>[\s\S]*?<\/[a-z0-9]+>/gi, "")
    // Prevent inline breadcrumb & badge gluing (`ProductS3 Over RDMA` -> `Product · S3 Over RDMA`)
    .replace(/<\/a>\s*<a\b/gi, "</a> · <a")
    .replace(/<\/span>\s*<span\b/gi, "</span> · <span")
    .replace(/<img\b[^>]*>/gi, "");
}

function createTurndown() {
  const td = new TurndownService({
    headingStyle: "atx",
    codeBlockStyle: "fenced",
    bulletListMarker: "-",
  });

  // Convert HTML `<table>` to valid GFM pipe tables instead of vertical text fragments
  td.addRule("gfmTable", {
    filter: "table",
    replacement(_content, node) {
      const rows = [];
      const trNodes = node.getElementsByTagName ? Array.from(node.getElementsByTagName("tr")) : [];
      for (const tr of trNodes) {
        const cells = [];
        const cellNodes = tr.childNodes ? Array.from(tr.childNodes) : [];
        for (const cell of cellNodes) {
          if (cell.nodeName !== "TH" && cell.nodeName !== "TD") continue;
          const cellMd = td
            .turndown(cell.innerHTML || "")
            .replace(/\s*\n+\s*/g, " ")
            .replace(/\|/g, "\\|")
            .trim();
          cells.push(cellMd || "—");
        }
        if (cells.length > 0) rows.push(cells);
      }
      if (rows.length === 0) return "";
      const colCount = Math.max(...rows.map((r) => r.length));
      const pad = (r) => {
        const copy = r.slice();
        while (copy.length < colCount) copy.push("—");
        return copy;
      };
      const header = pad(rows[0]);
      const divider = header.map(() => "---");
      const body = rows.slice(1).map(pad);
      const lines = [
        `| ${header.join(" | ")} |`,
        `| ${divider.join(" | ")} |`,
        ...body.map((r) => `| ${r.join(" | ")} |`),
      ];
      return `\n\n${lines.join("\n")}\n\n`;
    },
  });

  td.addRule("absoluteLinks", {
    filter(node) {
      return node.nodeName === "A" && Boolean(node.getAttribute("href"));
    },
    replacement(content, node) {
      const text = content.replace(/\s+/g, " ").trim();
      let href = (node.getAttribute("href") || "").trim();
      if (!href || href.startsWith("javascript:") || href.startsWith("#")) {
        return text;
      }
      if (href.startsWith("/")) {
        href = `${BASE_URL}${href}`;
      }
      if (!text) return "";
      return `[${text}](${href})`;
    },
  });
  return td;
}

function cleanMarkdown(md) {
  return md
    .replace(/\r\n/g, "\n")
    // Strip interactive 3D cube keyboard instructions from homepage hero
    .replace(/^A cube of data blocks encodes and repairs itself\.[^\n]*$/gm, "")
    .replace(/^Assembling six drives$/gm, "")
    // Fix remaining glued "Product<Title>" eyebrow prefixes on product pages
    .replace(/^Product(?=[A-Z0-9])/gm, "Product / ")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function classifyRoute(route) {
  if (route === "/") return "home";
  if (route.startsWith("/product/")) return "product";
  if (route.startsWith("/download/")) return "download";
  if (route === "/pricing/") return "pricing";
  if (route.startsWith("/knowledge-center/")) return "knowledge-center";
  if (route === "/erasure-code-calculator/" || route === "/rustfs-config-generator/" || route === "/demo/") {
    return "tools";
  }
  if (route.startsWith("/integration/")) return "integration";
  if (route.startsWith("/blog/")) return "blog";
  if (route === "/about/" || route === "/contact-us/") return "company";
  if (route === "/privacy-policy/" || route === "/cookie-policy/") return "legal";
  return "other";
}

function routeToMarkdownPath(route) {
  if (route === "/") return "/index.md";
  return `${route.replace(/\/+$/, "")}/index.md`;
}

function scanHtmlRoutes(dirPath, basePath = "") {
  const routes = [];
  for (const item of fs.readdirSync(dirPath)) {
    const fullPath = path.join(dirPath, item);
    const relPath = basePath ? `${basePath}/${item}` : item;
    const stat = fs.statSync(fullPath);
    if (stat.isDirectory()) {
      if (item === "_next" || item === "images" || item === "svgs" || item === ".well-known") {
        continue;
      }
      routes.push(...scanHtmlRoutes(fullPath, relPath));
    } else if (item === "index.html") {
      const route = basePath === "" ? "/" : `/${basePath.replace(/\\/g, "/")}/`;
      routes.push({ route, htmlPath: fullPath });
    }
  }
  return routes;
}

function buildLlmsTxt(pages) {
  const byCat = (cat) => pages.filter((p) => p.category === cat);
  const linkLine = (p) => {
    const desc = p.description ? `: ${p.description}` : "";
    return `- [${p.title}](${p.markdownUrl})${desc}`;
  };

  const productPages = byCat("product");
  const downloadPages = byCat("download");
  const toolPages = byCat("tools");
  const kcPages = byCat("knowledge-center");

  return [
    "# RustFS",
    "",
    '> RustFS is an open-source, Apache 2.0-licensed distributed object storage system written in Rust. Brand principle: "AI infrastructure, accounted for byte by byte."',
    "",
    "S3 is the primary API (`:9000`), complemented by S3 over RDMA (`cuObject` / `NIXL`), opt-in WebDAV and FTP/FTPS gateways, an optional Swift build feature, a separate MCP server (`rustfs-mcp`), S3 Tables (Preview), KV Cache Buckets (Alpha), and Hot Pool Expansion (Beta).",
    "",
    "Every page on `rustfs.com` is available as clean GFM Markdown via HTTP content negotiation (`Accept: text/markdown`) or direct `.md` mirror URLs (`https://rustfs.com/index.md`, `https://rustfs.com/<route>/index.md`).",
    "",
    "## Quick Engineering Facts for Coding Agents",
    "",
    "- **Default Ports**: S3 API `:9000`, Web Console `:9001`.",
    "- **Readiness Probe**: `GET http://<host>:9000/health/ready` (`200` ready, `503` not ready; unauthenticated on the S3 listener).",
    "- **Canonical Environment Variables**: `RUSTFS_VOLUMES`, `RUSTFS_ADDRESS`, `RUSTFS_CONSOLE_ENABLE`, `RUSTFS_CONSOLE_ADDRESS`, `RUSTFS_ACCESS_KEY`, `RUSTFS_SECRET_KEY` (never use default `rustfsadmin` in production; `MINIO_ROOT_*` is deprecated).",
    "- **Topology Invariants**: Production MNMD clusters require >= 4 servers; multi-node Docker requires `network_mode: host`; multi-pool `RUSTFS_VOLUMES` requires ellipsis (`...`) syntax and identical endpoint ordering across all nodes.",
    "- **CLI & MCP**: Administration CLI is `rc` (`/download/cli/`); MCP runs as a separate `rustfs-mcp` server process configured against an S3 endpoint (see `https://docs.rustfs.com/en/developer/mcp`). Do not use `mc admin` against RustFS.",
    "",
    "## AI Discovery & Machine-Readable Endpoints",
    "",
    `- [Interactive Agent Mode](${BASE_URL}/agent/): Human/Agent switcher with live per-page Markdown inspector, MCP configuration snippet, token counts, and one-click prompt copy.`,
    `- [Full Website Corpus (llms-full.txt)](${BASE_URL}/llms-full.txt): Single-file combined Markdown of core RustFS product, download, pricing, tool specs, and Knowledge Center pages.`,
    `- [Site Markdown Directory (JSON)](${BASE_URL}/agents/index.json): Complete index of ${pages.length} routes with Markdown URLs, byte sizes, and token estimates.`,
    `- [Agent Skills Index](${BASE_URL}/.well-known/agent-skills/index.json): SHA-256 verified Agent Skills (\`rustfs-deploy\`, \`rustfs-s3-migrate\`) following schemas.agentskills.io v0.2.0.`,
    `- [RFC 9727 API Catalog](${BASE_URL}/.well-known/api-catalog): Machine-readable linkset+json catalog across rustfs.com, trust.rustfs.com, and docs.rustfs.com.`,
    `- [Live Docker Compose Manifest](${BASE_URL}/docker-compose.yml): Upstream RustFS Docker Compose configuration.`,
    "",
    "## Verification & Trust Center (Live Benchmarks, Jepsen, DST, Fuzz)",
    "",
    `- [RustFS Trust Center](${TRUST_URL}/): Check each run's build, hardware and workload. Scale qualification and benchmark throughput are separate measurements.`,
    `- [Trust Center Agent View](${TRUST_URL}/agent/): Read and copy the evidence index and JSON summary.`,
    `- [Evidence index](${TRUST_URL}/llms.txt): Find the original benchmark, test and release records.`,
    `- [Verification summary](${TRUST_URL}/api/v1/summary.json): Latest nightly benchmark and per-track daily results. Check the date and ID of each source.`,
    `- [Benchmark records](${TRUST_URL}/reports.json): Raw benchmark records including the reference configuration.`,
    `- [Verification records](${TRUST_URL}/test-results.json): Test runs and evidence.`,
    "",
    "## Documentation & Design System",
    "",
    `- [Official Documentation](${DOCS_URL}): Deployment, configuration, S3 API, MCP server, IAM/OIDC, and rc CLI guides.`,
    `- [RustFS Design System (Agents)](${DESIGN_AGENTS_URL}): Machine-readable DESIGN.md and visual tokens.`,
    "- [GitHub Repository](https://github.com/rustfs/rustfs): Source code, issues, releases, and Apache 2.0 license.",
    "",
    "## Product (Markdown Mirrors)",
    "",
    `- [Homepage Overview](${BASE_URL}/index.md): RustFS overview, architecture highlights, and primary use cases.`,
    ...productPages.map(linkLine),
    "",
    "## Downloads & Engineering Tools (Markdown Mirrors)",
    "",
    ...downloadPages.map(linkLine),
    ...toolPages.map(linkLine),
    "- [Docker Hub](https://hub.docker.com/r/rustfs/rustfs): Official RustFS container images.",
    "",
    "## Knowledge Center & Migration (Lossless GFM Markdown)",
    "",
    ...kcPages.slice(0, 12).map(linkLine),
    `- [MinIO alternative checklist](${BASE_URL}/compare/minio/index.md): Compare self-hosted S3 requirements, operating costs and migration options.`,
    `- [Migration decision table](${DOCS_URL}/reference/minio-migration): Confirm the source version, target build, layout and recovery path.`,
    `- [S3 compatibility matrix](${DOCS_URL}/reference/s3-compatibility): Tested and excluded behavior by version.`,
    `- [Migrating from MinIO to RustFS](${BASE_URL}/blog/migrating-from-minio-to-rustfs-a-technical-guide/index.md): Verified S3 object copy procedure onto a RustFS 1.0 deployment.`,
    `- [On-demand Migration](${BASE_URL}/blog/on-demand-migration-from-external-object-storage/index.md): Pull objects transparently from external S3-compatible object storage into RustFS.`,
    "",
    "## Pricing, Integrations & Company",
    "",
    `- [Pricing & Enterprise Support](${BASE_URL}/pricing/index.md): Apache 2.0 open-source licensing and enterprise support options.`,
    `- [Integrations Directory](${BASE_URL}/integration/index.md): Guides for AI/ML, DevOps, backup, big data, and reverse proxy integrations.`,
    `- [Blog](${BASE_URL}/blog/index.md): Engineering articles, release notes, and migration guides.`,
    `- [About RustFS](${BASE_URL}/about/index.md): Project background, values, and milestones.`,
    `- [Contact](${BASE_URL}/contact-us/index.md): Contact the RustFS team.`,
    "",
    "## Optional",
    "",
    `- [Privacy Policy](${BASE_URL}/privacy-policy/index.md): Website privacy policy.`,
    `- [Cookie Policy](${BASE_URL}/cookie-policy/index.md): Website cookie policy.`,
    "",
  ].join("\n");
}

function buildAgentSkills() {
  const deploySkill = [
    "---",
    "name: rustfs-deploy",
    "description: Deploy, configure, and verify RustFS (Apache 2.0 Rust-native S3-compatible distributed object storage) via Docker Compose, Linux systemd installer, or Kubernetes, and connect S3 SDKs, rc CLI, or rustfs-mcp.",
    "---",
    "",
    "# Deploy & Configure RustFS Skill",
    "",
    "Use this skill when generating deployment configs, systemd `/etc/default/rustfs` files, Docker Compose manifests, health checks, or MCP/S3 client connections for RustFS.",
    "",
    "## Authoritative References (Markdown)",
    "",
    `- Docker Compose manifest: \`curl -fsSL ${BASE_URL}/docker-compose.yml -o docker-compose.yml\``,
    `- Linux systemd installer (requires root/sudo): \`curl -O ${BASE_URL}/install_rustfs.sh && sudo bash install_rustfs.sh\``,
    `- Server & CLI downloads: \`${BASE_URL}/download/index.md\` and \`${BASE_URL}/download/cli/index.md\``,
    `- Environment variable spec (\`/etc/default/rustfs\`): \`${BASE_URL}/rustfs-config-generator/index.md\``,
    `- Erasure coding sizing formulas: \`${BASE_URL}/erasure-code-calculator/index.md\``,
    `- Official documentation: \`${DOCS_URL}\``,
    `- Verification runs: \`${TRUST_URL}/test-results.json\``,
    "",
    "## Non-Negotiable Engineering Rules (Prevent Config Hallucinations)",
    "",
    "1. **Ports & Readiness Probe**: Default S3 API listener is `:9000`; Web Console is `:9001`. Unauthenticated readiness probe is `GET http://<host>:9000/health/ready` (`200` ready, `503` not ready).",
    "2. **Credentials**: Always set unique `RUSTFS_ACCESS_KEY` and `RUSTFS_SECRET_KEY` (never leave image default `rustfsadmin` in production; `MINIO_ROOT_USER` / `MINIO_ROOT_PASSWORD` are deprecated fallbacks).",
    "3. **Topology & Networking**:",
    "   - Single-drive `RUSTFS_VOLUMES=/data` uses `EC:0` (no drive fault tolerance; testing only).",
    "   - Production multi-node, multi-drive (MNMD) deployments require at least 4 servers with identical `RUSTFS_VOLUMES` endpoint ordering on every node.",
    "   - Multi-pool deployments require ellipsis (`...`) syntax on every pool argument and at least 2 drives per pool.",
    "   - Multi-node Docker deployments require `network_mode: host` (Docker default bridge network is unsupported for multi-node peer discovery).",
    "4. **Protocol & Feature Maturity Matrix**:",
    "   - **S3 API**: Primary storage API on `:9000`.",
    "   - **S3 over RDMA**: Direct large-object data path (`cuObject` and `NIXL` transports) with S3 control/auth.",
    "   - **WebDAV & FTP/FTPS**: Built-in opt-in gateways (disabled unless explicitly configured).",
    "   - **OpenStack Swift API**: Optional compile-time build feature.",
    "   - **MCP**: Separate `rustfs-mcp` server process configured with S3 endpoint and credentials (`https://docs.rustfs.com/en/developer/mcp`) — not a port on the storage server.",
    "   - **Preview / Beta / Alpha**: Always label `S3 Tables (Preview)`, `Hot Pool Expansion (Beta)`, and `KV Cache Buckets (Alpha)` accurately.",
    "",
  ].join("\n");

  const migrateSkill = [
    "---",
    "name: rustfs-s3-migrate",
    "description: Migrate S3 buckets and objects from MinIO or external S3-compatible object storage onto a new RustFS 1.0 deployment using verified S3 copy workflows or on-demand pull migration.",
    "---",
    "",
    "# Migrate to RustFS Skill",
    "",
    "Use this skill when planning or scripting S3 data migrations from MinIO or third-party S3-compatible storage onto a separate RustFS deployment.",
    "",
    "## Authoritative Migration Guides (Lossless GFM Markdown)",
    "",
    `- Migrating from MinIO to RustFS (S3 copy example for 1.0): \`${BASE_URL}/blog/migrating-from-minio-to-rustfs-a-technical-guide/index.md\``,
    `- On-demand pull migration from external object storage: \`${BASE_URL}/blog/on-demand-migration-from-external-object-storage/index.md\``,
    `- Data management & migration overview: \`${BASE_URL}/product/data-management/index.md\``,
    `- Warp benchmark records (check the build, environment and run provenance before comparing results): \`${TRUST_URL}/reports.json\``,
    "",
    "## Critical Safety Guardrails",
    "",
    "1. **Check migration scope first**: Read the [version and build matrix](https://docs.rustfs.com/en/reference/minio-migration). This S3 copy workflow uses fresh target volumes. Never assume S3 compatibility implies disk compatibility or reuse the only copy of a MinIO data directory.",
    "2. **Do Not Promise Zero Downtime**: The standard S3 copy procedure does not promise zero downtime or copy historical object version stacks automatically. Before the final sync pass, **stop application writers** and let in-flight multipart uploads complete or abort.",
    "3. **Correct Client Commands**:",
    "   - Use `mc` strictly as an S3 data-plane client (`mc alias set`, `mc ls`, `mc mirror --dry-run`, `mc mirror --overwrite`, `mc diff`, `mc stat`), or use `aws s3` with `--endpoint-url`.",
    "   - **Never** pass `--remove` to `mc mirror` during migration, and **never** use `mc admin` against RustFS (use RustFS `rc` CLI or Console for RustFS administration).",
    "   - Bucket policies, IAM users, lifecycle rules, and replication rules are not copied by `mc mirror`; recreate and verify them explicitly before client cutover.",
    "",
  ].join("\n");

  return [
    {
      name: "rustfs-deploy",
      description:
        "Deploy, configure, and verify RustFS (Apache 2.0 Rust-native S3-compatible object storage) via Docker, Linux systemd, or Kubernetes.",
      relPath: ".well-known/agent-skills/rustfs-deploy/SKILL.md",
      content: deploySkill,
    },
    {
      name: "rustfs-s3-migrate",
      description:
        "Migrate S3 workloads from MinIO or external S3-compatible object stores onto a new RustFS 1.0+ deployment safely.",
      relPath: ".well-known/agent-skills/rustfs-s3-migrate/SKILL.md",
      content: migrateSkill,
    },
  ];
}

export function generateAiArtifacts(outDir = OUT_DIR) {
  if (!fs.existsSync(outDir)) {
    throw new Error(`Out directory not found at ${outDir}. Run "pnpm run build" first.`);
  }

  // Remove stale agent-card.json if present from an earlier build
  const staleCard = path.join(outDir, ".well-known", "agent-card.json");
  if (fs.existsSync(staleCard)) {
    fs.unlinkSync(staleCard);
  }

  const td = createTurndown();
  const discovered = scanHtmlRoutes(outDir);
  const pages = [];
  const markdownByRoute = new Map();
  const generatedAt = new Date().toISOString();

  for (const { route, htmlPath } of discovered) {
    if (EXCLUDED_ROUTES.has(route)) continue;
    const html = fs.readFileSync(htmlPath, "utf8");
    if (htmlHasNoindex(html)) continue;

    const title = extractTitle(html, route);
    const description = extractDescription(html);
    const category = classifyRoute(route);
    const markdownPath = routeToMarkdownPath(route);
    const htmlUrl = `${BASE_URL}${route}`;
    const markdownUrl = `${BASE_URL}${markdownPath}`;

    let bodyMd = "";
    let sourceKind = "html-gfm";
    const mdxSource = findMdxSourceForRoute(route);

    if (mdxSource) {
      bodyMd = renderMdxSourceToMarkdown(mdxSource, title);
      sourceKind = "mdx-source";
    } else if (DETERMINISTIC_TOOL_SPECS[route]) {
      bodyMd = DETERMINISTIC_TOOL_SPECS[route];
      sourceKind = "deterministic-spec";
    } else {
      const mainFragment = stripNoiseHtml(extractMainHtml(html));
      bodyMd = cleanMarkdown(td.turndown(mainFragment));
    }

    if (route === "/download/" || route === "/download/server/") {
      bodyMd += [
        "", "", "## Local Docker trial", "",
        "Use a fresh test volume. Pin a release and configure credentials for any persistent deployment.",
        "", "```sh", ...dockerTrial, "curl -f http://127.0.0.1:9000/health/ready", "```", "",
        "Wait for HTTP 200, then upload and download a test object in the Console on port 9001 and compare its contents.",
        "", "## Kubernetes with Helm", "",
        "Check persistence and storage class settings in a test cluster first.",
        "", "```sh", ...helmTrial, "kubectl get pods -n rustfs", "```", "",
        "Wait for the RustFS pods to become Ready and verify a write and read via the S3 endpoint.",
        "", `[Docker](${DOCS_URL}/installation/container/docker) · [Kubernetes](${DOCS_URL}/installation/cloud-native) · [S3 compatibility](${DOCS_URL}/reference/s3-compatibility) · [MinIO migration requirements](${DOCS_URL}/reference/minio-migration)`,
      ].join("\n");
    }

    const frontmatter = [
      "---",
      `title: "${yamlEscape(title)}"`,
      `description: "${yamlEscape(description)}"`,
      `canonical: "${htmlUrl}"`,
      `markdown_url: "${markdownUrl}"`,
      `agent_view: "${BASE_URL}/agent/?from=${encodeURIComponent(route)}"`,
      `source_mode: "${sourceKind}"`,
      'site: "RustFS"',
      'license: "Apache-2.0"',
      "---",
      "",
    ].join("\n");

    const fullMd = `${frontmatter}${bodyMd || `# ${title}`}\n`;
    const targetMdFile = path.join(outDir, markdownPath.replace(/^\//, ""));
    writeFileEnsureDir(targetMdFile, fullMd);

    const htmlBytes = Buffer.byteLength(html, "utf8");
    const markdownBytes = Buffer.byteLength(fullMd, "utf8");
    const estimatedTokens = Math.max(1, Math.ceil(markdownBytes / 4));
    const savingsPct =
      htmlBytes > 0 ? Math.max(0, Math.round(((htmlBytes - markdownBytes) / htmlBytes) * 100)) : 0;

    pages.push({
      route,
      title,
      description,
      category,
      sourceMode: sourceKind,
      htmlUrl,
      markdownPath,
      markdownUrl,
      htmlBytes,
      markdownBytes,
      estimatedTokens,
      savingsPct,
    });
    markdownByRoute.set(route, { title, htmlUrl, bodyMd });
  }

  pages.sort((a, b) => {
    const ca = CATEGORY_ORDER.indexOf(a.category);
    const cb = CATEGORY_ORDER.indexOf(b.category);
    if (ca !== cb) return ca - cb;
    return a.route.localeCompare(b.route);
  });

  // 1. out/agents/index.json
  const indexPayload = {
    schemaVersion: "1.1",
    generatedAt,
    site: BASE_URL,
    totalPages: pages.length,
    endpoints: {
      agentView: `${BASE_URL}/agent/`,
      llmsTxt: `${BASE_URL}/llms.txt`,
      llmsFullTxt: `${BASE_URL}/llms-full.txt`,
      agentSkills: `${BASE_URL}/.well-known/agent-skills/index.json`,
      apiCatalog: `${BASE_URL}/.well-known/api-catalog`,
      trustCenter: `${TRUST_URL}/`,
    },
    pages,
  };
  writeFileEnsureDir(
    path.join(outDir, "agents", "index.json"),
    JSON.stringify(indexPayload, null, 2) + "\n",
  );

  // 2. out/llms.txt
  const llmsTxt = buildLlmsTxt(pages);
  writeFileEnsureDir(path.join(outDir, "llms.txt"), llmsTxt);

  // 3. out/llms-full.txt (includes deterministic calculator & config generator specs + core pages)
  const coreCategories = new Set(["home", "product", "download", "pricing", "tools", "company"]);
  const corePages = pages.filter(
    (p) =>
      coreCategories.has(p.category) ||
      p.route === "/compare/minio/" ||
      p.route.startsWith("/knowledge-center/") ||
      p.route === "/blog/migrating-from-minio-to-rustfs-a-technical-guide/" ||
      p.route === "/blog/on-demand-migration-from-external-object-storage/",
  );

  const fullParts = [
    "# RustFS — Full Technical & Product Corpus (llms-full.txt)",
    "",
    `Source: ${BASE_URL} | License: Apache-2.0 | Trust Portal: ${TRUST_URL} | Docs: ${DOCS_URL}`,
    `Total Indexed Site Routes: ${pages.length} (see ${BASE_URL}/agents/index.json for every Markdown mirror)`,
    "",
  ];
  for (const p of corePages) {
    const data = markdownByRoute.get(p.route);
    if (!data || !data.bodyMd) continue;
    fullParts.push(
      "---",
      "",
      `## ${data.title}`,
      `Source: ${data.htmlUrl} | Markdown: ${p.markdownUrl}`,
      "",
      data.bodyMd,
      "",
    );
  }
  const llmsFullTxt = fullParts.join("\n");
  writeFileEnsureDir(path.join(outDir, "llms-full.txt"), llmsFullTxt);

  // 4. .well-known/agent-skills/index.json + SKILL.md files (with SHA-256 digests)
  const skills = buildAgentSkills();
  for (const skill of skills) {
    writeFileEnsureDir(path.join(outDir, skill.relPath), skill.content);
  }
  const skillsIndex = {
    $schema: "https://schemas.agentskills.io/discovery/0.2.0/schema.json",
    skills: skills.map((skill) => ({
      name: skill.name,
      type: "skill-md",
      description: skill.description,
      url: `${BASE_URL}/${skill.relPath}`,
      digest: sha256Digest(skill.content),
    })),
  };
  writeFileEnsureDir(
    path.join(outDir, ".well-known", "agent-skills", "index.json"),
    JSON.stringify(skillsIndex, null, 2) + "\n",
  );

  // 5. .well-known/api-catalog (RFC 9727 linkset+json)
  const apiCatalog = {
    linkset: [
      {
        anchor: `${BASE_URL}/`,
        "service-doc": [
          { href: `${BASE_URL}/llms.txt`, type: "text/markdown" },
          { href: `${BASE_URL}/agent/`, type: "text/html" },
          { href: DOCS_URL, type: "text/html" },
        ],
        describedby: [
          { href: `${BASE_URL}/index.md`, type: "text/markdown" },
          { href: `${BASE_URL}/agents/index.json`, type: "application/json" },
        ],
      },
      {
        anchor: `${TRUST_URL}/api/v1/summary.json`,
        "service-doc": [
          { href: `${TRUST_URL}/llms.txt`, type: "text/markdown" },
          { href: `${TRUST_URL}/agent/`, type: "text/html" },
          { href: `${TRUST_URL}/`, type: "text/html" },
        ],
        describedby: [
          { href: `${TRUST_URL}/test-results.json`, type: "application/json" },
          { href: `${TRUST_URL}/reports.json`, type: "application/json" },
        ],
      },
      {
        anchor: `${BASE_URL}/docker-compose.yml`,
        "service-doc": [{ href: `${BASE_URL}/download/index.md`, type: "text/markdown" }],
      },
    ],
  };
  writeFileEnsureDir(
    path.join(outDir, ".well-known", "api-catalog"),
    JSON.stringify(apiCatalog, null, 2) + "\n",
  );

  const mdxCount = pages.filter((p) => p.sourceMode === "mdx-source").length;
  const specCount = pages.filter((p) => p.sourceMode === "deterministic-spec").length;
  console.log(
    `✅ Generated AI-Native artifacts in ${outDir}: ${pages.length} Markdown mirrors (${mdxCount} lossless MDX, ${specCount} deterministic specs), llms.txt, llms-full.txt (${Buffer.byteLength(llmsFullTxt)}B), agents/index.json, .well-known/*`,
  );

  return {
    totalPages: pages.length,
    mdxCount,
    specCount,
    llmsFullBytes: Buffer.byteLength(llmsFullTxt),
    skillsCount: skills.length,
  };
}

const isMainModule =
  process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isMainModule) {
  generateAiArtifacts();
}
