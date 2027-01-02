import assert from "node:assert/strict";
import test from "node:test";

import { checkSavedConsent, getConsentSnapshot, persistConsent, analyticsReferrer, CONSENT_LIFETIME_MS, parseConsent, ANALYTICS_EVENTS, isDemoHref, trackAnalyticsEvent, trackDownloadClick, trackInstallCommandCopy, withPageTitle } from "./analytics.ts";

test("demo, download, and contact events stay distinct", () => {
  const names = Object.values(ANALYTICS_EVENTS);
  assert.equal(new Set(names).size, names.length);
  assert.deepEqual(names, [
    "install_command_copy",
    "artifact_click",
    "demo_cta_click",
    "live_demo_open",
    "download_click",
    "contact_form_submit_success",
  ]);
});

test("treats the public demo page as the demo CTA destination", () => {
  assert.equal(isDemoHref("/demo"), true);
  assert.equal(isDemoHref("/demo/"), true);
  assert.equal(isDemoHref("/contact-us"), false);
  assert.equal(isDemoHref("/contact-us/"), false);
  assert.equal(isDemoHref("https://play.rustfs.com"), false);
});

test("does not throw when gtag is unavailable", () => {
  assert.doesNotThrow(() => {
    trackAnalyticsEvent(ANALYTICS_EVENTS.contactFormSubmitSuccess, { form_id: "contact" });
  });
});

function mockTag(t: test.TestContext) {
  const events: unknown[][] = [];
  const record = (analytics: boolean, timestamp = Date.now()) =>
    JSON.stringify({ analytics, version: 2, updatedAt: new Date(timestamp).toISOString() });
  let stored: string | null = record(true);
  const oldWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: {
      gtag: (...args: unknown[]) => events.push(args),
      localStorage: { getItem: () => stored },
    },
  });
  t.after(() => {
    if (oldWindow) Object.defineProperty(globalThis, "window", oldWindow);
    else Reflect.deleteProperty(globalThis, "window");
  });
  return { events, record, setConsent(value: string | null) { stored = value; } };
}

test("no tracking without a current opt-in, even if a tag is still present", t => {
  const { events, record, setConsent } = mockTag(t);
  for (const raw of [null, "bad json", record(false), record(true, 0)]) {
    setConsent(raw);
    trackDownloadClick("/download/", "Download", "header");
    trackInstallCommandCopy({ product: "server", method: "helm" });
  }
  assert.deepEqual(events, []);
});

test("only direct server, CLI and Launcher binaries are artifact clicks", t => {
  const { events } = mockTag(t);
  for (const [url, product, platform, format] of [
    ["https://dl.rustfs.com/artifacts/rustfs/release/rustfs-linux-x86_64-musl-latest.zip", "server", "linux", "zip"],
    ["https://dl.rustfs.com/artifacts/rustfs/release/rustfs-linux-aarch64-gnu-v1.1.0.rpm", "server", "linux", "rpm"],
    ["https://github.com/rustfs/rustfs/releases/download/1.1.0/rustfs-macos-aarch64-v1.1.0.zip", "server", "macos", "zip"],
    ["https://github.com/rustfs/cli/releases/download/v0.1.40/rustfs-cli-linux-arm64-gnu-v0.1.40.tar.gz", "cli", "linux", "tar.gz"],
    ["https://github.com/rustfs/cli/releases/download/v0.1.40/rustfs-cli_0.1.40_amd64.deb", "cli", "linux", "deb"],
    ["https://github.com/rustfs/launcher/releases/latest/download/rustfs-launcher-windows-x86_64-latest-setup.exe", "launcher", "windows", "exe"],
  ]) {
    trackDownloadClick(url + "?private=test#more", "private", "/arbitrary-private-path/");
    assert.deepEqual(events.splice(0), [
      ["event", "download_click", { link_location: "page" }],
      ["event", "artifact_click", { product, platform, artifact_type: format }],
    ]);
  }
});

test("distinguishes public download CTAs without exporting URLs or arbitrary routes", t => {
  const { events } = mockTag(t);
  for (const [route, label] of [
    ["/", "home"], ["/pricing", "pricing"], ["/pricing/", "pricing"],
    ["/pricing/?private=test", "page"], ["/user/private", "page"], ["header", "header"],
  ]) {
    trackDownloadClick("/download/?private=test", "private", route);
    assert.deepEqual(events.splice(0), [
      ["event", "download_click", { link_location: label, link_url: "/download/" }],
    ]);
  }
});

test("catalog, fallbacks and ancillary files remain download clicks only", t => {
  const { events } = mockTag(t);
  for (const url of [
    "/download/server/?private=test",
    "https://github.com/rustfs/cli/releases/latest",
    "https://github.com/rustfs/rustfs/releases/tag/1.1.0",
    "https://github.com/rustfs/launcher/releases/latest/download/SHA256SUMS",
    "https://github.com/rustfs/rustfs/releases/download/1.1.0/release-evidence.zip",
    "https://dl.rustfs.com/artifacts/rustfs/release/rustfs-linux-gnu.zip.sha256",
    "https://dl.rustfs.com/artifacts/rustfs/packages/release/rustfs-linux-aarch64-gnu-v1.1.0.rpm",
    "https://example.org/rustfs/cli/releases/download/1.0.0/rustfs-cli-linux.tar.gz",
    "https://rustfs.com/docker-compose.yml",
    "https://charts.rustfs.com/",
    "https://hub.docker.com/r/rustfs/rustfs",
  ]) trackDownloadClick(url, "private", "download_catalog");

  assert.equal(events.length, 11);
  assert.ok(events.every(event => event[1] === "download_click"));
  assert.doesNotMatch(JSON.stringify(events), /private/);
});

