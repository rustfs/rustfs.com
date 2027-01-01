import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

const origin = "https://rustfs.com";
const read = (file) => readFileSync(file, "utf8");
const sitemap = read("out/sitemap.xml");
const pages = new Map([...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, url]) => {
  const route = new URL(url).pathname;
  assert.equal(url, origin + route);
  return [route, read(join("out", route, "index.html"))];
}));

test("every sitemap page has exactly one self-referencing canonical URL", () => {
  for (const [route, html] of pages) {
    const links = html.match(/<link\b[^>]*>/gi) ?? [];
    const canonical = links.filter(tag => tag.includes('rel="canonical"'));
    assert.equal(canonical.length, 1, route);
    assert.ok(canonical[0].includes('href="' + origin + route + '"'), route);
  }
});

test("every post is linked by the static archive and has a byline", () => {
  const pending = new Set(["/blog/"]);
  const linked = new Set();
  for (const route of pending) {
    const html = pages.get(route);
    assert.ok(html, route);
    for (const [, href] of html.matchAll(/<a\b[^>]*\bhref="([^"]+)"/gi)) {
      const url = new URL(href, origin + route);
      if (url.origin !== origin) continue;
      if (/^\/blog\/page\/\d+\/$/.test(url.pathname)) pending.add(url.pathname);
      linked.add(url.pathname);
    }
  }
  for (const [route, html] of pages) {
    if (!/^\/blog\/[^/]+\/$/.test(route) || route === "/blog/integration/") continue;
    assert.ok(linked.has(route), route);
    const nodes = [...html.matchAll(/<script type="application\/ld\+json">([^<]+)<\/script>/g)]
      .flatMap(([, data]) => JSON.parse(data)["@graph"] ?? []);
    const post = nodes.find(node => node["@type"] === "BlogPosting");
    assert.ok(post?.author?.name, route);
    assert.ok(post.datePublished && post.dateModified, route);
    if (post.dateModified !== post.datePublished) {
      const record = sitemap.split("<loc>" + origin + route + "</loc>")[1].split("</url>")[0];
      assert.ok(record.includes("<lastmod>" + post.dateModified + "</lastmod>"), route);
      assert.ok(html.includes('dateTime="' + post.dateModified + '"') ||
        html.includes('datetime="' + post.dateModified + '"'), route);
    }
  }
});

test("the homepage keeps its headline and links to the S3 matrix", () => {
  const home = pages.get("/");
  assert.match(home, /<h1\b[^>]*>Storage Built for the AI Era<\/h1>/);
  assert.ok(home.includes('href="https://docs.rustfs.com/en/reference/s3-compatibility"'));
});

test("agent discovery points to raw evidence and includes installation checks", () => {
  const trust = "https://trust.rustfs.com/";
  const catalog = read("out/.well-known/api-catalog");
  const section = JSON.parse(catalog).linkset.find(item => item.anchor === trust + "api/v1/summary.json");
  for (const name of ["reports.json", "test-results.json"]) {
    assert.ok(section.describedby.some(ref => ref.href === trust + name && ref.type === "application/json"));
    assert.ok(read("out/llms.txt").includes(trust + name));
  }
  for (const [name, type] of [["agent/", "text/html"], ["llms.txt", "text/markdown"]]) {
    assert.ok(section["service-doc"].some(ref => ref.href === trust + name && ref.type === type));
  }
  for (const text of [read("out/llms.txt"), read("components/business/agent-view-client.tsx")]) {
    for (const name of ["agent/", "llms.txt", "api/v1/summary.json"]) assert.ok(text.includes(trust + name));
  }
  for (const route of ["download", "download/server"]) {
    const md = read(join("out", route, "index.md"));
    for (const term of ["docker run", "-e RUSTFS_ACCESS_KEY", "-e RUSTFS_SECRET_KEY", "127.0.0.1:9001", "health/ready", "helm install", "kubectl", "s3-compatibility"]) {
      assert.ok(md.includes(term), route + " missing " + term);
    }
  }
});

// Treat generated copies as publication surfaces too. The same heading can
// otherwise reappear in the page title, Markdown, agent catalog and summaries.
test("public pages and AI exports avoid competitor substitution slogans", () => {
  const pitch = /\b(?:minio[\s-]+alternatives?|alternatives?[\s-]+to[\s-]+minio)\b/i;
  const check = (source, text) => {
    const normalized = text.normalize("NFKC").replace(/&(?:nbsp|#160|#x[aA]0);/g, " ")
      .replace(/[‐‑‒–—]/g, "-").replace(/[*_`]/g, "");
    assert.doesNotMatch(normalized, pitch, source);
  };
  for (const [route, html] of pages) {
    check(route, html);
    check(route, html.replace(/<[^>]*>/g, " "));
    const path = join("out", route, "index.md");
    if (existsSync(path)) check(path, read(path));
  }
  for (const file of ["out/llms.txt", "out/llms-full.txt", "out/agents/index.json", "out/.well-known/api-catalog"]) {
    check(file, read(file));
  }
});

test("homepage discovery stays independent and comparisons are scoped to one page", () => {
  for (const [route, html] of pages) {
    assert.doesNotMatch(html, /<link\b[^>]*\bhreflang=[^>]*rustfs\.com\.cn/i, route);
    if (route === "/" || route.startsWith("/product/") || route.startsWith("/download/")) {
      for (const tag of html.match(/<title>[^<]+|<h1\b[^>]*>[^<]+|<meta\b[^>]*(?:description|og:title|twitter:title)[^>]*>/gi) ?? []) {
        assert.doesNotMatch(tag, /\bminio\b/i, route);
      }
    }
  }
  assert.deepEqual([...pages.keys()].filter(route => route.startsWith("/compare/minio")), ["/compare/minio/"]);
  const comparison = pages.get("/compare/minio/");
  assert.match(comparison, /Community Server/);
  assert.match(comparison, /does not imply affiliation, sponsorship or endorsement/);
  assert.match(comparison, /github\.com\/rustfs\/rustfs\/blob\/1\.1\.0\/docs\/architecture\//);
});

test("the homepage publishes a single definition for each site entity", () => {
  const graph = [...pages.get("/").matchAll(/<script type="application\/ld\+json">([^<]+)<\/script>/g)]
    .flatMap(([, json]) => JSON.parse(json)["@graph"] ?? []);
  for (const name of ["organization", "website", "software"]) {
    assert.equal(graph.filter(node => node["@id"] === origin + "/#" + name).length, 1, name);
  }
});

test("all indexable blog topics are linked from posts and every linked tag resolves", () => {
  const linked = new Set();
  for (const [route, html] of pages) {
    if (!/^\/blog\/[^/]+\/$/.test(route) || route === "/blog/integration/") continue;
    for (const [, href] of html.matchAll(/<a\b[^>]*\bhref="(\/blog\/(?:tag\/[\w-]+|integration)\/)"/g)) {
      assert.ok(existsSync(join("out", href, "index.html")), route + " -> " + href);
      linked.add(href);
    }
  }
  for (const route of pages.keys()) {
    if (route.startsWith("/blog/tag/") || route === "/blog/integration/") assert.ok(linked.has(route), route);
  }
});
