import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  expiresAtSeconds,
  publicCatalog,
  resolveCartLines,
  saleStateAt,
} from "../routes/api/v1/utils/shopCatalog.js";

import { shopCatalog } from "./shopCatalogFixture.js";

describe("shopCatalog data integrity", () => {
  it("proves the fixture catalog is internally valid and conforms to expected structure", () => {
    assert.equal(typeof shopCatalog.catalogId, "string");
    assert.ok(shopCatalog.catalogId.length > 0);
    assert.equal(Object.hasOwn(shopCatalog, "dropId"), false);

    assert.equal(typeof shopCatalog.catalogVersion, "string");
    assert.ok(shopCatalog.catalogVersion.length > 0);

    // Three-letter currency code (e.g. "usd")
    assert.match(shopCatalog.currency, /^[a-z]{3}$/);

    // Dates must parse and closesAt must be strictly after opensAt
    const opensAtMs = Date.parse(shopCatalog.opensAt);
    const closesAtMs = Date.parse(shopCatalog.closesAt);
    assert.ok(!Number.isNaN(opensAtMs), "opensAt must parse as valid date");
    assert.ok(!Number.isNaN(closesAtMs), "closesAt must parse as valid date");
    assert.ok(closesAtMs > opensAtMs, "closesAt must be after opensAt");

    // Items array validation
    assert.ok(Array.isArray(shopCatalog.items), "items must be an array");
    assert.ok(shopCatalog.items.length > 0, "items must not be empty");

    const skus = new Set();
    for (const item of shopCatalog.items) {
      assert.equal(typeof item.sku, "string");
      assert.ok(item.sku.length > 0, "sku must not be empty");
      assert.ok(!skus.has(item.sku), `duplicate sku found: ${item.sku}`);
      skus.add(item.sku);

      assert.equal(typeof item.name, "string");
      assert.ok(item.name.length > 0, "item name must not be empty");

      assert.ok(Array.isArray(item.sizes), "sizes must be an array");
      assert.ok(item.sizes.length >= 1, `item ${item.sku} must have at least one size`);
      for (const size of item.sizes) {
        assert.equal(typeof size, "string");
        assert.ok(size.length > 0, "size string must not be empty");
      }

      assert.ok(
        Number.isSafeInteger(item.unitPriceCents) && item.unitPriceCents > 0,
        `unitPriceCents for ${item.sku} must be a positive integer in cents`,
      );
    }
  });
});

describe("saleStateAt", () => {
  const opensMs = Date.parse(shopCatalog.opensAt);
  const closesMs = Date.parse(shopCatalog.closesAt);

  it("determines sale state correctly before, during, and after the sale window", () => {
    // Before window
    assert.equal(saleStateAt(shopCatalog, opensMs - 1), "scheduled");

    // Exact boundary at opensAt
    assert.equal(saleStateAt(shopCatalog, opensMs), "open");

    // Mid-window
    assert.equal(saleStateAt(shopCatalog, opensMs + 1000), "open");

    // Just before closesAt
    assert.equal(saleStateAt(shopCatalog, closesMs - 1), "open");

    // Exact boundary at closesAt
    assert.equal(saleStateAt(shopCatalog, closesMs), "closed");

    // After closesAt
    assert.equal(saleStateAt(shopCatalog, closesMs + 1000), "closed");
  });
});

describe("publicCatalog", () => {
  it("gives each item its per-student limit, defaulting to 5 when none is stored", () => {
    const nowMs = Date.parse(shopCatalog.opensAt) + 10000;
    const pub = publicCatalog(shopCatalog, nowMs, { defaultLimit: 5, perSku: new Map([["info-crewneck", 2]]) });

    for (const item of pub.items) {
      assert.equal(item.perStudentLimit, item.sku === "info-crewneck" ? 2 : 5);
    }
  });

  it("projects public catalog with sale state and preserves item ordering", () => {
    const nowMs = Date.parse(shopCatalog.opensAt) + 10000;
    const pub = publicCatalog(shopCatalog, nowMs);

    assert.equal(pub.catalogId, shopCatalog.catalogId);
    assert.equal(Object.hasOwn(pub, "dropId"), false);
    assert.equal(pub.catalogVersion, shopCatalog.catalogVersion);
    assert.equal(pub.currency, shopCatalog.currency);
    assert.equal(pub.opensAt, shopCatalog.opensAt);
    assert.equal(pub.closesAt, shopCatalog.closesAt);
    assert.equal(pub.saleState, "open");

    assert.ok(pub.items.length > 0);
    const skus = pub.items.map((i) => i.sku);
    assert.equal(new Set(skus).size, skus.length);

    for (let idx = 0; idx < pub.items.length; idx++) {
      const source = shopCatalog.items[idx];
      const projected = pub.items[idx];
      assert.deepEqual(projected, {
        sku: source.sku,
        name: source.name,
        sizes: source.sizes,
        unitPriceCents: source.unitPriceCents,
        perStudentLimit: 5,
      });
    }
  });
});

