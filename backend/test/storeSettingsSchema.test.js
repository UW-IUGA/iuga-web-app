import assert from "node:assert/strict";
import { describe, it } from "node:test";
import mongoose from "mongoose";
import * as schemas from "../schemas/index.js";

const StoreSettings = mongoose.model("StoreSettingsSchemaCheck", schemas.StoreSettings);

describe("store settings schema", () => {
  it("defaults to open checkout, no pickup, and the code limit", () => {
    const settings = new StoreSettings({});
    assert.equal(settings.validateSync(), undefined);
    assert.equal(settings.key, "shop");
    assert.equal(settings.checkout.paused, false);
    assert.equal(settings.checkout.pausesAt, null);
    assert.deepEqual(settings.pickup.slots.toObject(), []);
    assert.equal(settings.limits.defaultPerStudent, null);
    assert.equal(settings.limits.bySku.size, 0);
  });

  it("refuses a product limit below 1", () => {
    const error = new StoreSettings({ limits: { bySku: { "info-crewneck": 0 } } }).validateSync();
    assert.ok(error?.errors["limits.bySku.info-crewneck"]);
  });

  it("refuses a default limit below 1", () => {
    const error = new StoreSettings({ limits: { defaultPerStudent: 0 } }).validateSync();
    assert.ok(error?.errors["limits.defaultPerStudent"]);
  });

  it("accepts a product's own limit", () => {
    const settings = new StoreSettings({ limits: { defaultPerStudent: 5, bySku: { "info-crewneck": 2 } } });
    assert.equal(settings.validateSync(), undefined);
    assert.equal(settings.limits.bySku.get("info-crewneck"), 2);
  });
});
