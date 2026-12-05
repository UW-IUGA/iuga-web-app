import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DROP_UNIT_CAP, unitCapFor } from "../routes/api/v1/utils/shopHolds.js";

describe("unitCapFor", () => {
  it("caps each finals tier at the bags on hand and every other product at the 24-unit cap", () => {
    assert.equal(unitCapFor("finals-care-bag-tier-1"), 52);
    assert.equal(unitCapFor("finals-care-bag-tier-2"), 48);
    assert.equal(unitCapFor("info-hoodie"), DROP_UNIT_CAP);
  });
});
