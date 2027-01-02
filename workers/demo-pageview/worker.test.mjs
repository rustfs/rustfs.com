import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";
import { classify, handle } from "./worker.mjs";

const entry = "https://play.rustfs.com/rustfs/console/";
const entries = [entry, "https://demo.rustfs.com/rustfs/console/"];
const script = readFileSync(new URL("visit.js.txt", import.meta.url), "utf8");
const style = readFileSync(new URL("visit.css.txt", import.meta.url), "utf8");
const headers = { "sec-fetch-dest": "document", "sec-fetch-mode": "navigate", accept: "text/html,*/*" };
const navigation = (extra = {}) => new Request(entry, { headers: { ...headers, ...extra } });

test("only the two exact public documents and their same-origin assets match", async () => {
  assert.equal(classify(navigation({cookie: "__Secure-rfs-ph=opaque; _ga=opaque"})), "document");
  const config = readFileSync(new URL("wrangler.toml", import.meta.url), "utf8");
  const routes = [];
  for (const url of entries) {
    assert.equal(classify(new Request(url, {headers})), "document");
    assert.equal(classify(new Request(url + "login", {headers})), null);
    assert.equal(classify(new Request(url + "?query", {headers})), null);
    assert.equal(classify(new Request(url, {headers:{...headers, cookie:"auth=fixture"}})), null);
    routes.push(url);
    for (const [extension, dest, expected] of [[".js", "script", script], [".css", "style", style]]) {
      const assetUrl = url + "__rustfs-public-visit.v1" + extension;
      routes.push(assetUrl);
      const request = new Request(assetUrl, {headers: { "sec-fetch-site": "same-origin", "sec-fetch-dest": dest }});
      const asset = await handle(request, assert.fail, { script, style });
      assert.equal(await asset.text(), expected);
      assert.equal(asset.headers.get("cross-origin-resource-policy"), "same-origin");
      assert.equal(classify(new Request(assetUrl, {headers})), null);
    }
  }
  assert.deepEqual([...config.matchAll(/pattern = "([^"]+)"/g)].map(m => m[1]), routes);
});

test("pass through API calls, files, frames, signed or authenticated requests unchanged", async () => {
  const requests = [
    ...["https://play.rustfs.com/", "http://play.rustfs.com/rustfs/console/",
        "https://example.org/rustfs/console/", entry + "?any", entry + "?X-Amz-Signature=fixture",
        entry + "index.html", entry + "login", entry + "buckets/file.html", entry + "api/v1"].map(url => new Request(url, {headers})),
    ...["POST", "HEAD", "PUT", "OPTIONS", "DELETE"].map(method => new Request(entry, { method, headers })),
    new Request(entry),
    ...[{authorization:"fixture"}, {"x-amz-date":"fixture"}, {cookie:"app=opaque"},
        {"x-api-key":"fixture"}, {accept:"application/json"}, {"sec-fetch-mode":"cors"},
        {"sec-fetch-dest":"iframe"}, {"sec-purpose":"prefetch"}, {range:"bytes=1-2"},
        {rsc:"1"}].map(navigation),
  ];
  const origin = new Response("raw");
  for (const request of requests) {
    const result = await handle(request, passed => {
      assert.equal(passed, request);
      return origin;
    });
    assert.equal(result, origin);
  }
});

test("leave non-HTML, object, credentialed, error and policy-protected responses untouched", async () => {
  for (const extra of [{"content-type":"application/xml"}, {"content-disposition":"attachment"},
      {"x-amz-request-id":"fixture"}, {"set-cookie":"session=fixture"}, {"cache-control":"no-transform"},
      {"content-security-policy":"default-src 'none'"}, {"www-authenticate":"Basic"}, {"content-range":"bytes 0-2/3"}]) {
    const response = new Response("raw", {headers: { "content-type":"text/html", ...extra }});
    assert.equal(await handle(navigation(), () => response), response);
  }
  for (const status of [301, 403, 404, 500]) {
    const response = new Response("error", {status, headers: {"content-type":"text/html"}});
    assert.equal(await handle(navigation(), () => response), response);
  }
});

function visit({ url = entry, framed = false, storageBlocked = false, marked = true } = {}) {
  const cookies = new Map(), storage = new Map(), buttons = new Map(), calls = [];
  const localStorage = {
    getItem(key) { if (storageBlocked) throw new Error("blocked"); return storage.get(key) ?? null; },
    setItem(key, value) { if (storageBlocked) throw new Error("blocked"); storage.set(key, value); },
    removeItem(key) { storage.delete(key); },
  };
  const document = {
    currentScript: { hasAttribute: name => marked && name === "data-rustfs-public-entry" },
    visibilityState:"visible", body:{append() {}}, addEventListener() {}, getElementById() {},
    createElement() {
      return { append() {}, focus() {}, setAttribute() {}, addEventListener(type, listener) {
        if (type === "click") buttons.set(this.textContent, listener);
      }};
    },
    get cookie() { return [...cookies].map(([key,val]) => key + "=" + val).join("; "); },
    set cookie(value) {
      const [key, val] = value.split(";")[0].split("=");
      if (val) cookies.set(key, val); else cookies.delete(key);
    },
  };
  const window = { crypto:{randomUUID}, addEventListener() {} };
  if (!framed) window.top = window;
  const location = new Proxy({ origin:new URL(url).origin }, {
    get(target, key) {
      assert.equal(key, "origin", "must not inspect the active route");
      return target.origin;
    },
  });
  runInNewContext(script, {
    window, document, location, localStorage, URL, setTimeout() {}, clearTimeout() {},
    async fetch(url, options) { calls.push({url, ...options}); },
  });
  return { buttons, calls, cookies, location };
}

test("one fixed pageview with consent, no account, navigation, query or referrer fields", () => {
  const {buttons, cookies, calls} = visit();
  assert.equal(calls.length, 0);
  assert.equal(cookies.size, 0);
  buttons.get("Reject")();
  assert.equal(calls.length, 0);
  buttons.get("Allow analytics")();
  assert.equal(cookies.size, 2);
  assert.equal(calls.length, 1);
  const [request] = calls;
  assert.equal(request.url, "https://us.i.posthog.com/i/v0/e/");
  assert.equal(request.credentials, "omit");
  assert.equal(request.referrerPolicy, "no-referrer");
  const payload = JSON.parse(request.body);
  assert.equal(payload.event, "$pageview");
  assert.equal(payload.distinct_id, cookies.get("__Secure-rfs-ph"));
  assert.deepEqual(payload.properties, {
    $process_person_profile:false, $session_id:cookies.get("__Secure-rfs-ph-session"),
    $host:"play.rustfs.com", $pathname:"/rustfs/console/", $current_url:entry,
    $lib:"rustfs-web", $lib_version:"1",
  });
  buttons.get("Reject")();
  assert.equal(cookies.size, 0);
  buttons.get("Allow analytics")();
  assert.equal(calls.length, 1);
});

test("client-side navigation before consent reports just the initial document on each host", () => {
  for (const url of entries) {
    const {buttons, location, calls} = visit({url});
    location.href = url + "login?private=fixture#hidden";
    buttons.get("Allow analytics")();
    location.href = url + "buckets/";
    buttons.get("Allow analytics")();
    assert.equal(calls.length, 1);
    const {properties} = JSON.parse(calls[0].body);
    assert.equal(properties.$host, new URL(url).hostname);
    assert.equal(properties.$current_url, url);
    assert.equal(properties.$pathname, "/rustfs/console/");
    assert.doesNotMatch(calls[0].body, /login|private|fixture|hidden|buckets/);
  }
});

test("no capture in frames, unmarked pages, other origins or blocked storage", () => {
  for (const options of [{framed:true}, {marked:false}, {url:"https://example.org/"}, {url:"http://demo.rustfs.com/"}]) {
    assert.equal(visit(options).buttons.size, 0);
  }
  const {buttons, calls, cookies} = visit({ storageBlocked:true });
  buttons.get("Allow analytics")();
  assert.equal(calls.length, 0);
  assert.equal(cookies.size, 0);
});
