import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const origin = "https://rustfs.com";
const out = path.resolve("out");
const sitemap = fs.readFileSync(path.join(out, "sitemap.xml"), "utf8");
const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);

function htmlFor(route) {
  return fs.readFileSync(path.join(out, route, "index.html"), "utf8");
}

function metaContent(html, key, value) {
  const tag = (html.match(/<meta\b[^>]*>/g) ?? []).find((item) => item.includes(`${key}="${value}"`));
  return tag?.match(/\bcontent="([^"]*)"/)?.[1];
}

test("sitemap pages have canonical URLs and essential search and sharing metadata", () => {
  assert.ok(urls.length > 0);
  for (const url of urls) {
    const parsed = new URL(url);
    assert.equal(parsed.origin, origin);
    const html = htmlFor(parsed.pathname);
    const canonicalTags = (html.match(/<link\b[^>]*>/g) ?? [])
      .filter((tag) => /\brel="canonical"/.test(tag));
    assert.equal(canonicalTags.length, 1, url);
    assert.match(canonicalTags[0], new RegExp(`\\bhref="${url.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"`), url);
    assert.match(html, /<title>[^<]+<\/title>/, url);
    assert.ok(metaContent(html, "name", "description"), url);
    assert.equal(metaContent(html, "property", "og:url"), url, url);
    assert.ok(metaContent(html, "property", "og:title"), url);
    assert.ok(metaContent(html, "property", "og:description"), url);
    assert.ok(metaContent(html, "property", "og:image"), url);
    assert.ok(metaContent(html, "name", "twitter:image"), url);
  }
});

test("inherited social titles describe their own pages", () => {
  for (const route of ["/about/", "/product/data-management/"]) {
    const html = htmlFor(route);
    const title = html.match(/<title>([^<]+)<\/title>/)?.[1];
    assert.equal(metaContent(html, "property", "og:title"), title, route);
    assert.equal(metaContent(html, "name", "twitter:title"), title, route);
  }
});

test("retired high availability page is absent from the export and sitemap", () => {
  assert.ok(urls.includes(`${origin}/product/data-resilience/`));
  assert.ok(urls.includes(`${origin}/product/pool-expansion/`));
  assert.ok(!urls.includes(`${origin}/product/high-availability-scale/`));
  assert.equal(fs.existsSync(path.join(out, "product/high-availability-scale/index.html")), false);
  assert.equal(fs.existsSync(path.join(out, "product/high-availability-scale/index.md")), false);
});
