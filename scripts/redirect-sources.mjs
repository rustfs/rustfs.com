import fs from "node:fs";

export function parseRedirectSources(rules) {
  const sources = new Set();
  for (const line of rules.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const [source, , status] = trimmed.split(/\s+/);
    if (source && !source.includes("*") && /^3\d\d!?$/.test(status ?? "")) {
      sources.add(source);
    }
  }
  return sources;
}

export function readRedirectSources() {
  return parseRedirectSources(fs.readFileSync(new URL("../public/_redirects", import.meta.url), "utf8"));
}
