/*
Purpose: An open sale for the shop smoke suite, used in place of the real active catalog.
*/

import { catalogVersionFor } from "../routes/api/v1/utils/shopCatalog.js";

const DAY_MS = 24 * 60 * 60 * 1000;

const sale = {
  catalogId: "smoke-sale",
  currency: "usd",
  opensAt: new Date(Date.now() - DAY_MS).toISOString(),
  closesAt: new Date(Date.now() + DAY_MS).toISOString(),
  items: [
    { sku: "finals-care-bag-tier-1", name: "Finals Care Bag (Tier 1)", sizes: ["One Size"], unitPriceCents: 600 },
    { sku: "finals-care-bag-tier-2", name: "Finals Care Bag (Tier 2)", sizes: ["One Size"], unitPriceCents: 1100 },
  ],
};

export const activeShopCatalog = Object.freeze({ ...sale, catalogVersion: catalogVersionFor(sale) });
