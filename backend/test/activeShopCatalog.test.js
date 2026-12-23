import assert from "node:assert/strict";
import { it } from "node:test";
import { activeShopCatalog } from "../routes/api/v1/utils/activeShopCatalog.js";
import { catalogVersionFor, resolveCartLines, saleStateAt } from "../routes/api/v1/utils/shopCatalog.js";
import { shopCatalog } from "./shopCatalogFixture.js";

it("sells nothing between sales", () => {
  assert.deepEqual(activeShopCatalog.items, []);
  for (const date of ["2026-12-07T17:00:00Z", "2027-01-15T17:00:00Z", "2030-01-01T00:00:00Z"]) {
    assert.equal(saleStateAt(activeShopCatalog, Date.parse(date)), "closed");
  }
  const cart = [{ sku: "finals-care-bag-tier-1", size: "One Size", quantity: 1 }];
  assert.equal(resolveCartLines(activeShopCatalog, cart).ok, false);
});

it("changes the catalog version whenever a product changes", () => {
  const [first, ...rest] = shopCatalog.items;
  const versionWith = (items) => catalogVersionFor({ ...shopCatalog, items });
  const original = versionWith(shopCatalog.items);

  assert.equal(versionWith(structuredClone(shopCatalog.items)), original);
  for (const [change, items] of [
    ["price", [{ ...first, unitPriceCents: first.unitPriceCents + 100 }, ...rest]],
    ["name", [{ ...first, name: "Renamed hoodie" }, ...rest]],
    ["sizes", [{ ...first, sizes: [...first.sizes, "3XL"] }, ...rest]],
    ["removed product", rest],
    ["added product", [...shopCatalog.items, { ...first, sku: "new-hoodie" }]],
  ]) {
    assert.notEqual(versionWith(items), original, change);
  }
});

it("keeps the catalog version when only the sale dates change", () => {
  const extended = { ...shopCatalog, closesAt: "2027-02-01T07:59:59.000Z" };
  assert.equal(catalogVersionFor(extended), catalogVersionFor(shopCatalog));
});
