import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

const origin = "https://rustfs.com";
const en = "https://rustfs.com";
const zh = "https://rustfs.com.cn";
const read = (file) => readFileSync(file, "utf8");
const sitemap = read("out/sitemap.xml");
const pages = new Map([...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, url]) => {
  const route = new URL(url).pathname;
  assert.equal(url, origin + route);
  return [route, read(join("out", route, "index.html"))];
}));

test("reviewed translations link to both canonical pages and default to English", () => {
  const shared = JSON.parse(read("data/localized-routes.json"));
  const expected = shared.map((path) => [path, path]);
  expected.push(["/contact-us/", "/contact/"]);
  for (const [english, chinese] of expected) {
    const route = origin === en ? english : chinese;
    const html = pages.get(route);
    assert.ok(html, route);
    const links = html.match(/<link\b[^>]*>/gi) ?? [];
    const canonical = links.filter(tag => tag.includes('rel="canonical"'));
    assert.equal(canonical.length, 1, route);
    assert.ok(canonical[0].includes('href="' + origin + route + '"'), route);
    const alternatives = {};
    for (const tag of links) {
      const language = tag.match(/\bhreflang="([^"]+)"/i)?.[1];
      if (!language) continue;
      assert.ok(!(language in alternatives), route);
      alternatives[language] = new URL(tag.match(/\bhref="([^"]+)"/)[1]).href;
    }
    assert.deepEqual(alternatives, {
      "en-US": en + english, "zh-CN": zh + chinese, "x-default": en + english,
    }, route);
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
    for (const term of ["docker run", "health/ready", "helm install", "kubectl", "s3-compatibility"]) {
      assert.ok(md.includes(term), route + " missing " + term);
    }
  }
});
