import assert from "node:assert/strict";
import test from "node:test";

import { legacyDataManagementDestination } from "../app/product/data-management/legacy-fragments.ts";

test("legacy data management fragments point to their new sections", () => {
  assert.equal(legacyDataManagementDestination("#on-demand-migration"), "/product/object-storage-migration/#on-demand-migration");
  assert.equal(legacyDataManagementDestination("#kv-bucket"), "/product/rdma/#kv-bucket");
});

test("other fragments are not redirected", () => {
  for (const hash of ["", "#s3", "#s3-tables", "#tiered-storage", "#toString"]) {
    assert.equal(legacyDataManagementDestination(hash), undefined);
  }
});
