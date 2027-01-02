import { sitePath } from "../../../lib/agent-path.ts";
import { handleRcConsoleRequest } from "./rc-console.ts";

const FETCH_TIMEOUT_MS = 10_000;
const FETCH_ATTEMPTS = 3;

export const DOCKER_COMPOSE_PATH = "/docker-compose.yml";
export const DOCKER_COMPOSE_UPSTREAM =
  "https://raw.githubusercontent.com/rustfs/rustfs/main/docker-compose.yml";

export const CONTENT_SIGNAL = "ai-train=yes, search=yes, ai-input=yes";

export const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
  "Access-Control-Allow-Headers": "Accept, Content-Type",
  "Access-Control-Expose-Headers":
    "Content-Type, Content-Signal, Content-Location, Link, Vary, x-markdown-tokens",
};

const RESPONSE_HEADERS = {
  "Cache-Control": "public, max-age=300, stale-while-revalidate=3600",
  "Content-Disposition": 'inline; filename="docker-compose.yml"',
  "Content-Type": "text/yaml; charset=utf-8",
  "X-Content-Type-Options": "nosniff",
};

export interface SiteEnv {
  ASSETS: {
    fetch(request: Request): Promise<Response>;
  };
  RC_RUNNER_URL?: string;
}

type FetchImpl = (
  input: string,
  init?: RequestInit,
) => Promise<Response>;

