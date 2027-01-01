// Run after the static export. Keep remote checks out of offline builds.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const origin = "https://trust.rustfs.com/";
const catalog = JSON.parse(readFileSync("out/.well-known/api-catalog", "utf8"));
const portal = catalog.linkset.find(entry => entry.anchor === origin);
assert.ok(portal, "Missing Trust portal");

async function check(url, type) {
  const response = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(20000) });
  assert.equal(response.status, 200, url);
  assert.equal(response.headers.get("content-type")?.split(";")[0], type, url);
  if (type === "text/html") {
    assert.match(await response.text(), /<title>[^<]*RustFS/i, url);
    console.log(url, type);
    return;
  }
  const records = await response.json();
  assert.ok(Array.isArray(records) && records.length, url);
  for (const record of records) {
    // Legacy release snapshots store the file ID in "date". Trust publishes
    // the actual day in the snapshot heading, independently of the build time.
    const date = record.kind === "snapshot" && record.date === record.id
      ? record.title.match(/,\s*(\d{4}-\d{2}-\d{2})\)/)?.[1]
      : record.date;
    assert.ok(record.id && /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date)), url);
    if (url.endsWith("/reports.json")) {
      // Older snapshots without an Actions URL carry their method and environment.
      assert.ok(record.version && (record.run_url || (record.environment && record.method)), record.id);
    } else {
      assert.ok(record.sections?.length, record.id);
      for (const section of record.sections) {
        assert.ok(section.run_url && section.result, record.id);
      }
    }
  }
  console.log(url, type, records.length, "records");
}

await check(portal.anchor, "text/html");
for (const path of ["reports.json", "test-results.json"]) {
  const ref = portal.describedby.find(entry => entry.href === origin + path);
  assert.equal(ref?.type, "application/json", path);
  await check(ref.href, ref.type);
}
