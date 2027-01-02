export const ANALYTICS_EVENTS = {
  installCommandCopy: "install_command_copy",
  artifactClick: "artifact_click",
  demoCtaClick: "demo_cta_click",
  liveDemoOpen: "live_demo_open",
  downloadClick: "download_click",
  contactFormSubmitSuccess: "contact_form_submit_success",
} as const;

export type AnalyticsEventName = (typeof ANALYTICS_EVENTS)[keyof typeof ANALYTICS_EVENTS];

export type AnalyticsParams = Record<string, string>;

export const CONSENT_STORAGE_KEY = 'rustfs-cookie-consent'
export const CONSENT_VERSION = 2
export const CONSENT_LIFETIME_MS = 180 * 24 * 60 * 60 * 1000

export type ConsentRecord = {
  analytics: boolean
  updatedAt: string
  version: typeof CONSENT_VERSION
}

const WITHDRAWN_KEY = CONSENT_STORAGE_KEY + '-withdrawn'
const DENIAL_COOKIE = '__Host-rustfs-analytics-off'
let blockedInDocument = false

function hasWithdrawal() {
  if (blockedInDocument) return true
  try {
    if (window.sessionStorage?.getItem(WITHDRAWN_KEY)) return true
  } catch { /* Session storage is optional. */ }
  if (typeof document === 'undefined') return false
  try {
    return document.cookie.split(';').some(item => item.trim() === DENIAL_COOKIE + '=1')
  } catch {
    return true
  }
}

function setDenialCookie(denied: boolean) {
  if (typeof document === 'undefined') return
  try {
    const age = denied ? CONSENT_LIFETIME_MS / 1000 : 0
    document.cookie = `${DENIAL_COOKIE}=1; Max-Age=${age}; Path=/; Secure; SameSite=Lax`
  } catch { /* Keep the in-memory and session safeguards. */ }
}

export function getConsentSnapshot() {
  try {
    if (hasWithdrawal()) return null
    const record = window.localStorage.getItem(CONSENT_STORAGE_KEY)
    // Let the external store see expiry even if storage cannot be cleared.
    return parseConsent(record) ? record : null
  } catch {
    return null
  }
}

// Before restoring an existing grant, make sure it can still be withdrawn.
// Use a separate key so a concurrent change to the real record is never lost.
export function checkSavedConsent() {
  if (!parseConsent(getConsentSnapshot())?.analytics) return
  // Tabs opened together must not remove each other's temporary entries.
  const key = CONSENT_STORAGE_KEY + '-check-' + Math.random().toString(36).slice(2)
  try {
    window.localStorage.setItem(key, '1')
    const written = window.localStorage.getItem(key) === '1'
    window.localStorage.removeItem(key)
    if (written && window.localStorage.getItem(key) === null) return
  } catch { /* The browser only permits reads. */ }
  blockConsentForVisit()
}

export function persistConsent(analytics: boolean) {
  const consent: ConsentRecord = {
    analytics,
    updatedAt: new Date().toISOString(),
    version: CONSENT_VERSION,
  }
  const value = JSON.stringify(consent)
  try {
    window.localStorage.setItem(CONSENT_STORAGE_KEY, value)
    const current = window.localStorage.getItem(CONSENT_STORAGE_KEY)
    if (current === value) {
      try { window.sessionStorage?.removeItem(WITHDRAWN_KEY) } catch { /* Optional. */ }
      setDenialCookie(false)
      blockedInDocument = false
      if (getConsentSnapshot() === value) return true
    }
  } catch { /* A read-only store may still return a previous grant. */ }

  // Do not delete another tab's decision after a concurrent write. A
  // host-only denial also protects a new tab after storage recovers.
  blockConsentForVisit()
  setDenialCookie(true)
  return false
}

export function blockConsentForVisit() {
  blockedInDocument = true
  try { window.sessionStorage?.setItem(WITHDRAWN_KEY, '1') } catch { /* Remain off in memory. */ }
}

export function parseConsent(rawConsent: string | null | undefined): ConsentRecord | null {
  if (!rawConsent) return null

  try {
    const consent = JSON.parse(rawConsent) as Partial<ConsentRecord> & { version?: number }
    // A grant for Google alone cannot authorize another provider. Preserve
    // earlier refusals without extending their expiry.
    if ((consent.version as number) === 1 && consent.analytics === false) consent.version = CONSENT_VERSION
    const updatedAt = Date.parse(consent.updatedAt ?? '')

    if (
      consent.version !== CONSENT_VERSION ||
      typeof consent.analytics !== 'boolean' ||
      !Number.isFinite(updatedAt) ||
      updatedAt > Date.now() ||
      Date.now() - updatedAt >= CONSENT_LIFETIME_MS
    ) {
      return null
    }

    return consent as ConsentRecord
  } catch {
    return null
  }
}

// Cross-origin referrers can include personal paths. Keep just the source
// origin. Internal navigation needs the path, never the query or fragment.
export function analyticsReferrer(referrer: string, origin: string): string {
  if (!referrer) return "";
  try {
    const url = new URL(referrer);
    if (url.protocol !== "http:" && url.protocol !== "https:") return "";
    return url.origin === origin ? origin + url.pathname : url.origin;
  } catch {
    return "";
  }
}