async function fetchUpstream(
  method: "GET" | "HEAD",
  fetchImpl: FetchImpl,
): Promise<Response> {
  let lastError: unknown;

  for (let attempt = 1; attempt <= FETCH_ATTEMPTS; attempt += 1) {
    try {
      const response = await fetchImpl(DOCKER_COMPOSE_UPSTREAM, {
        method,
        headers: {
          Accept: "text/yaml, text/plain;q=0.9, */*;q=0.8",
          "User-Agent": "rustfs.com-docker-compose-proxy",
        },
        redirect: "follow",
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      });

      if (response.ok) {
        return response;
      }

      await response.body?.cancel();
      lastError = new Error(`Upstream returned HTTP ${response.status}`);
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError instanceof Error ? lastError : new Error("Upstream request failed");
}

export async function proxyDockerCompose(
  request: Request,
  fetchImpl: FetchImpl = (input, init) => globalThis.fetch(input, init),
): Promise<Response> {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response("Method Not Allowed\n", {
      status: 405,
      headers: { Allow: "GET, HEAD" },
    });
  }

  try {
    const upstream = await fetchUpstream(request.method, fetchImpl);
    const headers = new Headers(RESPONSE_HEADERS);
    applyCors(headers);
    const etag = upstream.headers.get("ETag");
    const lastModified = upstream.headers.get("Last-Modified");

    if (etag) {
      headers.set("ETag", etag);
    }
    if (lastModified) {
      headers.set("Last-Modified", lastModified);
    }

    if (request.method === "HEAD") {
      await upstream.body?.cancel();
      return new Response(null, { status: 200, headers });
    }

    return new Response(upstream.body, { status: 200, headers });
  } catch (error) {
    console.error(JSON.stringify({
      event: "docker_compose_proxy_failed",
      error: error instanceof Error ? error.message : String(error),
    }));

    return new Response("Failed to fetch docker-compose.yml\n", {
      status: 502,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }
}

// Keep these in sync with public/_redirects. Static export cannot emit
// Next.js redirects, so Cloudflare serves the same rules from _redirects
// before this worker runs. The worker covers requests that miss an asset.
export const PERMANENT_REDIRECTS: Record<string, string> = {
  "/en": "https://rustfs.com/",
  "/en/": "https://rustfs.com/",
  "/zh": "https://rustfs.com.cn/",
  "/zh/": "https://rustfs.com.cn/",
  "/contact": "/contact-us/",
  "/contact/": "/contact-us/",
  "/product/site-replication": "/product/replication/",
  "/product/site-replication/": "/product/replication/",
  "/product/replication": "/product/replication/",
  "/about": "/about/",
  "/agent": "/agent/",
  "/blog": "/blog/",
  "/downloads": "/download/",
  "/downloads/": "/download/",
  "/blog/announcing-rustfs-1.0.0-ga": "/blog/announcing-rustfs-1-0-0-ga/",
  "/blog/announcing-rustfs-1.0.0-ga/": "/blog/announcing-rustfs-1-0-0-ga/",
  "/tags/helm": "/blog/tag/helm/",
  "/tags/helm/": "/blog/tag/helm/",
  "/tags/integrations": "/blog/integration/",
  "/tags/integrations/": "/blog/integration/",
  "/topics/integrations": "/blog/integration/",
  "/topics/integrations/": "/blog/integration/",
  "/contact-us": "/contact-us/",
  "/cookie-policy": "/cookie-policy/",
  "/demo": "/demo/",
  "/download": "/download/",
  "/download/cli": "/download/cli/",
  "/download/server": "/download/server/",
  "/erasure-code-calculator": "/erasure-code-calculator/",
  "/integration": "/integration/",
  "/knowledge-center": "/knowledge-center/",
  "/pricing": "/pricing/",
  "/privacy-policy": "/privacy-policy/",
  "/product/data-management": "/product/data-management/",
  "/product/high-availability-scale": "/product/data-resilience/",
  "/product/high-availability-scale/": "/product/data-resilience/",
  "/product/high-availability-scale/index.html": "/product/data-resilience/",
  "/product/high-availability-scale.md": "/product/data-resilience/index.md",
  "/product/high-availability-scale/index.md": "/product/data-resilience/index.md",
  "/product/multiple-protocol-access": "/product/multiple-protocol-access/",
  "/product/operational-observability": "/product/operational-observability/",
  "/product/rdma": "/product/rdma/",
  "/product/security-compliance": "/product/security-compliance/",
  "/rustfs-config-generator": "/rustfs-config-generator/",
};

export function permanentRedirect(pathname: string, requestUrl: string): Response | null {
  const target = PERMANENT_REDIRECTS[pathname];
  if (!target) {
    return null;
  }

  const incoming = new URL(requestUrl);
  const resolved = new URL(target, incoming.hostname === "blog.rustfs.com" ? "https://rustfs.com" : requestUrl);
  if (incoming.search && !resolved.search) {
    resolved.search = incoming.search;
  }

  return new Response(null, {
    status: 301,
    headers: {
      Location: resolved.toString(),
    },
  });
}

function parseQuality(accept: string | null, targetTypes: string[]): number {
  if (!accept) return 0;
  let best = 0;
  for (const rawPart of accept.split(",")) {
    const part = rawPart.trim();
    if (!part) continue;
    const [media, ...params] = part.split(";").map((s) => s.trim().toLowerCase());
    if (!targetTypes.includes(media)) continue;
    let q = 1;
    for (const p of params) {
      if (p.startsWith("q=")) {
        const parsed = parseFloat(p.slice(2));
        if (Number.isFinite(parsed)) q = parsed;
      }
    }
    if (q > best) best = q;
  }
  return best;
}

export function prefersMarkdown(acceptHeader: string | null): boolean {
  if (!acceptHeader) return false;
  const mdQ = parseQuality(acceptHeader, ["text/markdown", "text/x-markdown"]);
  if (mdQ <= 0) return false;
  const htmlQ = parseQuality(acceptHeader, ["text/html"]);
  return mdQ >= htmlQ;
}

export function resolveMarkdownAssetPath(pathname: string, origin: string): string | null {
  if (!sitePath(pathname, origin)) return null;
  if (pathname === "/" || pathname === "/index.html") {
    return "/index.md";
  }
  if (pathname === "/agent" || pathname === "/agent/") {
    return "/llms.txt";
  }
  if (pathname.endsWith(".md")) {
    if (pathname === "/index.md" || pathname.endsWith("/index.md")) {
      return pathname;
    }
    // Map `/pricing.md` -> `/pricing/index.md`
    const stem = pathname.slice(0, -3).replace(/\/+$/, "");
    return sitePath(`${stem}/index.md`, origin);
  }
  // Ignore asset-like paths with extensions (e.g., .js, .css, .png, .xml, .json, .txt)
  const lastSegment = pathname.split("/").pop() || "";
  if (lastSegment.includes(".")) {
    return null;
  }
  const normalized = pathname.replace(/\/+$/, "");
  return `${normalized}/index.md`;
}

function buildDiscoveryLinkHeader(pathname: string, mdAlternate: string | null): string {
  const fromParam = encodeURIComponent(
    pathname === "/" ? "/" : pathname.endsWith("/") ? pathname : `${pathname}/`,
  );
  return [
    "</llms.txt>; rel=\"describedby\"; type=\"text/markdown\"",
    `<${mdAlternate ?? "/index.md"}>; rel="alternate"; type="text/markdown"`,
    "</.well-known/api-catalog>; rel=\"api-catalog\"",
    "</.well-known/agent-skills/index.json>; rel=\"https://agentskills.io/rel/index\"",
    `</agent/?from=${fromParam}>; rel="alternate"; type="text/html"; title="Agent View"`,
  ].join(", ");
}

function applyCors(headers: Headers): void {
  for (const [key, value] of Object.entries(CORS_HEADERS)) {
    headers.set(key, value);
  }
}

function isMachinePath(pathname: string): boolean {
  return (
    pathname === "/llms.txt" ||
    pathname === "/llms-full.txt" ||
    pathname.endsWith(".md") ||
    pathname.startsWith("/agents/") ||
    pathname.startsWith("/.well-known/")
  );
}

async function decorateMarkdownResponse(
  assetResponse: Response,
  canonicalPath: string,
  linkHeader: string,
  head: boolean,
): Promise<Response> {
  const body = await assetResponse.arrayBuffer();
  const headers = new Headers(assetResponse.headers);
  headers.set("Content-Type", "text/markdown; charset=utf-8");
  headers.set("Vary", "Accept");
  headers.set("Content-Signal", CONTENT_SIGNAL);
  headers.set("Content-Location", canonicalPath);
  headers.set("x-markdown-tokens", String(Math.max(1, Math.ceil(body.byteLength / 4))));
  headers.set("Link", linkHeader);
  applyCors(headers);
  return new Response(head ? null : body, { status: assetResponse.status, headers });
}

function preventBeaconInjection(headers: Headers) {
  const policy = headers.get("Cache-Control") || "public, max-age=0, must-revalidate";
  if (!/(?:^|,)\s*no-transform\s*(?:,|$)/i.test(policy)) {
    headers.set("Cache-Control", policy + ", no-transform");
  }
}

const handler = {
  async fetch(request: Request, env: SiteEnv): Promise<Response> {
    const url = new URL(request.url);
    if (!sitePath(url.pathname, url.origin)) {
      if (isMachinePath(url.pathname) || prefersMarkdown(request.headers.get("Accept"))) {
        return new Response(null, { status: 400 });
      }
      return env.ASSETS.fetch(request);
    }

    if (request.method === "OPTIONS" && isMachinePath(url.pathname)) {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const redirect = permanentRedirect(url.pathname, request.url);
    if (redirect) {
      return redirect;
    }

    const rcConsole = await handleRcConsoleRequest(request, env);
    if (rcConsole) {
      const response = new Response(rcConsole.body, rcConsole);
      response.headers.set("X-Robots-Tag", "noindex");
      return response;
    }

    if (url.pathname === DOCKER_COMPOSE_PATH) {
      return proxyDockerCompose(request);
    }

    // RFC 9727 API Catalog MIME type + CORS
    if (url.pathname === "/.well-known/api-catalog") {
      const asset = await env.ASSETS.fetch(request);
      if (!asset.ok) return asset;
      const headers = new Headers(asset.headers);
      headers.set(
        "Content-Type",
        'application/linkset+json; profile="https://www.rfc-editor.org/info/rfc9727"',
      );
      headers.set("Content-Signal", CONTENT_SIGNAL);
      applyCors(headers);
      return new Response(asset.body, { status: asset.status, headers });
    }

    const mdPath = resolveMarkdownAssetPath(url.pathname, url.origin);
    const linkHeader = buildDiscoveryLinkHeader(url.pathname, mdPath);
    // HEAD needs the same byte-based token estimate as GET, even without Content-Length.
    const head = request.method === "HEAD";
    const assetMethod = head ? "GET" : request.method;

    if ((head || request.method === "GET") && /^\/(?:404|_not-found)(?:\.html|\/(?:index\.html)?)?$/.test(url.pathname)) {
      const page = await env.ASSETS.fetch(new Request(new URL("/404/", url), { method: request.method }));
      if (!page.ok && page.status !== 404) return page;
      const headers = new Headers(page.headers);
      headers.delete("Link");
      headers.set("X-Robots-Tag", "noindex");
      return new Response(head ? null : page.body, { status: 404, headers });
    }

    // Direct llms*.txt or .md requests (including shorthand `/pricing.md` -> `/pricing/index.md`)
    if (
      url.pathname === "/llms.txt" ||
      url.pathname === "/llms-full.txt" ||
      url.pathname.endsWith(".md")
    ) {
      let asset = await env.ASSETS.fetch(head ? new Request(request, { method: "GET" }) : request);
      let canonicalPath = url.pathname;
      if (!asset.ok && url.pathname.endsWith(".md")) {
        if (mdPath && mdPath !== url.pathname) {
          const mappedUrl = new URL(mdPath, url.origin);
          const fallback = await env.ASSETS.fetch(
            new Request(mappedUrl.toString(), { method: assetMethod }),
          );
          if (fallback.ok) {
            asset = fallback;
            canonicalPath = mdPath;
          }
        }
      }
      if (!asset.ok) return head ? new Response(null, asset) : asset;
      return decorateMarkdownResponse(asset, canonicalPath, linkHeader, head);
    }

    // RFC 9110 Content Negotiation (`Accept: text/markdown` or `text/x-markdown`)
    if (
      (request.method === "GET" || request.method === "HEAD") &&
      prefersMarkdown(request.headers.get("Accept"))
    ) {
      if (mdPath) {
        const mdUrl = new URL(mdPath, url.origin);
        const mdResp = await env.ASSETS.fetch(
          new Request(mdUrl.toString(), { method: assetMethod }),
        );
        if (mdResp.ok) {
          return decorateMarkdownResponse(mdResp, mdPath, linkHeader, head);
        }
      }
    }

    const response = await env.ASSETS.fetch(request);
    // Only promote redirects confirmed by Workers Assets, never guessed paths.
    const location = response.headers.get("Location");
    if (response.status === 307 && location && (head || request.method === "GET")) {
      const target = new URL(location, url);
      const canonical = url.pathname.endsWith("/index.html")
        ? url.pathname.slice(0, -"index.html".length)
        : `${url.pathname}/`;
      if (target.origin === url.origin && target.pathname === canonical && !target.hash &&
          (!target.search || target.search === url.search)) {
        target.search = url.search;
        const headers = new Headers(response.headers);
        headers.set("Location", target.href);
        return new Response(response.body, { status: 301, headers });
      }
    }
    const contentType = (response.headers.get("Content-Type") || "").toLowerCase();
    if (contentType.includes("text/html") || isMachinePath(url.pathname)) {
      const headers = new Headers(response.headers);
      if (contentType.includes("text/html")) {
        headers.set("Vary", "Accept");
        if (response.ok) headers.set("Link", linkHeader);
        else headers.delete("Link");
      }
      if (isMachinePath(url.pathname)) {
        applyCors(headers);
      }
      headers.set("Content-Signal", CONTENT_SIGNAL);
      return new Response(response.body, { status: response.status, headers });
    }

    return response;
  },
};

// Asset fallbacks can also return HTML for a missing Markdown URL or 404.
const worker = {
  async fetch(request: Request, env: SiteEnv): Promise<Response> {
    const result = await handler.fetch(request, env);
    if (!/^text\/html[ \t]*(?:;|$)/i.test(result.headers.get("Content-Type") || "")) return result;
    const headers = new Headers(result.headers);
    preventBeaconInjection(headers);
    return new Response(result.body, { status: result.status, statusText: result.statusText, headers });
  },
};

export default worker;
