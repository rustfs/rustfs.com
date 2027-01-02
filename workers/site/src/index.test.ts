import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { curlForDocument, humanRoute, sitePath } from "../../../lib/agent-path.ts";
import { RunnerRequests } from "./rc-console.ts";
import worker, {
  DOCKER_COMPOSE_UPSTREAM,
  PERMANENT_REDIRECTS,
  proxyDockerCompose,
  type SiteEnv,
} from "./index.ts";

const composeBody = "services:\n  rustfs:\n    image: rustfs/rustfs:latest\n";

test("the Cloudflare entrypoint exports only the worker handler", () => {
  const entrySource = fs.readFileSync(
    path.resolve(path.dirname(fileURLToPath(import.meta.url)), "entry.ts"),
    "utf8",
  );
  assert.equal(entrySource.trim(), 'export { default } from "./index.ts";');
});

function assetsEnv(handler: (request: Request) => Promise<Response> | Response): SiteEnv {
  return {
    ASSETS: {
      fetch: async (request) => handler(request),
    },
  };
}

test("proxies GET docker-compose.yml from rustfs/rustfs and keeps the filename", async () => {
  const response = await proxyDockerCompose(
    new Request("https://rustfs.com/docker-compose.yml"),
    async (input, init) => {
      assert.equal(input, DOCKER_COMPOSE_UPSTREAM);
      assert.equal(init?.method, "GET");
      assert.equal(
        (init?.headers as Record<string, string>)["User-Agent"],
        "rustfs.com-docker-compose-proxy",
      );
      return new Response(composeBody, {
        status: 200,
        headers: { ETag: '"abc"', "Content-Type": "text/plain" },
      });
    },
  );

  assert.equal(response.status, 200);
  assert.equal(await response.text(), composeBody);
  assert.equal(response.headers.get("Content-Type"), "text/yaml; charset=utf-8");
  assert.equal(
    response.headers.get("Content-Disposition"),
    'inline; filename="docker-compose.yml"',
  );
  assert.equal(response.headers.get("ETag"), '"abc"');
});

test("supports HEAD for curl -I without a body", async () => {
  const response = await proxyDockerCompose(
    new Request("https://rustfs.com/docker-compose.yml", { method: "HEAD" }),
    async (_input, init) => {
      assert.equal(init?.method, "HEAD");
      return new Response(composeBody, { status: 200 });
    },
  );

  assert.equal(response.status, 200);
  assert.equal(await response.text(), "");
  assert.equal(
    response.headers.get("Content-Disposition"),
    'inline; filename="docker-compose.yml"',
  );
});

test("rejects non-GET methods", async () => {
  const response = await proxyDockerCompose(
    new Request("https://rustfs.com/docker-compose.yml", { method: "POST" }),
    async () => {
      throw new Error("must not fetch upstream");
    },
  );

  assert.equal(response.status, 405);
  assert.equal(response.headers.get("Allow"), "GET, HEAD");
});

test("returns 502 when upstream is unavailable", async () => {
  const response = await proxyDockerCompose(
    new Request("https://rustfs.com/docker-compose.yml"),
    async () => new Response("missing", { status: 404 }),
  );

  assert.equal(response.status, 502);
  assert.match(await response.text(), /Failed to fetch docker-compose.yml/);
});

test("does not forward visitor cookies to GitHub", async () => {
  const response = await proxyDockerCompose(
    new Request("https://rustfs.com/docker-compose.yml", {
      headers: { Cookie: "session=secret" },
    }),
    async (_input, init) => {
      const headers = new Headers(init?.headers);
      assert.equal(headers.get("Cookie"), null);
      return new Response(composeBody, { status: 200 });
    },
  );

  assert.equal(response.status, 200);
});

