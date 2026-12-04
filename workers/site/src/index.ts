const FETCH_TIMEOUT_MS = 10_000;
const FETCH_ATTEMPTS = 3;

export const DOCKER_COMPOSE_PATH = "/docker-compose.yml";
export const DOCKER_COMPOSE_UPSTREAM =
  "https://raw.githubusercontent.com/rustfs/rustfs/main/docker-compose.yml";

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
  "/blog": "/blog/",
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
  "/product/high-availability-scale": "/product/high-availability-scale/",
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

  return new Response(null, {
    status: 301,
    headers: {
      Location: new URL(target, requestUrl).toString(),
    },
  });
}

const worker = {
  async fetch(request: Request, env: SiteEnv): Promise<Response> {
    const url = new URL(request.url);
    const redirect = permanentRedirect(url.pathname, request.url);
    if (redirect) {
      return redirect;
    }

    if (url.pathname === DOCKER_COMPOSE_PATH) {
      return proxyDockerCompose(request);
    }

    return env.ASSETS.fetch(request);
  },
};

export default worker;
