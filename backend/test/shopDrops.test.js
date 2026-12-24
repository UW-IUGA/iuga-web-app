import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { dropForPost, listDrops } from "../routes/api/v1/utils/shopDrops.js";

const NOW_MS = Date.parse("2027-02-10T20:00:00Z");
const springDrop = {
  catalogId: "spring-2027",
  name: "Spring Collection",
  opensAt: "2027-02-01T08:00:00.000Z",
  closesAt: "2027-02-20T08:00:00.000Z",
};
const betweenSales = { catalogId: "between-sales", name: null, opensAt: null, closesAt: null };
const orders = (id, firstOrderAt, lastOrderAt = firstOrderAt) => ({
  id,
  firstOrderAt: new Date(firstOrderAt),
  lastOrderAt: new Date(lastOrderAt),
});
const fallOrders = orders("fall-2026", "2026-10-14T20:00:00Z", "2026-11-30T20:00:00Z");

describe("shop drops", () => {
  it("names past drops and gives the dates they were open", () => {
    const [careBags, fall] = listDrops({
      activeCatalog: betweenSales,
      orderDates: [fallOrders, orders("finals-care-bags-2026", "2026-12-05T20:00:00Z")],
      nowMs: NOW_MS,
    });
    assert.equal(careBags.name, "Finals care bags");
    assert.deepEqual(
      { id: fall.id, name: fall.name, opensAt: fall.opensAt, closesAt: fall.closesAt },
      { id: "fall-2026", name: "Fall Collection", opensAt: "2026-10-13T07:00:00.000Z", closesAt: "2026-12-02T00:34:00.000Z" },
    );
  });

  it("puts the drop on sale first, even before its first order", () => {
    const drops = listDrops({ activeCatalog: springDrop, orderDates: [fallOrders], nowMs: NOW_MS });
    assert.deepEqual(drops.map(({ name }) => name), ["Spring Collection", "Fall Collection"]);

    const withLaterOrders = listDrops({
      activeCatalog: springDrop,
      orderDates: [orders("popup-2027", "2027-02-05T20:00:00Z")],
      nowMs: NOW_MS,
    });
    assert.deepEqual(withLaterOrders.map(({ name }) => name), ["Spring Collection", "popup-2027"]);
  });

  it("leaves out a drop that has not opened, a past drop with no orders, and the gap between sales", () => {
    const beforeOpening = Date.parse("2027-01-20T20:00:00Z");
    assert.deepEqual(listDrops({ activeCatalog: springDrop, orderDates: [], nowMs: beforeOpening }), []);
    assert.deepEqual(listDrops({ activeCatalog: betweenSales, orderDates: [], nowMs: NOW_MS }), []);
  });

  it("still lists orders from a drop nobody recorded, from its first order to its last", () => {
    const [drop] = listDrops({
      activeCatalog: betweenSales,
      orderDates: [orders("popup-2027", "2027-01-10T20:00:00Z", "2027-01-12T20:00:00Z")],
      nowMs: NOW_MS,
    });
    assert.equal(drop.name, "popup-2027");
    assert.equal(drop.opensAt, "2027-01-10T20:00:00.000Z");
    assert.equal(drop.closesAt, "2027-01-12T20:00:00.000Z");
  });

  it("gives a post to the drop that opened first when two were open at once", () => {
    const drops = listDrops({
      activeCatalog: betweenSales,
      orderDates: [
        orders("long-sale", "2027-01-01T20:00:00Z", "2027-01-31T20:00:00Z"),
        orders("test-order", "2027-01-10T20:00:00Z", "2027-01-12T20:00:00Z"),
      ],
      nowMs: NOW_MS,
    });
    assert.equal(dropForPost(drops, new Date("2027-01-11T20:00:00Z")).id, "long-sale");
  });

  it("gives each post to the drop on sale or the next one, or the latest drop when none is left", () => {
    const drops = listDrops({ activeCatalog: springDrop, orderDates: [fallOrders], nowMs: NOW_MS });
    const dropNameFor = (iso) => dropForPost(drops, new Date(iso)).name;
    assert.equal(dropNameFor("2026-10-01T20:00:00Z"), "Fall Collection");
    assert.equal(dropNameFor("2026-11-01T20:00:00Z"), "Fall Collection");
    assert.equal(dropNameFor("2027-01-25T20:00:00Z"), "Spring Collection");
    assert.equal(dropNameFor("2027-03-01T20:00:00Z"), "Spring Collection");
  });
});