describe("expiresAtSeconds", () => {
  const closesMs = Date.parse(shopCatalog.closesAt);

  it("caps checkout expiration at 23 hours or 30 minutes after sale closes", () => {
    // When far from sale close, expires in exactly 23 hours
    const earlyNowMs = Date.parse(shopCatalog.opensAt) + 24 * 3600 * 1000;
    const expectedEarly = Math.floor((earlyNowMs + 23 * 3600 * 1000) / 1000);
    assert.equal(expiresAtSeconds(shopCatalog, earlyNowMs), expectedEarly);

    // When near sale close (e.g. 10 minutes before close), 23h would overshoot close+30m
    const lateNowMs = closesMs - 10 * 60 * 1000;
    const expectedLate = Math.floor((closesMs + 30 * 60 * 1000) / 1000);
    assert.equal(expiresAtSeconds(shopCatalog, lateNowMs), expectedLate);
  });
});

describe("resolveCartLines - valid cart resolution", () => {
  it("resolves valid cart items to line items with catalog prices and names", () => {
    const cart = [
      { sku: "info-hoodie", size: "L", quantity: 2 },
      { sku: "info-tote-bag", size: "One Size", quantity: 1 },
    ];

    const result = resolveCartLines(shopCatalog, cart);
    assert.equal(result.ok, true);
    assert.deepEqual(result.lines, [
      {
        sku: "info-hoodie",
        name: "Hoodie",
        size: "L",
        quantity: 2,
        unitPriceCents: 3200,
      },
      {
        sku: "info-tote-bag",
        name: "Tote Bag",
        size: "One Size",
        quantity: 1,
        unitPriceCents: 2000,
      },
    ]);
  });
});

describe("resolveCartLines - array structure validation", () => {
  it("rejects non-array, empty array, or cart exceeding 100 items", () => {
    const nonArrays = [null, undefined, "cart", 123, {}, false];
    for (const invalid of nonArrays) {
      const res = resolveCartLines(shopCatalog, invalid);
      assert.equal(res.ok, false);
      assert.equal(typeof res.message, "string");
    }

    const emptyRes = resolveCartLines(shopCatalog, []);
    assert.equal(emptyRes.ok, false);
    assert.equal(typeof emptyRes.message, "string");

    const oversized = Array.from({ length: 101 }, () => ({
      sku: "info-hoodie",
      size: "M",
      quantity: 1,
    }));
    const overRes = resolveCartLines(shopCatalog, oversized);
    assert.equal(overRes.ok, false);
    assert.equal(typeof overRes.message, "string");
  });

  it("rejects item entries that are not plain objects", () => {
    const badEntries = [
      [null],
      [undefined],
      ["string-entry"],
      [123],
      [[]],
    ];
    for (const badCart of badEntries) {
      const res = resolveCartLines(shopCatalog, badCart);
      assert.equal(res.ok, false);
      assert.equal(typeof res.message, "string");
    }
  });
});

describe("resolveCartLines - field type and quantity validation", () => {
  it("rejects non-string sku or size", () => {
    const badSku = [{ sku: 123, size: "M", quantity: 1 }];
    const resSku = resolveCartLines(shopCatalog, badSku);
    assert.equal(resSku.ok, false);
    assert.equal(typeof resSku.message, "string");

    const badSize = [{ sku: "info-hoodie", size: 123, quantity: 1 }];
    const resSize = resolveCartLines(shopCatalog, badSize);
    assert.equal(resSize.ok, false);
    assert.equal(typeof resSize.message, "string");
  });

  it("rejects non-positive, non-integer, or unsafe quantities", () => {
    const invalidQuantities = [
      "1",
      0,
      -1,
      1.5,
      NaN,
      Infinity,
      -Infinity,
      Number.MAX_SAFE_INTEGER + 1,
      null,
      undefined,
      true,
    ];

    for (const quantity of invalidQuantities) {
      const cart = [{ sku: "info-hoodie", size: "M", quantity }];
      const res = resolveCartLines(shopCatalog, cart);
      assert.equal(
        res.ok,
        false,
        `Expected rejection for quantity: ${String(quantity)}`,
      );
      assert.equal(typeof res.message, "string");
    }
  });
});

