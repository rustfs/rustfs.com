import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import test from "node:test";
import worker, { publishedRoutes } from "../workers/blog-redirect/src/index.mjs";

function get(path, hostname = "blog.rustfs.com", method = "GET") {
  return worker.fetch(new Request("https://" + hostname + path, { method }));
}

test("the legacy blog sends existing paths directly to exported canonical content", () => {
  for (const route of publishedRoutes) {
    const dest = "https://rustfs.com/blog/" + route + "/";
    const html = readFileSync("out/blog/" + route + "/index.html", "utf8");
    assert.ok(html.includes('rel="canonical" href="' + dest + '"'), route);
    const aliases = [route];
    if (route.startsWith("tag/")) aliases.push("tags/" + route.slice(4), "topics/" + route.slice(4));
    if (route === "integration") {
      for (const tax of ["tag", "tags", "topics"]) aliases.push(tax + "/integration", tax + "/integrations");
    }
    if (route === "announcing-rustfs-1-0-0-ga") aliases.push("announcing-rustfs-1.0.0-ga");
    for (const alias of aliases) {
      for (const prefix of ["/", "/blog/"]) {
        for (const suffix of ["", "/", "/index.html"]) {
          for (const method of ["GET", "HEAD"]) {
            const search = "?utm_source=archive&v=a%2Fb&v=b";
            const path = prefix + alias + suffix + search;
            const response = get(path, "blog.rustfs.com", method);
            assert.equal(response.status, 301, path);
            assert.equal(response.headers.get("location"), dest + search, path);
          }
        }
      }
    }
  }
});

test("legacy defaults, other domains and media keep their original behavior", () => {
  for (const host of ["rustfs.dev", "www.rustfs.dev"]) {
    assert.equal(get("/tags/helm/", host).headers.get("location"), "https://rustfs.com/blog/");
  }
  assert.equal(get("/tag/unknown/").headers.get("location"), "https://rustfs.com/blog/");
  assert.equal(get("/blog/").headers.get("location"), "https://rustfs.com/blog/");
  assert.equal(get("/wp-content/uploads/missing.png").status, 410);
  assert.equal(get("/wp-content/uploads/2025/11/cropped-android-chrome-512x512-1-32x32.png").headers.get("location"), "https://rustfs.com/favicon-32x32.png");
  assert.equal(get("/wp-sitemap.xml").headers.get("location"), "https://rustfs.com/sitemap.xml");
  assert.equal(get("/docs/?v=1").headers.get("location"), "https://docs.rustfs.com/en?v=1");
  assert.equal(get("/docs/", "rustfs.dev").headers.get("location"), "https://rustfs.com/docs/");
  assert.equal(get("/contacts/").headers.get("location"), "https://rustfs.com/contact-us/");
});
