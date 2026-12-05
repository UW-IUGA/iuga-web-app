import assert from "node:assert/strict";
import { it } from "node:test";
import { resolveCartLines, saleStateAt, loadFundraiserCatalog } from "../routes/api/v1/utils/shopCatalog.js";

const opensAt = "2026-12-07T17:00:00Z";
const closesAt = "2026-12-12T01:00:00Z";
const settings = { SHOP_FINALS_OPENS_AT: opensAt, SHOP_FINALS_CLOSES_AT: closesAt };

it("offers only the two finals care bags at the approved prices", () => {
  const catalog = loadFundraiserCatalog(settings);
  assert.equal(catalog.catalogId, "finals-care-bags-2026");
  assert.equal(catalog.catalogVersion, "finals-care-bags-2026-v1");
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
