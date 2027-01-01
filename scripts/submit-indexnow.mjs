import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const host = "rustfs.com";
const origin = "https://" + host;

function verificationKey(dir, configured) {
  const key = configured?.trim();
  if (key) {
    if (!/^[a-zA-Z0-9-]{8,128}$/.test(key)) throw new Error("Invalid INDEXNOW_KEY format");
    return key;
  }

  const files = readdirSync(dir, { withFileTypes: true })
    .filter(file => file.isFile() && /^[a-f0-9]{32}\.txt$/i.test(file.name));
  if (files.length !== 1) throw new Error("Expected one IndexNow verification file in the export root");
  const name = files[0].name;
  let proof;
  try {
    proof = readFileSync(join(dir, name), "utf8").trim();
  } catch {
    throw new Error("Cannot read the IndexNow verification file");
  }
  if (proof !== name.slice(0, -4)) throw new Error("IndexNow verification file does not match its name");
  return proof;
}

export async function submitIndexNow({ dir, configuredKey, send }) {
  const key = verificationKey(dir, configuredKey);
  const sitemap = readFileSync(join(dir, "sitemap.xml"), "utf8");
  const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, loc]) => loc.trim().replaceAll("&amp;", "&"));
  if (!urls.length || urls.length !== (sitemap.match(/<url>/g) ?? []).length) {
    throw new Error("Empty or incomplete IndexNow sitemap");
  }
  if (!urls.every(url => url.startsWith(origin + "/") && URL.canParse(url) && new URL(url).origin === origin)) {
    throw new Error("IndexNow requires HTTPS sitemap URLs on rustfs.com");
  }

  const urlList = [...new Set(urls)];
  const response = await send("https://api.indexnow.org/indexnow", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ host, key, keyLocation: origin + "/" + key + ".txt", urlList }),
    redirect: "error",
    signal: AbortSignal.timeout(30000),
  });
  if (![200, 202].includes(response.status)) throw new Error("IndexNow rejected submission: HTTP " + response.status);
  return { status: response.status, count: urlList.length };
}

if (import.meta.main) {
  const result = await submitIndexNow({ dir: "out", configuredKey: process.env.INDEXNOW_KEY, send: fetch });
  console.log("IndexNow HTTP", result.status, "for", result.count, "URLs");
}
