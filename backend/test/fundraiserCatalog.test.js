import assert from "node:assert/strict";
import { it } from "node:test";
import { catalogVersionFor, resolveCartLines, saleStateAt, loadFundraiserCatalog } from "../routes/api/v1/utils/shopCatalog.js";

const opensAt = "2026-12-07T17:00:00Z";
const closesAt = "2026-12-12T01:00:00Z";
const settings = { SHOP_FINALS_OPENS_AT: opensAt, SHOP_FINALS_CLOSES_AT: closesAt };

it("offers only the two finals care bags at the approved prices", () => {
  const catalog = loadFundraiserCatalog(settings);
  assert.equal(catalog.catalogId, "finals-care-bags-2026");
  assert.deepEqual(
    catalog.items.map(({ sku, sizes, unitPriceCents }) => [sku, sizes, unitPriceCents]),
    [
      ["finals-care-bag-tier-1", ["One Size"], 600],
      ["finals-care-bag-tier-2", ["One Size"], 1100],
    ],
  );
  assert.equal(resolveCartLines(catalog, [{ sku: "info-hoodie", size: "M", quantity: 1 }]).ok, false);
});

it("keeps checkout closed with missing, invalid or backwards launch times", () => {
  for (const env of [
    {},
    { SHOP_FINALS_OPENS_AT: opensAt },
    { ...settings, SHOP_FINALS_OPENS_AT: "12/7/2026" },
    { ...settings, SHOP_FINALS_OPENS_AT: "2026-02-30T17:00:00Z" },
    { ...settings, SHOP_FINALS_OPENS_AT: "2026-02-29T17:00:00-08:00" },
    { ...settings, SHOP_FINALS_OPENS_AT: "2026-12-06T24:00:00Z" },
    { ...settings, SHOP_FINALS_CLOSES_AT: opensAt },
  ]) {
    assert.equal(saleStateAt(loadFundraiserCatalog(env), Date.parse(opensAt)), "closed");
  }
  const catalog = loadFundraiserCatalog(settings);
  assert.equal(saleStateAt(catalog, Date.parse(opensAt) - 1), "scheduled");
  assert.equal(saleStateAt(catalog, Date.parse(opensAt)), "open");
  assert.equal(saleStateAt(catalog, Date.parse(closesAt)), "closed");
});

it("converts approved local timestamps to the same instants as UTC", () => {
  const catalog = loadFundraiserCatalog({
    SHOP_FINALS_OPENS_AT: "2026-12-07T09:00:00-08:00",
    SHOP_FINALS_CLOSES_AT: "2026-12-11T17:00:00-08:00",
  });
  assert.equal(Date.parse(catalog.opensAt), Date.parse(opensAt));
  assert.equal(Date.parse(catalog.closesAt), Date.parse(closesAt));
});

it("changes the catalog version whenever a product changes", () => {
  const catalog = loadFundraiserCatalog(settings);
  const [first, ...rest] = catalog.items;
  const versionWith = (items) => catalogVersionFor({ ...catalog, items });

  assert.equal(versionWith(structuredClone(catalog.items)), catalog.catalogVersion);
  for (const [change, items] of [
    ["price", [{ ...first, unitPriceCents: first.unitPriceCents + 100 }, ...rest]],
    ["name", [{ ...first, name: "Renamed bag" }, ...rest]],
    ["sizes", [{ ...first, sizes: [...first.sizes, "Large"] }, ...rest]],
    ["removed product", rest],
    ["added product", [...catalog.items, { ...first, sku: "new-bag" }]],
  ]) {
    assert.notEqual(versionWith(items), catalog.catalogVersion, change);
  }
});

it("keeps the catalog version when only the sale dates change", () => {
  const extended = loadFundraiserCatalog({ ...settings, SHOP_FINALS_CLOSES_AT: "2026-12-20T01:00:00Z" });
  assert.equal(extended.catalogVersion, loadFundraiserCatalog(settings).catalogVersion);
});
