export const shopCatalog = Object.freeze({
  catalogId: "fall-2026",
  catalogVersion: "fall-2026-v1",
  currency: "usd",
  opensAt: "2026-09-01T00:00:00.000Z",
  // 11:59:59 PM Pacific on December 31, 2026.
  closesAt: "2027-01-01T07:59:59.000Z",
  items: Object.freeze([
    Object.freeze({
      sku: "info-hoodie",
      name: "Hoodie",
      sizes: Object.freeze(["XS", "S", "M", "L", "XL", "2XL"]),
      unitPriceCents: 3200,
    }),
    Object.freeze({
      sku: "info-crewneck",
      name: "Crewneck",
      sizes: Object.freeze(["XS", "S", "M", "L", "XL", "2XL"]),
      unitPriceCents: 3000,
    }),
    Object.freeze({
      sku: "info-baseball-tee",
      name: "Baseball Tee",
      sizes: Object.freeze(["XS", "S", "M", "L", "XL", "2XL"]),
      unitPriceCents: 2200,
    }),
    Object.freeze({
      sku: "info-tote-bag",
      name: "Tote Bag",
      sizes: Object.freeze(["One Size"]),
      unitPriceCents: 2000,
    }),
  ]),
});
