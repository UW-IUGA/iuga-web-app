/*
Purpose: The products and sale dates the shop is using now. With no products or dates, the shop is closed.

Authentication/Authorization Requirements: N/A (pure utility module, not a route)
Expected Request Information: N/A
Expected Response Information: N/A

For a new sale, set a new catalogId so its stock is counted separately, then add the name, products, and dates.
When it ends, move its catalogId, name, and dates to PAST_DROPS in shopDrops.js so officers can still see how it sold.
Prices are the full amounts due in cents. Write dates with a timezone, for example "2027-01-15T17:00:00Z".
*/

import { catalogVersionFor } from "./shopCatalog.js";

const sale = {
  catalogId: "between-sales",
  name: null,
  currency: "usd",
  opensAt: null,
  closesAt: null,
  items: Object.freeze([]),
};

export const activeShopCatalog = Object.freeze({ ...sale, catalogVersion: catalogVersionFor(sale) });
