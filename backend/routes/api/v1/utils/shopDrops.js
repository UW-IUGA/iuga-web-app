/*
Purpose: What the shop has sold and when: each drop's name, when it was open, and which social posts belong to it.

Authentication/Authorization Requirements: N/A (pure utility module, not a route)
Expected Request Information: N/A
Expected Response Information: N/A

When a sale ends, move its catalogId, name, and dates from activeShopCatalog.js into PAST_DROPS.
*/

import { saleStateAt } from "./shopCatalog.js";

const PAST_DROPS = [
  {
    id: "fall-2026",
    name: "Fall Collection",
    // When production checkout was turned on and off, not the wider dates in that catalog.
    opensAt: "2026-10-13T00:00:00-07:00",
    closesAt: "2026-12-01T16:34:00-08:00",
  },
  {
    id: "finals-care-bags-2026",
    name: "Finals care bags",
    opensAt: "2026-12-04T00:00:00-08:00",
    closesAt: "2026-12-10T12:00:00-08:00",
  },
];

function toIso(date) {
  return new Date(date).toISOString();
}

/*
 * @behavior Lists the drops officers can look back on: the one on sale, then the latest to open. A drop is
 *           listed once it has orders, and the current one while it is open. A drop that was never recorded goes by
 *           its ID, from its first order to its last.
 * @param activeCatalog — the shop's current catalog
 * @param orderDates — [{ id, firstOrderAt, lastOrderAt }], one for each catalogId that has orders
 * @returns [{ id, name, opensAt, closesAt }]
 */
export function listDrops({ activeCatalog, orderDates, nowMs }) {
  const current = { id: activeCatalog.catalogId, ...activeCatalog };
  const recorded = new Map([...PAST_DROPS, current].map((drop) => [drop.id, drop]));
  const orders = new Map(orderDates.map((dates) => [dates.id, dates]));
  const ids = new Set(orders.keys());
  const saleState = saleStateAt(activeCatalog, nowMs);
  if (saleState === "open") ids.add(current.id);
  const isOnSale = (drop) => saleState === "open" && drop.id === current.id;

  return [...ids]
    .map((id) => {
      const drop = recorded.get(id);
      const { firstOrderAt, lastOrderAt } = orders.get(id) ?? {};
      return {
        id,
        name: drop?.name ?? id,
        opensAt: toIso(drop?.opensAt ?? firstOrderAt),
        closesAt: toIso(drop?.closesAt ?? lastOrderAt),
      };
    })
    .sort((a, b) => isOnSale(b) - isOnSale(a) || Date.parse(b.opensAt) - Date.parse(a.opensAt));
}

/*
 * @behavior Finds the one drop a social post counts for: the first to open that had not closed yet, so a teaser
 *           counts for the drop it announces, or the latest drop when every drop had closed.
 * @param drops — a non-empty list from listDrops
 */
export function dropForPost(drops, publishedAt) {
  const byOpening = [...drops].sort((a, b) => Date.parse(a.opensAt) - Date.parse(b.opensAt));
  return byOpening.find((drop) => Date.parse(drop.closesAt) > publishedAt.getTime()) ?? byOpening.at(-1);
}
