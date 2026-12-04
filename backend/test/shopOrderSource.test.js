import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { HEARD_FROM, normalizeHeardFrom, normalizeReferral } from "../routes/api/v1/utils/shopOrderSource.js";
import { shopPurchasesSchema } from "../schemas/schemas.js";

describe("shop order source", () => {
  it("keeps only well-formed tracked-link codes", () => {
    assert.equal(normalizeReferral(" Reel-Nov8 "), "reel-nov8");
    for (const bad of ["", "-reel", "reel-", "a b", "x".repeat(41), "<script>", 42, null]) {
      assert.equal(normalizeReferral(bad), null, String(bad));
    }
  });

  it("keeps only the checkout answers it offers", () => {
    assert.equal(normalizeHeardFrom("discord"), "discord");
    for (const bad of ["Discord", "tiktok", "", null, 3]) assert.equal(normalizeHeardFrom(bad), null, String(bad));
  });

  it("accepts the same checkout answers the purchase schema stores", () => {
    assert.deepEqual(shopPurchasesSchema.path("heardFrom").enumValues.filter(Boolean), HEARD_FROM);
  });
});