describe("resolveCartLines - sku and size validation", () => {
  it("rejects unknown sku and names the offending sku in the message", () => {
    const badSkuCart = [
      { sku: "info-hoodie", size: "M", quantity: 1 },
      { sku: "nonexistent-item", size: "M", quantity: 1 },
    ];
    const res = resolveCartLines(shopCatalog, badSkuCart);
    assert.equal(res.ok, false);
    assert.ok(
      res.message.includes("nonexistent-item"),
      `Expected message to name offending sku, got: "${res.message}"`,
    );
  });

  it("rejects size not offered for item and names the item and size in the message", () => {
    const badSizeCart = [
      { sku: "info-tote-bag", size: "XL", quantity: 1 },
    ];
    const res = resolveCartLines(shopCatalog, badSizeCart);
    assert.equal(res.ok, false);
    assert.ok(
      res.message.includes("XL"),
      `Expected message to name offending size, got: "${res.message}"`,
    );
    assert.ok(
      res.message.includes("INFO Tote Bag") || res.message.includes("info-tote-bag"),
      `Expected message to name offending item, got: "${res.message}"`,
    );
  });

  it("accepts every size from XS to 2XL for the hoodie, crewneck, and baseball tee", () => {
    const apparelSkus = ["info-hoodie", "info-crewneck", "info-baseball-tee"];
    const apparelSizes = ["XS", "S", "M", "L", "XL", "2XL"];
    for (const sku of apparelSkus) {
      for (const size of apparelSizes) {
        const res = resolveCartLines(shopCatalog, [{ sku, size, quantity: 1 }]);
        assert.equal(res.ok, true, `Expected ${sku} to be sold in ${size}, got: "${res.message}"`);
        assert.equal(res.lines[0].size, size);
      }
    }
  });

  it("rejects XS and the other apparel sizes for the tote bag, which is One Size only", () => {
    for (const size of ["XS", "S", "M", "L", "XL", "2XL"]) {
      const res = resolveCartLines(shopCatalog, [{ sku: "info-tote-bag", size, quantity: 1 }]);
      assert.equal(res.ok, false, `Expected tote bag to reject size ${size}`);
      assert.ok(
        res.message.includes(`"${size}"`) && res.message.includes("Tote Bag"),
        `Expected message to name size and item, got: "${res.message}"`,
      );
    }
  });
});

describe("resolveCartLines - duplicate consolidation and quantity safety", () => {
  it("consolidates duplicate sku+size entries by summing their quantities", () => {
    const cart = [
      { sku: "info-hoodie", size: "M", quantity: 2 },
      { sku: "info-tote-bag", size: "One Size", quantity: 1 },
      { sku: "info-hoodie", size: "M", quantity: 3 },
    ];
    const res = resolveCartLines(shopCatalog, cart);
    assert.equal(res.ok, true);
    assert.equal(res.lines.length, 2);
    assert.deepEqual(res.lines[0], {
      sku: "info-hoodie",
      name: "Hoodie",
      size: "M",
      quantity: 5,
      unitPriceCents: 3200,
    });
    assert.deepEqual(res.lines[1], {
      sku: "info-tote-bag",
      name: "Tote Bag",
      size: "One Size",
      quantity: 1,
      unitPriceCents: 2000,
    });
  });

  it("rejects when the consolidated quantity is not a safe integer", () => {
    const cart = [
      { sku: "info-hoodie", size: "M", quantity: Number.MAX_SAFE_INTEGER - 1 },
      { sku: "info-hoodie", size: "M", quantity: 2 },
    ];
    const res = resolveCartLines(shopCatalog, cart);
    assert.equal(res.ok, false);
    assert.equal(typeof res.message, "string");
  });
});

describe("resolveCartLines - provider limits and amount integrity", () => {
  it("rejects when a single line total exceeds provider maximum of 99999999 cents", () => {
    const hoodiePrice = shopCatalog.items.find((i) => i.sku === "info-hoodie").unitPriceCents;
    const overLimitQuantity = Math.floor(99999999 / hoodiePrice) + 1;
    const cart = [{ sku: "info-hoodie", size: "M", quantity: overLimitQuantity }];
    const res = resolveCartLines(shopCatalog, cart);
    assert.equal(res.ok, false);
    assert.equal(typeof res.message, "string");
    assert.ok(
      res.message.toLowerCase().includes("maximum") ||
        res.message.toLowerCase().includes("limit") ||
        res.message.toLowerCase().includes("exceed"),
      `Expected limit error message, got: ${res.message}`,
    );
  });

  it("rejects when the overall cart total exceeds provider maximum of 99999999 cents", () => {
    // One line just under the per-line limit, plus a second line that pushes the sum over.
    const priceOf = (sku) => shopCatalog.items.find((i) => i.sku === sku).unitPriceCents;
    const hoodieQuantity = Math.floor(99999999 / priceOf("info-hoodie"));
    const hoodieTotal = hoodieQuantity * priceOf("info-hoodie");
    const crewneckQuantity = Math.ceil((99999999 - hoodieTotal + 1) / priceOf("info-crewneck"));
    const cart = [
      { sku: "info-hoodie", size: "M", quantity: hoodieQuantity },
      { sku: "info-crewneck", size: "M", quantity: crewneckQuantity },
    ];
    const res = resolveCartLines(shopCatalog, cart);
    assert.equal(res.ok, false);
    assert.equal(typeof res.message, "string");
  });

  it("always takes unitPriceCents from the catalog, ignoring client-supplied prices", () => {
    const spoofedCart = [
      {
        sku: "info-hoodie",
        size: "M",
        quantity: 1,
        unitPriceCents: 10,
        price: 5,
        amount: 1,
      },
    ];
    const res = resolveCartLines(shopCatalog, spoofedCart);
    assert.equal(res.ok, true);
    assert.equal(res.lines[0].unitPriceCents, 3200);
    assert.equal(Object.hasOwn(res.lines[0], "unitAmount"), false);
    assert.equal(res.lines[0].price, undefined);
    assert.equal(res.lines[0].amount, undefined);
  });
});
