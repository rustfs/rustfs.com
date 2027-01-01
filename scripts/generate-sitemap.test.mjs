import assert from "node:assert/strict";
import test from "node:test";

import { EXCLUDED_URLS, htmlHasNoindex, revisionDate, validateSitemap } from "./generate-sitemap.js";
import { parseRedirectSources } from "./redirect-sources.mjs";

test("detects a robots noindex meta tag", () => {
  const html = '<html><head><meta name="robots" content="noindex, follow"/></head></html>';
  assert.equal(htmlHasNoindex(html), true);
});

test("ignores indexable pages and non-robots copy", () => {
  const html = '<html><head><meta name="robots" content="index, follow"/></head><body>noindex</body></html>';
  assert.equal(htmlHasNoindex(html), false);
});

test("detects googlebot noindex when the content attribute comes first", () => {
  const html = '<meta content="noindex, follow" name="googlebot" />';
  assert.equal(htmlHasNoindex(html), true);
});

test("collects exact redirect sources and excludes them from the sitemap", () => {
  const sources = parseRedirectSources(`
    # Redirect examples
    /retired/ /replacement/ 301
    /temporary/ /replacement/ 302
    /forced/ /replacement/ 301!
    /wild/* /replacement/:splat 301
    /rewrite/ /replacement/ 200
  `);
  assert.deepEqual([...sources], ["/retired/", "/temporary/", "/forced/"]);
  assert.ok(EXCLUDED_URLS.has("/product/high-availability-scale/"));
  assert.throws(() => validateSitemap(
    '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>https://rustfs.com/product/high-availability-scale/</loc></url></urlset>',
  ), /Excluded URL/);
});

test("reads the revision only between front matter delimiter lines", () => {
  const doc = '---\ntitle: "Before --- after"\nupdated: "2026-12-31"\n---\nupdated: 2027-01-01';
  assert.equal(revisionDate(doc), "2026-12-31");
  assert.equal(revisionDate(doc.replaceAll("\n", "\r\n")), "2026-12-31");
  assert.equal(revisionDate("---\n---\nupdated: 2026-12-25\n---"), null);
  assert.equal(revisionDate("body\n" + doc), null);
  assert.equal(revisionDate(doc.replace("2026-12-31", "2026-02-31")), null);
});
