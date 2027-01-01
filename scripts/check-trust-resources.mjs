// This network check runs after the static export, outside the offline build.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";

const origin = "https://trust.rustfs.com/";
const catalog = JSON.parse(readFileSync("out/.well-known/api-catalog", "utf8"));
const api = catalog.linkset.find(entry => entry.anchor === origin + "api/v1/summary.json");
assert.ok(api, "Missing Trust summary");
const links = [...api["service-doc"], ...api.describedby, { href: api.anchor, type: "application/json" }];

async function check(path, type) {
  const url = origin + path;
  assert.ok(links.some(ref => ref.href === url && ref.type === type), url);
  let response;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      response = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(20000) });
      if (response.status < 500) break;
    } catch (error) {
      if (attempt === 2) throw error;
    }
    await delay(1000 * (attempt + 1));
  }
  assert.equal(response.status, 200, url);
  assert.equal(response.headers.get("content-type")?.split(";")[0], type, url);
  console.log(url, type);
  return type === "application/json" ? response.json() : response.text();
}

const [home, agent, index, summary, benchmarks, tests] = await Promise.all([
  check("", "text/html"),
  check("agent/", "text/html"),
  check("llms.txt", "text/markdown"),
  check("api/v1/summary.json", "application/json"),
  check("reports.json", "application/json"),
  check("test-results.json", "application/json"),
]);
assert.match(home, /<title>[^<]*RustFS/i);
assert.ok(agent.includes("/api/v1/summary.json") && agent.includes("/llms.txt"));
assert.ok(index.includes(api.anchor) && index.includes(origin + "reports.json") && index.includes(origin + "test-results.json"));
assert.ok(Array.isArray(benchmarks) && benchmarks.length && Array.isArray(tests) && tests.length);
assert.equal(summary.counts.benchmark_reports, benchmarks.length);
assert.equal(summary.counts.daily_test_reports, tests.length);

const latest = summary.latest_benchmark;
const source = benchmarks.find(row => row.id === latest.id);
assert.ok(source?.version && source.kind === "nightly" && latest.source);
assert.equal(latest.date, source.date);
assert.ok(Number.isFinite(Date.parse(latest.date)));
for (const op of ["get", "put", "mixed"]) {
  assert.ok(latest[op].length);
  for (const row of latest[op]) {
    const record = source[op].find(raw => raw.size === row.size);
    assert.ok(record && Number.isFinite(record.throughput_mib), op + " " + row.size);
    assert.equal(row.throughput_mib_s, record.throughput_mib);
    assert.equal(row.obj_per_sec, record.obj_per_sec);
    if (row.p99_ms != null) assert.equal(row.p99_ms, record.p99_ms);
  }
}
assert.ok(Object.keys(summary.tracks).length);
for (const track of Object.values(summary.tracks)) {
  const daily = tests.find(row => row.id === track.id);
  assert.ok(track.source && daily?.sections.length && daily.sections.every(section => section.run_url && section.result));
  assert.equal(track.date, daily.date);
}
console.log("Matched", source.id, "and", Object.keys(summary.tracks).length, "test tracks to source records.");