test("install metadata contains only the selected product and installation method", t => {
  const { events } = mockTag(t);
  const command = { product: "cli", method: "homebrew", code: "private" } as const;
  trackInstallCommandCopy(command);
  assert.deepEqual(events, [["event", "install_command_copy", { product: "cli", install_method: "homebrew" }]]);
});

test("page context waits for a non-empty title and drops cancelled navigations", t => {
  const doc = { title: "Pricing", head: {} };
  const titles: string[] = [];
  let notify: (() => void) | undefined;
  class Observer {
    callback: () => void;
    constructor(callback: () => void) { this.callback = callback; }
    observe() { notify = this.callback; }
    disconnect() { notify = undefined; }
  }
  for (const [name, value] of Object.entries({ document: doc, MutationObserver: Observer })) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { configurable: true, value });
    t.after(() => {
      if (previous) Object.defineProperty(globalThis, name, previous);
      else Reflect.deleteProperty(globalThis, name);
    });
  }
  const record = (title: string) => titles.push(title);
  withPageTitle(record);
  doc.title = " ";
  const cancel = withPageTitle(record);
  notify?.();
  cancel?.();
  doc.title = "Abandoned";
  notify?.();
  doc.title = "";
  withPageTitle(record);
  doc.title = "Download";
  notify?.();
  notify?.();
  assert.deepEqual(titles, ["Pricing", "Download"]);
});

test("analytics excludes credentials, parameters and fragments from referrers", () => {
  const origin = "https://rustfs.com";
  assert.equal(analyticsReferrer(origin + "/demo/?q=test#hash", origin), origin + "/demo/");
  assert.equal(analyticsReferrer("https://user:pass@outside.example/personal?query=x#page", origin), "https://outside.example");
  assert.equal(analyticsReferrer("https://rustfs.com.example/security?x=1", origin), "https://rustfs.com.example");
  for (const url of ["", "invalid", "about:blank", "file:///tmp/test"]) {
    assert.equal(analyticsReferrer(url, origin), "");
  }
});

test("a new provider requires fresh permission while preserving previous refusals", () => {
  const old = (analytics: boolean) => JSON.stringify({ analytics, version: 1, updatedAt: new Date().toISOString() });
  assert.equal(parseConsent(old(true)), null);
  assert.equal(parseConsent(old(false))?.analytics, false);
});

test("rejects expired and future-dated decisions", t => {
  const { record } = mockTag(t);
  assert.equal(parseConsent(record(true, Date.now() + 60_000)), null);
  assert.equal(parseConsent(record(true, Date.now() - CONSENT_LIFETIME_MS)), null);
  assert.equal(parseConsent(record(true))?.analytics, true);
});

test("a readable stale grant cannot override a failed withdrawal or renewal", (t) => {
  const { events, record } = mockTag(t);
  let current = record(true);
  const denied = new Map<string, string>();
  let readOnly = true;
  const write = (value: string) => {
    if (readOnly) throw new DOMException("Read only", "SecurityError");
    current = value;
  };
  Object.assign(window, {
    localStorage: {
      getItem: () => current,
      setItem: (_: string, value: string) => write(value),
      removeItem: () => write(""),
    },
    sessionStorage: {
      getItem: (key: string) => denied.get(key),
      setItem: (key: string, value: string) => denied.set(key, value),
      removeItem: (key: string) => denied.delete(key),
    },
  });
  checkSavedConsent();
  assert.equal(getConsentSnapshot(), null);
  readOnly = false;
  assert.ok(persistConsent(true));
  for (const choice of [false, true]) {
    readOnly = true;
    assert.ok(getConsentSnapshot());
    assert.equal(persistConsent(choice), false);
    assert.equal(getConsentSnapshot(), null);
    assert.equal(denied.size, 1);
    trackDownloadClick("/download/", "Download", "header");
    assert.deepEqual(events, []);
    readOnly = false;
    assert.ok(persistConsent(true));
    assert.equal(denied.size, 0);
    assert.equal(parseConsent(getConsentSnapshot())?.analytics, true);
  }
});

test("an inaccessible session store does not suppress a verified local decision", t => {
  const { record } = mockTag(t);
  let value = record(false);
  Object.defineProperty(window, "sessionStorage", { get() { throw new DOMException("Disabled", "SecurityError"); } });
  Object.assign(window, {
    localStorage: {
      getItem: () => value,
      setItem: (_key: string, next: string) => { value = next; },
    },
  });
  for (const allowed of [true, false]) {
    assert.equal(persistConsent(allowed), true);
    assert.equal(parseConsent(getConsentSnapshot())?.analytics, allowed);
  }
});

test("a failed verification preserves a concurrent decision", t => {
  const { record } = mockTag(t);
  const other = record(false, Date.now() - 2);
  let value: string | null = other;
  let race = true;
  Object.assign(window, {
    localStorage: {
      getItem: () => value,
      setItem: (_key: string, next: string) => { value = race ? other : next; },
      removeItem: () => { value = null; },
    },
  });
  assert.equal(persistConsent(true), false);
  assert.equal(value, other);
  assert.equal(getConsentSnapshot(), null);
  race = false;
  assert.equal(persistConsent(false), true);
});
