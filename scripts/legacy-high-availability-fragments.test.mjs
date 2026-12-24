import assert from "node:assert/strict";
import test from "node:test";

import { legacyHighAvailabilityDestination } from "../app/product/data-resilience/legacy-high-availability.ts";

test("retired high availability fragments point to the relevant replacement", () => {
  assert.equal(legacyHighAvailabilityDestination("#distributed-deployment"), "/product/data-resilience/#erasure-coding");
  assert.equal(legacyHighAvailabilityDestination("#ec-configuration"), "/product/data-resilience/#erasure-coding");
  assert.equal(legacyHighAvailabilityDestination("#elastic-scaling"), "/product/pool-expansion/");
  assert.equal(legacyHighAvailabilityDestination("#node-healing"), "/product/data-resilience/#self-healing");
});

test("other fragments are not redirected", () => {
  for (const hash of ["", "#erasure-coding", "#self-healing", "#toString"]) {
    assert.equal(legacyHighAvailabilityDestination(hash), undefined);
  }
});
