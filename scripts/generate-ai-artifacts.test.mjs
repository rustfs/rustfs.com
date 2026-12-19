import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const OUT_DIR = path.resolve("out");

test("generated rustfs.com AI-Native artifacts in out/ are valid, clean, and SHA-256 verified", () => {
  assert.ok(fs.existsSync(OUT_DIR), "out/ must exist (run pnpm run build first)");

  const required = [
    "llms.txt",
    "llms-full.txt",
    "index.md",
    "agent/index.html",
    "agents/index.json",
    "pricing/index.md",
    "download/index.md",
    "product/rdma/index.md",
    ".well-known/agent-skills/index.json",
    ".well-known/agent-skills/rustfs-deploy/SKILL.md",
    ".well-known/agent-skills/rustfs-s3-migrate/SKILL.md",
    ".well-known/api-catalog",
    ".well-known/agent-card.json",
    "robots.txt",
    "sitemap.xml",
  ];

  for (const rel of required) {
    const full = path.join(OUT_DIR, rel);
    assert.ok(fs.existsSync(full), `missing generated artifact: out/${rel}`);
    assert.ok(fs.statSync(full).size > 0, `empty generated artifact: out/${rel}`);
  }

  // Verify Markdown mirrors contain clean YAML frontmatter and zero <script> leaks
  for (const mdRel of ["index.md", "pricing/index.md", "product/rdma/index.md"]) {
    const md = fs.readFileSync(path.join(OUT_DIR, mdRel), "utf8");
    assert.ok(md.startsWith("---\n"), `${mdRel} must start with YAML frontmatter`);
    assert.match(md, /license: "Apache-2\.0"/);
    assert.doesNotMatch(md, /<script\b/i, `${mdRel} must not contain raw <script> tags`);
  }

  // Verify agents/index.json
  const index = JSON.parse(fs.readFileSync(path.join(OUT_DIR, "agents/index.json"), "utf8"));
  assert.equal(index.site, "https://rustfs.com");
  assert.ok(index.totalPages >= 15, `expected >= 15 indexed pages, got ${index.totalPages}`);
  assert.ok(
    index.pages.every((p) => p.savingsPct > 50),
    "Markdown mirrors should meaningfully reduce byte size compared to full HTML",
  );

  // Verify Agent Skills SHA-256 digests match SKILL.md files byte-for-byte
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

  // Verify RFC 9727 api-catalog
  const catalog = JSON.parse(fs.readFileSync(path.join(OUT_DIR, ".well-known/api-catalog"), "utf8"));
  assert.ok(Array.isArray(catalog.linkset) && catalog.linkset.length >= 3);
});
