import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { submitIndexNow } from "./submit-indexnow.mjs";

const proof = "a".repeat(32);
function fixture(t, urls = ["https://rustfs.com/"]) {
  const dir = mkdtempSync(join(tmpdir(), "indexnow-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const write = (name, text) => writeFileSync(join(dir, name), text);
  write("sitemap.xml", "<urlset>" + urls.map(url => `<url><loc>${url}</loc></url>`).join("") + "</urlset>");
  return { dir, write };
}

test("an empty secret uses the matching public proof and sends the site's URLs once", async t => {
  const url = "https://rustfs.com/download/";
  const { dir, write } = fixture(t, [url, url]);
  write("llms.txt", "unrelated");
  write(proof + ".txt", proof + "\n");
  const send = t.mock.fn(async (endpoint, request) => {
    assert.equal(endpoint, "https://api.indexnow.org/indexnow");
    assert.equal(request.method, "POST");
    assert.equal(request.redirect, "error");
    assert.deepEqual(JSON.parse(request.body), {
      host: "rustfs.com", key: proof, keyLocation: "https://rustfs.com/" + proof + ".txt", urlList: [url],
    });
    return { status: 202 };
  });
  assert.deepEqual(await submitIndexNow({ dir, configuredKey: "", send }), { status: 202, count: 1 });
  assert.equal(send.mock.callCount(), 1);
});

test("an explicit key takes priority and HTTP 200 succeeds", async t => {
  const { dir, write } = fixture(t);
  write(proof + ".txt", proof);
  const send = async (_, request) => {
    assert.equal(JSON.parse(request.body).key, "mock-configured");
    return { status: 200 };
  };
  assert.equal((await submitIndexNow({ dir, configuredKey: "mock-configured", send })).status, 200);
});

test("absent, mismatched and ambiguous public proofs fail before submission", async t => {
  const { dir, write } = fixture(t);
  const send = t.mock.fn();
  await assert.rejects(submitIndexNow({ dir, send }), /Expected one/);
  write(proof + ".txt", "different");
  await assert.rejects(submitIndexNow({ dir, send }), /does not match/);
  write("b".repeat(32) + ".txt", "b".repeat(32));
  await assert.rejects(submitIndexNow({ dir, send }), /Expected one/);
  assert.equal(send.mock.callCount(), 0);
});

test("an empty or off-site sitemap never submits a partial batch", async t => {
  const send = t.mock.fn();
  for (const urls of [[], ["https://rustfs.com/", "https://rustfs.com.example/"], ["http://rustfs.com/"]]) {
    const { dir } = fixture(t, urls);
    await assert.rejects(submitIndexNow({ dir, configuredKey: proof, send }), /sitemap/);
  }
  assert.equal(send.mock.callCount(), 0);
});

test("anything other than 200 or 202 fails without logging the response body", async t => {
  const { dir } = fixture(t);
  for (const status of [201, 204, 301, 400, 403, 422, 429, 500]) {
    const send = async () => ({ status });
    await assert.rejects(submitIndexNow({ dir, configuredKey: proof, send }), new RegExp("HTTP " + status));
  }
});