test("permanently redirects locale, duplicate contact, and legacy replication URLs", async () => {
  const env = assetsEnv(() => {
    throw new Error("redirects must not fall through to assets");
  });
  const cases = [
    ["https://rustfs.com/downloads?ref=docs", "https://rustfs.com/download/?ref=docs"],
    ["https://rustfs.com/downloads/?ref=docs", "https://rustfs.com/download/?ref=docs"],
    ["https://rustfs.com/blog/announcing-rustfs-1.0.0-ga?ref=docs", "https://rustfs.com/blog/announcing-rustfs-1-0-0-ga/?ref=docs"],
    ["https://rustfs.com/blog/announcing-rustfs-1.0.0-ga/?ref=docs", "https://rustfs.com/blog/announcing-rustfs-1-0-0-ga/?ref=docs"],
    ["https://blog.rustfs.com/tags/helm/", "https://rustfs.com/blog/tag/helm/"],
    ["https://blog.rustfs.com/topics/integrations/", "https://rustfs.com/blog/integration/"],
    ["https://rustfs.com/en", "https://rustfs.com/"],
    ["https://rustfs.com/en/", "https://rustfs.com/"],
    ["https://rustfs.com/zh", "https://rustfs.com.cn/"],
    ["https://rustfs.com/zh/", "https://rustfs.com.cn/"],
    ["https://rustfs.com/contact", "https://rustfs.com/contact-us/"],
    ["https://rustfs.com/contact/", "https://rustfs.com/contact-us/"],
    ["https://www.rustfs.com/contact/", "https://www.rustfs.com/contact-us/"],
    ["https://rustfs.com/product/site-replication", "https://rustfs.com/product/replication/"],
    ["https://rustfs.com/product/replication", "https://rustfs.com/product/replication/"],
    ["https://rustfs.com/product/site-replication/", "https://rustfs.com/product/replication/"],
    ["https://www.rustfs.com/product/site-replication/", "https://www.rustfs.com/product/replication/"],
  ] as const;

  for (const [requestUrl, location] of cases) {
    const response = await worker.fetch(new Request(requestUrl), env);
    assert.equal(response.status, 301, requestUrl);
    assert.equal(response.headers.get("Location"), location, requestUrl);
  }
});

test("redirects retired high availability URLs to their replacement, preserving queries", async () => {
  const env = assetsEnv(() => {
    throw new Error("redirects must not fall through to assets");
  });
  const cases = [
    ["/product/high-availability-scale", "/product/data-resilience/"],
    ["/product/high-availability-scale/", "/product/data-resilience/"],
    ["/product/high-availability-scale/index.html", "/product/data-resilience/"],
    ["/product/high-availability-scale.md", "/product/data-resilience/index.md"],
    ["/product/high-availability-scale/index.md", "/product/data-resilience/index.md"],
  ] as const;

  for (const [source, target] of cases) {
    const response = await worker.fetch(new Request(`https://rustfs.com${source}?source=legacy`), env);
    assert.equal(response.status, 301, source);
    assert.equal(response.headers.get("Location"), `https://rustfs.com${target}?source=legacy`, source);
    assert.equal(PERMANENT_REDIRECTS[target], undefined, `${target} should not redirect again`);
  }
});

test("keeps worker redirects aligned with public/_redirects", () => {
  const redirectsPath = path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    "../../../public/_redirects",
  );
  const rules = new Map<string, { target: string; status: string }>();

  for (const line of fs.readFileSync(redirectsPath, "utf8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) {
      continue;
    }
    const [source, target, status] = trimmed.split(/\s+/);
    if (source && target && status && source in PERMANENT_REDIRECTS) {
      rules.set(source, { target, status });
    }
  }

  for (const [source, target] of Object.entries(PERMANENT_REDIRECTS)) {
    const rule = rules.get(source);
    assert.ok(rule, `missing _redirects rule for ${source}`);
    assert.equal(rule.target, target);
    assert.equal(rule.status, "301");
  }
});

test("returns JSON 502 when the rc runner fetch rejects", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async () => {
    throw new Error("runner unavailable");
  }) as typeof fetch;

  try {
    const env = assetsEnv(() => {
      throw new Error("rc console must not fall through to assets");
    });
    const response = await worker.fetch(
      new Request("https://rustfs.com/api/rc/session", { method: "POST" }),
      env,
    );
    assert.equal(response.status, 502);
    assert.equal(response.headers.get("X-Robots-Tag"), "noindex");
    assert.deepEqual(await response.json(), {
      ok: false,
      error: "The rc console could not reach the command runner.",
    });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("runner cancels incomplete bodies and releases admission slots after the deadline", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const runner = new RunnerRequests();
  const url = "https://runner.example/exec";
  let cancelled = 0;
  const pending = Array.from({ length: 16 }, () => {
    const init = {
      method: "POST",
      duplex: "half",
      body: new ReadableStream<Uint8Array>({
        start(controller) { controller.enqueue(new TextEncoder().encode("{")); },
        cancel() { cancelled++; },
      }),
    };
    return runner.handle(new Request(url, init), () => assert.fail("incomplete body forwarded"));
  });
  const request = () => new Request(url, { method: "POST", body: "{}" });
  const busy = await runner.handle(request(), () => assert.fail("over capacity"));
  assert.equal(busy.status, 503);
  t.mock.timers.tick(5_000);
  for (const response of await Promise.all(pending)) assert.equal(response.status, 408);
  assert.equal(cancelled, pending.length);
  const result = await runner.handle(request(), async (forwarded) => {
    assert.equal(await forwarded.text(), "{}");
    return new Response("ok");
  });
  assert.equal(result.status, 200);
});

