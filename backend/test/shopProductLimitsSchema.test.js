import assert from "node:assert/strict";
import { describe, it } from "node:test";
import mongoose from "mongoose";
import * as schemas from "../schemas/index.js";

const ProductLimit = mongoose.model("ShopProductLimitsSchemaCheck", schemas.ProductLimit);

describe("shop product limit documents", () => {
  it("require an explicit perStudentLimit, so the database never holds its own default", () => {
    const error = new ProductLimit({ sku: "info-crewneck" }).validateSync();
    assert.ok(error?.errors.perStudentLimit);
  });

  it("reject a limit below 1", () => {
    const error = new ProductLimit({ sku: "info-crewneck", perStudentLimit: 0 }).validateSync();
    assert.ok(error?.errors.perStudentLimit);
  });

  it("accept an explicit limit", () => {
    assert.equal(new ProductLimit({ sku: "info-crewneck", perStudentLimit: 5 }).validateSync(), undefined);
  });
});