export function isDemoHref(href: string) {
  const path = href.split(/[?#]/, 1)[0] ?? "";
  const normalized = path.length > 1 && path.endsWith("/") ? path.slice(0, -1) : path;
  return normalized === "/demo";
}

declare global {
  interface Window {
    RustFSPostHog?: {
      capture: (event: AnalyticsEventName | '$pageview', path: string, params?: AnalyticsParams) => void
      reset: () => void
    }
  }
}

export function capturePostHog(event: AnalyticsEventName | '$pageview', path: string, params?: AnalyticsParams) {
  if (!window.RustFSPostHog || !parseConsent(getConsentSnapshot())?.analytics) return
  // A missing URL can contain arbitrary private text. Never forward it.
  const missing = document.title === 'Page Not Found | RustFS' || document.querySelector('meta[name="robots"][content*="noindex"]')
  window.RustFSPostHog.capture(event, missing ? '/404' : path, params)
}

export function trackAnalyticsEvent(eventName: AnalyticsEventName, params: AnalyticsParams = {}) {
  if (typeof window === "undefined" || !parseConsent(getConsentSnapshot())?.analytics) {
    return;
  }

  window.gtag?.("event", eventName, params);
  if (window.RustFSPostHog) capturePostHog(eventName, window.location.pathname, params);
}

const INSTALL_METHODS = [
  "script", "binary", "deb", "rpm", "homebrew", "scoop", "helm", "operator", "docker", "compose",
] as const;

export type InstallCommand = {
  product: "server" | "cli";
  method: typeof INSTALL_METHODS[number];
};

export function trackInstallCommandCopy({ product, method }: InstallCommand) {
  if ((product === "server" || product === "cli") && INSTALL_METHODS.includes(method)) {
    trackAnalyticsEvent(ANALYTICS_EVENTS.installCommandCopy, { product, install_method: method });
  }
}

// Classify direct installers locally. Release pages, checksums, manifests and
// source archives are still download clicks, but do not identify a binary.
function classifyArtifact(href: string) {
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return null;
  }

  const mirror = url.origin === "https://dl.rustfs.com" &&
    /^\/artifacts\/rustfs\/release\/[^/]+$/.test(url.pathname);
  const github = url.origin === "https://github.com" &&
    url.pathname.match(/^\/rustfs\/(rustfs|cli|launcher)\/releases\/(?:download\/[^/]+|latest\/download)\/[^/]+$/);
  if (!mirror && !github) return null;

  const name = url.pathname.split("/").at(-1) ?? "";
  const product = github && github[1] === "cli" ? "cli"
    : github && github[1] === "launcher" ? "launcher" : "server";
  if (product === "cli" && !/^(rustfs-cli|rc)[-_]/.test(name)) return null;
  if (product === "server" && !/^rustfs-(linux|windows|macos|darwin)-/.test(name)) return null;
  if (product === "launcher" && !/^rustfs-launcher-windows-.*-setup\.exe$/.test(name)) return null;

  const format = (["tar.gz", "zip", "deb", "rpm", "exe"] as const).find(ext => name.endsWith("." + ext));
  if (!format) return null;
  const platform = /-windows-/.test(name) ? "windows" : /-(macos|darwin)-/.test(name) ? "macos" : "linux";
  return { product, platform, artifact_type: format };
}

const DOWNLOAD_LOCATIONS = new Set([
  "header", "footer", "download_catalog", "server_artifact", "server_package", "rc_package",
  "windows_launcher", "windows_launcher_repo", "windows_launcher_releases", "windows_launcher_checksums",
  "linux_x86_64", "linux_aarch64", "macos_aarch64", "macos_x86_64", "windows_x86_64",
  "docker_hub", "docker_compose", "helm_charts",
]);

const DOWNLOAD_PAGES = new Map([
  ["/", "home"],
  ["/pricing", "pricing"],
  ["/pricing/", "pricing"],
]);

export function trackDownloadClick(linkUrl: string, _linkText: string, linkLocation: string) {
  // Never forward DOM text, arbitrary routes, query parameters or filenames.
  const link_location = DOWNLOAD_LOCATIONS.has(linkLocation) ? linkLocation : DOWNLOAD_PAGES.get(linkLocation) ?? "page";
  const params: AnalyticsParams = { link_location };
  const path = linkUrl.split(/[?#]/, 1)[0];
  if (["/download/", "/download/server/", "/download/cli/"].includes(path)) {
    params.link_url = path;
  }
  trackAnalyticsEvent(ANALYTICS_EVENTS.downloadClick, params);
  const artifact = classifyArtifact(linkUrl);
  if (artifact) trackAnalyticsEvent(ANALYTICS_EVENTS.artifactClick, artifact);
}

// During a client navigation Next can remove the old title before inserting
// the new one. Only observe this short gap, and stop on navigation or unmount.
export function withPageTitle(ready: (title: string) => void) {
  const title = document.title.trim();
  if (title) {
    ready(title);
    return;
  }
  const observer = new MutationObserver(() => {
    const title = document.title.trim();
    if (!title) return;
    observer.disconnect();
    ready(title);
  });
  observer.observe(document.head, { childList: true, subtree: true, characterData: true });
  return () => observer.disconnect();
}
