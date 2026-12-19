#!/usr/bin/env node
/**
 * Generate AI-Native & Agent-Ready artifacts for rustfs.com right after `next build`.
 *
 * Outputs (under out/):
 *   - Per-route clean Markdown mirrors: out/index.md & out/<route>/index.md
 *   - out/agents/index.json (machine-readable page directory with token estimates)
 *   - out/llms.txt & out/llms-full.txt
 *   - out/.well-known/agent-skills/{rustfs-deploy,rustfs-s3-migrate}/SKILL.md
 *   - out/.well-known/agent-skills/index.json (schemas.agentskills.io v0.2.0 + SHA-256 digests)
 *   - out/.well-known/api-catalog (RFC 9727 linkset+json)
 *   - out/.well-known/agent-card.json (A2A Agent Capability Card)
 */

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import TurndownService from "turndown";

const BASE_URL = "https://rustfs.com";
const TRUST_URL = "https://trust.rustfs.com";
const DOCS_URL = "https://docs.rustfs.com/en";
const DESIGN_AGENTS_URL = "https://design.rustfs.com/en/agents/";
const OUT_DIR = path.resolve("out");

const EXCLUDED_ROUTES = new Set([
  "/404/",
  "/_not-found/",
  "/en/",
  "/zh/",
  "/contact/",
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

function extractMainHtml(html) {
  // Prefer #main-content rendered by RootLayout; fall back to <main> or <body>.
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
    .replace(/<(header|footer|nav)\b[^>]*>[\s\S]*?<\/\1>/gi, "")
    .replace(/<(span|div|p)\b[^>]*class=["'][^"']*\bsr-only\b[^"']*["'][^>]*>[\s\S]*?<\/\1>/gi, "")
    .replace(/<\/a>\s*<a\b/gi, "</a> · <a")
    .replace(/<img\b[^>]*>/gi, "");
}

function createTurndown() {
  const td = new TurndownService({
    headingStyle: "atx",
    codeBlockStyle: "fenced",
    bulletListMarker: "-",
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
    "> RustFS is an open-source, Apache 2.0-licensed distributed object storage system written in Rust. It provides an Amazon S3-compatible API for AI, cloud-native, and self-hosted workloads, with erasure coding, S3 over RDMA, multi-protocol access (S3, WebDAV, Swift, FTP/FTPS, MCP), and self-healing.",
    "",
    "Every page on `rustfs.com` is available as clean Markdown via HTTP content negotiation (`Accept: text/markdown`) or direct `.md` mirror URLs (`https://rustfs.com/index.md`, `https://rustfs.com/<route>/index.md`). Use `/agent/?from=<route>` for the interactive Human/Agent switcher.",
    "",
    "## AI Discovery & Machine-Readable Endpoints",
    "",
    `- [Interactive Agent Mode](${BASE_URL}/agent/): Human/Agent switcher with live per-page Markdown inspector, token counts, and one-click prompt copy.`,
    `- [Full Website Corpus (llms-full.txt)](${BASE_URL}/llms-full.txt): Single-file combined Markdown of core RustFS product, download, pricing, and Knowledge Center pages.`,
    `- [Site Markdown Directory (JSON)](${BASE_URL}/agents/index.json): Complete index of ${pages.length} routes with Markdown URLs, byte sizes, and token estimates.`,
    `- [Agent Skills Index](${BASE_URL}/.well-known/agent-skills/index.json): SHA-256 verified Agent Skills (rustfs-deploy, rustfs-s3-migrate) following schemas.agentskills.io v0.2.0.`,
    `- [RFC 9727 API Catalog](${BASE_URL}/.well-known/api-catalog): Machine-readable linkset+json catalog across rustfs.com, trust.rustfs.com, and docs.rustfs.com.`,
    `- [Agent Capability Card](${BASE_URL}/.well-known/agent-card.json): Structured capability metadata for AI agents.`,
    `- [Live Docker Compose Manifest](${BASE_URL}/docker-compose.yml): Upstream RustFS Docker Compose configuration.`,
    "",
    "## Verification & Trust Center (Live Benchmarks, Jepsen, DST, Fuzz)",
    "",
    `- [RustFS Trust Center](${TRUST_URL}/): Scale-qualified up to 256 nodes × 16 drives (4,096 drives); public Jepsen, Warp benchmarks, DST chaos, Auto-testing, and 33 cargo-fuzz targets.`,
    `- [Trust Center Agent View](${TRUST_URL}/agent/): Interactive Markdown/JSON evidence reader.`,
    `- [Trust Center llms.txt](${TRUST_URL}/llms.txt): Canonical AI index for verification reports.`,
    `- [Trust Center Compact Summary JSON](${TRUST_URL}/api/v1/summary.json): Lightweight JSON snapshot of latest verified metrics.`,
    "",
    "## Documentation & Design System",
    "",
    `- [Official Documentation](${DOCS_URL}): Deployment, configuration, S3 API, MCP server, IAM/OIDC, and rc CLI guides.`,
    `- [RustFS Design System (Agents)](${DESIGN_AGENTS_URL}): Machine-readable DESIGN.md and visual tokens.`,
    `- [GitHub Repository](https://github.com/rustfs/rustfs): Source code, issues, releases, and Apache 2.0 license.`,
    "",
    "## Product (Markdown Mirrors)",
    "",
    `- [Homepage Overview](${BASE_URL}/index.md): RustFS overview, architecture highlights, and primary use cases.`,
    ...productPages.map(linkLine),
    "",
    "## Downloads & Tools (Markdown Mirrors)",
    "",
    ...downloadPages.map(linkLine),
    ...toolPages.map(linkLine),
    `- [Docker Hub](https://hub.docker.com/r/rustfs/rustfs): Official RustFS container images.`,
    "",
    "## Knowledge Center & Migration (Markdown Mirrors)",
    "",
    ...kcPages.slice(0, 12).map(linkLine),
    `- [Migrating from MinIO to RustFS](${BASE_URL}/blog/migrating-from-minio-to-rustfs-a-technical-guide/index.md): Technical guide for migrating S3 workloads from MinIO to RustFS.`,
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
    "description: Deploy and configure RustFS (Apache 2.0 Rust-native S3-compatible object storage) using Docker Compose, Kubernetes, or bare-metal Linux binaries, and connect S3 SDKs or MCP clients.",
    "---",
    "",
    "# Deploy RustFS Skill",
    "",
    "Use this skill when asked to deploy, configure, or evaluate RustFS object storage.",
    "",
    "## Quick Authoritative Sources",
    "",
    `- Docker Compose manifest: \`curl -fsSL ${BASE_URL}/docker-compose.yml -o docker-compose.yml\``,
    `- Install script: \`curl -fsSL ${BASE_URL}/install_rustfs.sh | bash\``,
    `- Download options (Markdown): \`${BASE_URL}/download/index.md\``,
    `- Erasure coding guidance (Markdown): \`${BASE_URL}/knowledge-center/erasure-coding-explained/index.md\``,
    `- Official docs: \`${DOCS_URL}\``,
    `- Public benchmarks & Jepsen verification: \`${TRUST_URL}/llms.txt\``,
    "",
    "## Architecture & Licensing Facts",
    "",
    "- License: Apache License 2.0 (100% open-source).",
    "- Implementation: Pure Rust, zero garbage-collection pauses.",
    "- Protocols: Amazon S3 API, S3 over RDMA, WebDAV, OpenStack Swift API, FTP/FTPS, and Model Context Protocol (MCP).",
    "- Scale qualification: Tested up to 256 nodes × 16 drives (4,096 drives); see `https://trust.rustfs.com/api/v1/summary.json` for latest verified CI metrics.",
    "",
  ].join("\n");

  const migrateSkill = [
    "---",
    "name: rustfs-s3-migrate",
    "description: Plan and execute zero-downtime migration from MinIO or external S3-compatible object stores to RustFS, including on-demand pull migration and rc CLI sync.",
    "---",
    "",
    "# Migrate to RustFS Skill",
    "",
    "Use this skill when helping engineers migrate buckets, IAM policies, or S3 workloads from MinIO or AWS S3-compatible stores to RustFS.",
    "",
    "## Authoritative Migration References (Markdown)",
    "",
    `- Migrating from MinIO to RustFS: \`${BASE_URL}/blog/migrating-from-minio-to-rustfs-a-technical-guide/index.md\``,
    `- On-demand external object storage migration: \`${BASE_URL}/blog/on-demand-migration-from-external-object-storage/index.md\``,
    `- Data management & migration overview: \`${BASE_URL}/product/data-management/index.md\``,
    `- RustFS vs MinIO Warp benchmarks: \`${TRUST_URL}/benchmarks/latest.md\``,
    "",
    "## Verification Checklist",
    "",
    "1. Verify bucket policies, versioning, lifecycle rules, and Object Lock requirements before cutover.",
    "2. Prefer on-demand pull migration or `rc mirror` for zero-downtime cutovers.",
    "3. Validate checksums/ETags and S3 SDK endpoints against the target RustFS cluster before retiring the legacy store.",
    "",
  ].join("\n");

  return [
    {
      name: "rustfs-deploy",
      description:
        "Deploy and configure RustFS (Apache 2.0 Rust-native S3-compatible object storage) via Docker, Kubernetes, or Linux binaries.",
      relPath: ".well-known/agent-skills/rustfs-deploy/SKILL.md",
      content: deploySkill,
    },
    {
      name: "rustfs-s3-migrate",
      description:
        "Plan and execute S3 workload migrations from MinIO or external S3-compatible object stores to RustFS.",
      relPath: ".well-known/agent-skills/rustfs-s3-migrate/SKILL.md",
      content: migrateSkill,
    },
  ];
}

export function generateAiArtifacts(outDir = OUT_DIR) {
  if (!fs.existsSync(outDir)) {
    throw new Error(`Out directory not found at ${outDir}. Run "pnpm run build" first.`);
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

    const mainFragment = stripNoiseHtml(extractMainHtml(html));
    const bodyMd = cleanMarkdown(td.turndown(mainFragment));

    const frontmatter = [
      "---",
      `title: "${yamlEscape(title)}"`,
      `description: "${yamlEscape(description)}"`,
      `canonical: "${htmlUrl}"`,
      `markdown_url: "${markdownUrl}"`,
      `agent_view: "${BASE_URL}/agent/?from=${encodeURIComponent(route)}"`,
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
    schemaVersion: "1.0",
    generatedAt,
    site: BASE_URL,
    totalPages: pages.length,
    endpoints: {
      agentView: `${BASE_URL}/agent/`,
      llmsTxt: `${BASE_URL}/llms.txt`,
      llmsFullTxt: `${BASE_URL}/llms-full.txt`,
      agentSkills: `${BASE_URL}/.well-known/agent-skills/index.json`,
      apiCatalog: `${BASE_URL}/.well-known/api-catalog`,
      agentCard: `${BASE_URL}/.well-known/agent-card.json`,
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

  // 3. out/llms-full.txt (curated core pages to keep context high-signal & token-efficient)
  const coreCategories = new Set(["home", "product", "download", "pricing", "company"]);
  const corePages = pages.filter(
    (p) =>
      coreCategories.has(p.category) ||
      p.route === "/knowledge-center/" ||
      p.route === "/knowledge-center/what-is-object-storage/" ||
      p.route === "/knowledge-center/erasure-coding-explained/" ||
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
    fullParts.push("---", "", `## ${data.title}`, `Source: ${data.htmlUrl} | Markdown: ${p.markdownUrl}`, "", data.bodyMd, "");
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

  // 6. .well-known/agent-card.json
  const agentCard = {
    name: "RustFS",
    description:
      "Open-source, Apache 2.0-licensed distributed object storage written in Rust with Amazon S3 compatibility, erasure coding, S3 over RDMA, and MCP support.",
    url: `${BASE_URL}/`,
    version: generatedAt.slice(0, 10),
    documentationUrl: DOCS_URL,
    provider: {
      organization: "RustFS",
      url: `${BASE_URL}/`,
    },
    capabilities: {
      markdownContentNegotiation: true,
      llmsTxt: `${BASE_URL}/llms.txt`,
      llmsFullTxt: `${BASE_URL}/llms-full.txt`,
      agentView: `${BASE_URL}/agent/`,
      siteMarkdownIndex: `${BASE_URL}/agents/index.json`,
      agentSkillsIndex: `${BASE_URL}/.well-known/agent-skills/index.json`,
      apiCatalog: `${BASE_URL}/.well-known/api-catalog`,
      trustCenter: `${TRUST_URL}/`,
      webMcp: true,
    },
    defaultInputModes: ["text/plain", "application/json"],
    defaultOutputModes: ["text/markdown", "application/json", "text/html"],
    skills: skills.map((s) => ({
      id: s.name,
      name: s.name,
      description: s.description,
      tags: ["rustfs", "s3", "object-storage", "rust", "apache-2.0"],
    })),
  };
  writeFileEnsureDir(
    path.join(outDir, ".well-known", "agent-card.json"),
    JSON.stringify(agentCard, null, 2) + "\n",
  );

  console.log(
    `✅ Generated AI-Native artifacts in ${outDir}: ${pages.length} Markdown mirrors, llms.txt, llms-full.txt (${Buffer.byteLength(llmsFullTxt)}B), agents/index.json, .well-known/*`,
  );

  return {
    totalPages: pages.length,
    llmsFullBytes: Buffer.byteLength(llmsFullTxt),
    skillsCount: skills.length,
  };
}

const isMainModule =
  process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isMainModule) {
  generateAiArtifacts();
}
