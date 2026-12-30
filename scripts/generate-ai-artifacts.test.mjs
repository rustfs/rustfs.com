import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const OUT_DIR = path.resolve("out");

test("generated rustfs.com AI-Native artifacts in out/ are valid, lossless GFM, factual, and SHA-256 verified", () => {
  assert.ok(fs.existsSync(OUT_DIR), "out/ must exist (run pnpm run build first)");

  const required = [
    "llms.txt",
    "llms-full.txt",
    "index.md",
    "agent/index.html",
    "agents/index.json",
    "pricing/index.md",
    "download/index.md",
    "erasure-code-calculator/index.md",
    "rustfs-config-generator/index.md",
    "product/rdma/index.md",
    "blog/migrating-from-minio-to-rustfs-a-technical-guide/index.md",
    ".well-known/agent-skills/index.json",
    ".well-known/agent-skills/rustfs-deploy/SKILL.md",
    ".well-known/agent-skills/rustfs-s3-migrate/SKILL.md",
    ".well-known/api-catalog",
    "robots.txt",
    "sitemap.xml",
  ];

  for (const rel of required) {
    const full = path.join(OUT_DIR, rel);
    assert.ok(fs.existsSync(full), `missing generated artifact: out/${rel}`);
    assert.ok(fs.statSync(full).size > 0, `empty generated artifact: out/${rel}`);
  }

  // Must NOT generate fake static A2A agent-card.json
  assert.equal(fs.existsSync(path.join(OUT_DIR, ".well-known/agent-card.json")), false);

  // 1. Verify homepage & product Markdown contain zero 3D cube UI noise or glued Product<Name> strings
  const homeMd = fs.readFileSync(path.join(OUT_DIR, "index.md"), "utf8");
  assert.doesNotMatch(homeMd, /Drag or use the arrow keys to rotate/i);
  const rdmaMd = fs.readFileSync(path.join(OUT_DIR, "product/rdma/index.md"), "utf8");
  assert.doesNotMatch(rdmaMd, /^ProductS3/m);

  // 2. Verify MDX blog post preserves intact GFM pipe tables (`| Page | Use it for |`)
  const migrationMd = fs.readFileSync(
    path.join(OUT_DIR, "blog/migrating-from-minio-to-rustfs-a-technical-guide/index.md"),
    "utf8",
  );
  assert.match(migrationMd, /source_mode: "mdx-source"/);
  assert.match(migrationMd, /\|\s*Page\s*\|\s*Use it for\s*\|/);
  assert.match(migrationMd, /```yaml/);

  // 3. Verify deterministic engineering specs for EC Calculator & Config Generator
  const ecMd = fs.readFileSync(path.join(OUT_DIR, "erasure-code-calculator/index.md"), "utf8");
  assert.match(ecMd, /source_mode: "deterministic-spec"/);
  assert.match(ecMd, /C_usable = C_raw \* \(K \/ \(K \+ M\)\)/);
  const cfgMd = fs.readFileSync(path.join(OUT_DIR, "rustfs-config-generator/index.md"), "utf8");
  assert.match(cfgMd, /RUSTFS_VOLUMES/);
  assert.match(cfgMd, /RUSTFS_KMS_VAULT_ADDRESS/);
  assert.match(cfgMd, /chmod 600/);

  // 4. Verify SKILL.md files have zero factual errors (no "zero-downtime" promise, no `rc mirror`, no "100%")
  const migrateSkill = fs.readFileSync(
    path.join(OUT_DIR, ".well-known/agent-skills/rustfs-s3-migrate/SKILL.md"),
    "utf8",
  );
  assert.doesNotMatch(migrateSkill, /zero-downtime/i);
  assert.doesNotMatch(migrateSkill, /rc mirror/i);
  assert.match(migrateSkill, /mc mirror --overwrite/);
  assert.match(migrateSkill, /does not promise zero downtime/i);

  const deploySkill = fs.readFileSync(
    path.join(OUT_DIR, ".well-known/agent-skills/rustfs-deploy/SKILL.md"),
    "utf8",
  );
  assert.doesNotMatch(deploySkill, /100%/);
  assert.match(deploySkill, /curl -O https:\/\/rustfs\.com\/install_rustfs\.sh/);
  assert.match(deploySkill, /S3 Tables \(Preview\)/);
  assert.match(deploySkill, /KV Cache Buckets \(Alpha\)/);
  assert.match(deploySkill, /Hot Pool Expansion \(Beta\)/);

  // 5. Verify Agent Skills SHA-256 digests match SKILL.md files byte-for-byte
  const skillsIndex = JSON.parse(
    fs.readFileSync(path.join(OUT_DIR, ".well-known/agent-skills/index.json"), "utf8"),
  );
  assert.equal(skillsIndex.$schema, "https://schemas.agentskills.io/discovery/0.2.0/schema.json");
  assert.equal(skillsIndex.skills.length, 2);
  for (const entry of skillsIndex.skills) {
    const rel = new URL(entry.url).pathname.replace(/^\//, "");
    const raw = fs.readFileSync(path.join(OUT_DIR, rel), "utf8");
    const expected = "sha256:" + crypto.createHash("sha256").update(raw, "utf8").digest("hex");
    assert.equal(entry.digest, expected, `digest mismatch for ${entry.name}`);
  }

  // 6. Verify RFC 9727 api-catalog
  const catalog = JSON.parse(fs.readFileSync(path.join(OUT_DIR, ".well-known/api-catalog"), "utf8"));
  assert.ok(Array.isArray(catalog.linkset) && catalog.linkset.length >= 3);
});
