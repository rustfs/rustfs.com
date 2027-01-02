const sites = new Set(["https://play.rustfs.com", "https://demo.rustfs.com"]);
const asset = "/rustfs/console/__rustfs-public-visit.v1";
const injection = '<link rel="stylesheet" href="' + asset + '.css" referrerpolicy="no-referrer">' +
  '<script defer data-rustfs-public-entry src="' + asset + '.js" referrerpolicy="no-referrer"></script>';

function privateRequest(headers) {
  for (const name of headers.keys()) {
    if (/^(authorization|proxy-authorization|range|upgrade|purpose|sec-purpose|rsc|signature|signature-input|cf-access-.+|next-router-.+)$/i.test(name)) return true;
    if (name.startsWith("x-") && !["x-forwarded-for", "x-forwarded-proto", "x-real-ip"].includes(name)) return true;
  }
  // Allow known anonymous cookies only. Leave any app/session cookies to the origin.
  const cookies = headers.get("cookie");
  return cookies && cookies.split(";").some(part =>
    !/^(?:__Secure-rfs-ph(?:-session)?|__Host-rustfs-analytics-off|__cf_bm|cf_clearance|_ga(?:_[A-Za-z0-9]+)?)=/.test(part.trim())
  );
}

export function classify(request) {
  const { method, url, headers } = request;
  if (method !== "GET") return null;
  const site = new URL(url).origin;
  if (!sites.has(site)) return null;
  const entry = site + "/rustfs/console/";
  if (url !== entry && url !== site + asset + ".js" && url !== site + asset + ".css") return null;
  if (privateRequest(headers)) return null;
  const dest = headers.get("sec-fetch-dest");
  if (url === entry && dest === "document" &&
      headers.get("sec-fetch-mode") === "navigate" &&
      /(?:^|,)\s*text\/html(?:[;,]|$)/i.test(headers.get("accept") || "")) {
    return "document";
  }
  if (headers.get("sec-fetch-site") !== "same-origin") return null;
  if (url === site + asset + ".js" && dest === "script") return "script";
  if (url === site + asset + ".css" && dest === "style") return "style";
  return null;
}

function publicHtml(response, entry) {
  const headers = response.headers;
  if (response.status !== 200 || response.redirected || (response.url && response.url !== entry)) return false;
  if (!/^text\/html(?:\s*;|$)/i.test(headers.get("content-type") || "")) return false;
  if (/no-transform/i.test(headers.get("cache-control") || "")) return false;
  for (const name of headers.keys()) {
    if (/^(content-disposition|content-range|content-security-policy|set-cookie|www-authenticate|x-amz-.+|x-minio-.+|x-rustfs-.+)$/i.test(name)) return false;
  }
  return true;
}

export async function handle(request, origin, assets) {
  const kind = classify(request);
  if (!kind) return origin(request);
  if (kind !== "document") {
    return new Response(assets[kind], { headers: {
      "Content-Type": (kind === "script" ? "text/javascript" : "text/css") + "; charset=utf-8",
      "Cache-Control": "private, no-store",
      "Cross-Origin-Resource-Policy": "same-origin",
      "X-Content-Type-Options": "nosniff",
    } });
  }

  const response = await origin(request);
  if (!publicHtml(response, request.url)) return response;
  // Match the public Next.js shell, never an arbitrary HTML response.
  let manifest = false;
  const result = new HTMLRewriter()
    .on('head link[rel="manifest"][href="/rustfs/console/manifest.webmanifest"]', {
      element() { manifest = true; },
    })
    .on("body.console-ui", {
      element(body) {
        if (manifest) body.append(injection, { html: true });
        manifest = false;
      },
    })
    .transform(response);
  result.headers.set("Cache-Control", "private, no-store");
  for (const header of ["ETag", "Content-Length", "Content-MD5", "Last-Modified"]) {
    result.headers.delete(header);
  }
  return result;
}