test("direct runner requests cannot forward oversized bodies", async () => {
  const request = new Request("https://runner.example/exec", { method: "POST", body: "x".repeat(16_385) });
  const result = await new RunnerRequests().handle(request, () => assert.fail("oversized body forwarded"));
  assert.equal(result.status, 413);
});

test("rejects oversized rc console request bodies before forwarding", async () => {
  const originalFetch = globalThis.fetch;
  let forwarded = false;
  globalThis.fetch = (async () => {
    forwarded = true;
    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  }) as typeof fetch;

  try {
    const env = assetsEnv(() => {
      throw new Error("rc console must not fall through to assets");
    });
    const response = await worker.fetch(
      new Request("https://rustfs.com/api/rc/exec", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId: "abc", command: "x".repeat(20_000) }),
      }),
      env,
    );
    assert.equal(response.status, 413);
    assert.deepEqual(await response.json(), { ok: false, error: "Request body is too large." });
    assert.equal(forwarded, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("forwards rc console session requests to the runner worker", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async (input, init) => {
    assert.equal(String(input), "https://rustfs-rc-runner.devmaster.workers.dev/session");
    assert.equal(init?.method, "POST");
    return new Response(JSON.stringify({ ok: true, sessionId: "abc" }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }) as typeof fetch;

  try {
    const env = assetsEnv(() => {
      throw new Error("rc console must not fall through to assets");
    });
    const response = await worker.fetch(
      new Request("https://rustfs.com/api/rc/session", { method: "POST" }),
      env,
    );
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("X-Robots-Tag"), "noindex");
    assert.equal(response.headers.get("Content-Type"), "application/json");
    assert.deepEqual(await response.json(), { ok: true, sessionId: "abc" });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("limits noindex to rc API responses, not the product page", async () => {
  const env = assetsEnv(() => new Response("Product", { headers: { "Content-Type": "text/html" } }));
  const api = await worker.fetch(new Request("https://rustfs.com/api/rc/unknown"), env);
  assert.equal(api.status, 404);
  assert.equal(api.headers.get("X-Robots-Tag"), "noindex");
  const page = await worker.fetch(new Request("https://rustfs.com/product/cluster-operations/"), env);
  assert.equal(page.headers.has("X-Robots-Tag"), false);
});

test("routes only /docker-compose.yml through the proxy", async () => {
  const originalFetch = globalThis.fetch;
  let proxied = false;
  globalThis.fetch = (async () => {
    proxied = true;
    return new Response(composeBody, { status: 200 });
  }) as typeof fetch;

  try {
    const env = assetsEnv(async (request) => new Response(`asset:${new URL(request.url).pathname}`));
    const compose = await worker.fetch(new Request("https://rustfs.com/docker-compose.yml"), env);
    const other = await worker.fetch(new Request("https://rustfs.com/install_rustfs.sh"), env);

    assert.equal(proxied, true);
    assert.equal(await compose.text(), composeBody);
    assert.equal(await other.text(), "asset:/install_rustfs.sh");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Agent Mode only accepts canonical local paths for links, prompts and commands", () => {
  const origin = "https://rustfs.com";
  const query = new URLSearchParams("doc=%2Fllms.txt%0Acurl%20example.com");
  for (const path of ["/\\evil.com", "/%09/evil.com", "/\t/evil.com", "//evil.com",
    "/../pricing", "/a b", "/a'b", "/a;echo", "/a?x", query.get("doc")!]) {
    assert.equal(sitePath(path, origin), null);
    assert.equal(humanRoute(path, origin), "/");
    assert.throws(() => curlForDocument(origin, path), TypeError);
  }
  assert.equal(humanRoute("/pricing", origin), "/pricing/");
  assert.equal(sitePath("/.well-known/api-catalog", origin), "/.well-known/api-catalog");
  assert.equal(curlForDocument(origin, "/pricing/index.md"), `curl -H "Accept: text/markdown" 'https://rustfs.com/pricing/'`);
  assert.equal(curlForDocument(origin, "/llms.txt"), "curl -s 'https://rustfs.com/llms.txt'");
});

test("invalid Markdown paths never reach assets or discovery headers", async () => {
  const env = assetsEnv(() => assert.fail("unexpected asset lookup"));
  for (const path of ["//a:b/pricing.md", "//%20/x.md", "//evil.com/pricing.md", "//evil.com/pricing", "/%09/evil.com"]) {
    const response = await worker.fetch(new Request(`https://rustfs.com${path}`, {
      headers: path.endsWith(".md") ? {} : { Accept: "text/markdown" },
    }), env);
    assert.equal(response.status, 400);
    assert.equal(response.headers.get("Content-Location"), null);
    assert.equal(response.headers.get("Link"), null);
  }
});

test("Markdown HEAD returns GET token counts without sending a body", async () => {
  const env = assetsEnv(request => new URL(request.url).pathname === "/pricing/index.md"
    ? new Response(request.method === "HEAD" ? null : "# Pricing\n")
    : new Response(null, { status: 404 }));
  for (const path of ["/pricing/", "/pricing.md", "/pricing/index.md"]) {
    const response = await worker.fetch(new Request(`https://rustfs.com${path}`, {
      method: "HEAD", headers: { Accept: "text/markdown" },
    }), env);
    assert.equal(response.status, 200);
    assert.equal(response.body, null);
    assert.equal(response.headers.get("x-markdown-tokens"), "3");
  }
});

test("error page aliases serve the exported error page with 404, including HEAD", async () => {
  const env = assetsEnv(request => {
    assert.equal(new URL(request.url).pathname, "/404/");
    return new Response("Page not found", { headers: { "Content-Type": "text/html", Link: "alternate" } });
  });
  for (const path of ["/404", "/404/", "/404.html", "/404/index.html", "/_not-found/", "/_not-found"]) {
    for (const method of ["GET", "HEAD"]) {
      const response = await worker.fetch(new Request(`https://rustfs.com${path}?ref=test`, { method }), env);
      assert.equal(response.status, 404, path);
      assert.equal(response.headers.get("X-Robots-Tag"), "noindex");
      assert.equal(response.headers.get("Link"), null);
      assert.equal(await response.text(), method === "HEAD" ? "" : "Page not found");
    }
  }
});

test("only canonical asset redirects become permanent and keep the original query", async () => {
  const env = assetsEnv(() => new Response(null, { status: 307, headers: { Location: "/product/" } }));
  for (const path of ["/product", "/product/index.html"]) {
    const response = await worker.fetch(new Request(`https://rustfs.com${path}?ref=foo`), env);
    assert.equal(response.status, 301);
    assert.equal(response.headers.get("Location"), "https://rustfs.com/product/?ref=foo");
  }
  const other = await worker.fetch(new Request("https://rustfs.com/other"), env);
  assert.equal(other.status, 307);
  const missing = await worker.fetch(new Request("https://rustfs.com/missing"), assetsEnv(() => new Response(null, { status: 404 })));
  assert.equal(missing.status, 404);
});

test("HTML 404 pages do not advertise Markdown alternates", async () => {
  const env = assetsEnv(() => new Response("Not found", {
    status: 404, headers: { "Content-Type": "text/html" },
  }));
  const response = await worker.fetch(new Request("https://rustfs.com/missing/", {
    headers: { Accept: "text/markdown" },
  }), env);
  assert.equal(response.status, 404);
  assert.equal(response.headers.get("Link"), null);
});

test("negotiates Accept: text/markdown to sibling index.md with RFC 8288 Link and Content-Signal", async () => {
  const env = assetsEnv((request) => {
    const pathname = new URL(request.url).pathname;
    if (pathname === "/index.md") {
      return new Response("# RustFS Home\n", { status: 200, headers: { "Content-Type": "text/plain" } });
    }
    if (pathname === "/product/rdma/index.md") {
      return new Response("# S3 Over RDMA\n", { status: 200, headers: { "Content-Type": "text/plain" } });
    }
    if (pathname === "/pricing/index.md") {
      return new Response("# Pricing\n", { status: 200, headers: { "Content-Type": "text/plain" } });
    }
    if (pathname === "/pricing/") {
      return new Response("<html><body>Pricing</body></html>", {
        status: 200,
        headers: { "Content-Type": "text/html; charset=utf-8" },
      });
    }
    if (pathname === "/.well-known/api-catalog") {
      return new Response('{"linkset":[]}', {
        status: 200,
        headers: { "Content-Type": "application/octet-stream" },
      });
    }
    return new Response("Not Found", { status: 404 });
  });

  // 0. CORS OPTIONS preflight on machine-readable routes
  const preflight = await worker.fetch(
    new Request("https://rustfs.com/llms.txt", { method: "OPTIONS" }),
    env,
  );
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get("Access-Control-Allow-Origin"), "*");

  // 1. Accept: text/markdown (and text/x-markdown) on /
  const rootMd = await worker.fetch(
    new Request("https://rustfs.com/", { headers: { Accept: "text/x-markdown" } }),
    env,
  );
  assert.equal(rootMd.status, 200);
  assert.equal(rootMd.headers.get("Content-Type"), "text/markdown; charset=utf-8");
  assert.equal(rootMd.headers.get("Access-Control-Allow-Origin"), "*");
  assert.equal(rootMd.headers.get("Vary"), "Accept");
  assert.equal(rootMd.headers.get("Content-Signal"), "ai-train=yes, search=yes, ai-input=yes");
  assert.equal(rootMd.headers.get("Content-Location"), "/index.md");
  assert.ok(Number(rootMd.headers.get("x-markdown-tokens")) > 0);
  assert.match(rootMd.headers.get("Link") || "", /rel="api-catalog"/);
  assert.equal(await rootMd.text(), "# RustFS Home\n");

  // 2. Accept: text/markdown on /product/rdma/
  const rdmaMd = await worker.fetch(
    new Request("https://rustfs.com/product/rdma/", {
      headers: { Accept: "text/markdown, text/html;q=0.8" },
    }),
    env,
  );
  assert.equal(rdmaMd.status, 200);
  assert.equal(rdmaMd.headers.get("Content-Location"), "/product/rdma/index.md");
  assert.equal(await rdmaMd.text(), "# S3 Over RDMA\n");

  // 3. Shorthand /pricing.md -> /pricing/index.md
  const pricingShort = await worker.fetch(new Request("https://rustfs.com/pricing.md"), env);
  assert.equal(pricingShort.status, 200);
  assert.equal(pricingShort.headers.get("Content-Type"), "text/markdown; charset=utf-8");
  assert.equal(pricingShort.headers.get("Content-Location"), "/pricing/index.md");
  assert.equal(await pricingShort.text(), "# Pricing\n");

  // 4. Browser HTML request receives RFC 8288 Link & Vary: Accept
  const htmlResp = await worker.fetch(
    new Request("https://rustfs.com/pricing/", {
      headers: { Accept: "text/html,application/xhtml+xml,*/*;q=0.8" },
    }),
    env,
  );
  assert.equal(htmlResp.status, 200);
  assert.equal(htmlResp.headers.get("Vary"), "Accept");
  assert.match(htmlResp.headers.get("Link") || "", /<\/pricing\/index\.md>; rel="alternate"; type="text\/markdown"/);
  assert.match(htmlResp.headers.get("Link") || "", /<\/agent\/\?from=%2Fpricing%2F>; rel="alternate"/);

  // 5. RFC 9727 api-catalog content type
  const catalogResp = await worker.fetch(new Request("https://rustfs.com/.well-known/api-catalog"), env);
  assert.equal(catalogResp.status, 200);
  assert.equal(
    catalogResp.headers.get("Content-Type"),
    'application/linkset+json; profile="https://www.rfc-editor.org/info/rfc9727"',
  );

  // 6. /agent?from=... preserves query string on 301 redirect
  const agentRedir = await worker.fetch(new Request("https://rustfs.com/agent?from=%2Fpricing%2F"), env);
  assert.equal(agentRedir.status, 301);
  assert.equal(agentRedir.headers.get("Location"), "https://rustfs.com/agent/?from=%2Fpricing%2F");
});

test("HTML keeps its caching policy and prevents injected analytics on pages and errors", async () => {
  for (const status of [200, 404]) {
    for (const policy of ["private, no-store", "public, max-age=0, no-transform"]) {
      const env = assetsEnv(() => new Response("page", { status, headers: {
        "Content-Type": "text/html", "Cache-Control": policy,
      } }));
      const response = await worker.fetch(new Request("https://rustfs.com/demo/"), env);
      assert.equal(response.headers.get("Cache-Control"), policy.includes("no-transform") ? policy : policy + ", no-transform");
    }
  }
});

test("explicit and fallback HTML errors prevent beacon injection for GET and HEAD", async () => {
  const env = assetsEnv(() => new Response("Missing", {
    status: 404, headers: { "Content-Type": "text/html ; charset=utf-8" },
  }));
  for (const path of ["/404/", "/_not-found/", "/missing/index.md"]) {
    for (const method of ["GET", "HEAD"]) {
      const response = await worker.fetch(new Request("https://rustfs.com" + path, { method }), env);
      assert.equal(response.status, 404);
      assert.match(response.headers.get("Cache-Control") ?? "", /no-transform/);
    }
  }
});
