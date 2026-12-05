import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { createShopRouter } from "../routes/api/v1/controllers/shop.js";
import { shopCatalog } from "./shopCatalogFixture.js";
import { pacificDate, readPickupSchedule, upcomingPickup } from "../routes/api/v1/utils/shopPickup.js";
import { makeTestApi, roleAssignmentsGranting } from "./testApi.js";

// Friday, December 4, 2026 at 5 pm Pacific (Saturday in UTC).
const NOW_MS = Date.parse("2026-12-05T01:00:00Z");
const NOON = 12 * 60;
const FOUR_PM = 16 * 60;
const officer = { isAuthenticated: true, userId: "64b0000000000000000000aa" };

describe("pickup schedule rules", () => {
  it("dates by the Pacific day, not the UTC day", () => {
    assert.equal(pacificDate(NOW_MS), "2026-12-04");
  });

  it("accepts a schedule and sorts its days", () => {
    const { fields } = readPickupSchedule(
      {
        location: "  MGH 4th floor ",
        room: "iLounge (416)",
        slots: [
          { date: "2026-12-10", startMinute: NOON, endMinute: FOUR_PM },
          { date: "2026-12-07", startMinute: NOON, endMinute: FOUR_PM },
        ],
      },
      NOW_MS,
    );
    assert.deepEqual(fields, {
      pickupLocation: "MGH 4th floor",
      pickupRoom: "iLounge (416)",
      pickupSlots: [
        { date: "2026-12-07", startMinute: NOON, endMinute: FOUR_PM },
        { date: "2026-12-10", startMinute: NOON, endMinute: FOUR_PM },
      ],
    });
  });

  it("allows clearing the schedule", () => {
    assert.deepEqual(readPickupSchedule({ location: "", slots: [] }, NOW_MS).fields.pickupSlots, []);
  });

  for (const [name, body] of [
    ["slots without a location", { location: "", slots: [{ date: "2026-12-07", startMinute: NOON, endMinute: FOUR_PM }] }],
    ["a past day", { location: "MGH", slots: [{ date: "2026-12-03", startMinute: NOON, endMinute: FOUR_PM }] }],
    ["an impossible date", { location: "MGH", slots: [{ date: "2026-02-30", startMinute: NOON, endMinute: FOUR_PM }] }],
    ["an end before the start", { location: "MGH", slots: [{ date: "2026-12-07", startMinute: FOUR_PM, endMinute: NOON }] }],
    ["fractional minutes", { location: "MGH", slots: [{ date: "2026-12-07", startMinute: 1.5, endMinute: FOUR_PM }] }],
    [
      "overlapping times on one day",
      {
        location: "MGH",
        slots: [
          { date: "2026-12-07", startMinute: NOON, endMinute: FOUR_PM },
          { date: "2026-12-07", startMinute: 15 * 60, endMinute: 17 * 60 },
        ],
      },
    ],
    ["a location over 80 characters", { location: "x".repeat(81), slots: [] }],
    ["slots that are not a list", { location: "MGH", slots: "Mon" }],
  ]) {
    it(`rejects ${name}`, () => {
      assert.equal(typeof readPickupSchedule(body, NOW_MS).error, "string");
    });
  }

  it("shows buyers only today and later", () => {
    const pickup = upcomingPickup(
      {
        pickupLocation: "MGH 4th floor",
        pickupRoom: "",
        pickupSlots: [
          { date: "2026-12-10", startMinute: NOON, endMinute: FOUR_PM },
          { date: "2026-12-01", startMinute: NOON, endMinute: FOUR_PM },
          { date: "2026-12-04", startMinute: NOON, endMinute: FOUR_PM },
        ],
      },
      NOW_MS,
    );
    assert.deepEqual(pickup.slots.map((slot) => slot.date), ["2026-12-04", "2026-12-10"]);
  });

  it("reads a missing settings document as no schedule", () => {
    assert.deepEqual(upcomingPickup(null, NOW_MS), { location: "", room: "", slots: [] });
  });
});

describe("pickup schedule routes", () => {
  let api;
  let stored;
  let session;
  const permissions = ["shop.purchases.review"];

  const pickupStore = {
    findPickupSchedule: async () => stored,
    savePickupSchedule: async (_models, fields) => {
      stored = fields;
      return fields;
    },
  };

  before(async () => {
    session = { ...officer };
    api = await makeTestApi({
      router: createShopRouter({ catalog: shopCatalog, now: () => NOW_MS, pickupStore }),
      mountPath: "/api/v1/shop",
      models: { RoleAssignments: roleAssignmentsGranting(permissions) },
      session,
    });
  });

  after(async () => {
    await api.close();
  });

  it("saves a schedule for an officer and serves it uncached", async () => {
    const body = {
      location: "MGH 4th floor",
      room: "iLounge (416)",
      slots: [{ date: "2026-12-07", startMinute: NOON, endMinute: FOUR_PM }],
    };
    const saved = await api.request("PUT", "/api/v1/shop/pickup", body);
    assert.equal(saved.status, 200);
    assert.deepEqual(saved.body.pickup, body);

    const read = await api.request("GET", "/api/v1/shop/pickup");
    assert.equal(read.status, 200);
    assert.equal(read.headers["cache-control"], "no-store");
    assert.deepEqual(read.body.pickup, body);
  });

  it("refuses an invalid schedule without saving it", async () => {
    const before = stored;
    const response = await api.request("PUT", "/api/v1/shop/pickup", { location: "", slots: [{ date: "2026-12-07", startMinute: NOON, endMinute: FOUR_PM }] });
    assert.equal(response.status, 400);
    assert.equal(stored, before);
  });
});

describe("pickup schedule routes without permission", () => {
  it("refuses a save from someone who can't review orders", async () => {
    let saves = 0;
    const api = await makeTestApi({
      router: createShopRouter({
        catalog: shopCatalog,
        now: () => NOW_MS,
        pickupStore: { findPickupSchedule: async () => null, savePickupSchedule: async () => { saves += 1; } },
      }),
      mountPath: "/api/v1/shop",
      models: { RoleAssignments: roleAssignmentsGranting([]) },
      session: officer,
    });
    try {
      const response = await api.request("PUT", "/api/v1/shop/pickup", { location: "MGH", slots: [] });
      assert.equal(response.status, 403);
      assert.equal(saves, 0);
      assert.equal((await api.request("GET", "/api/v1/shop/pickup")).status, 200);
    } finally {
      await api.close();
    }
  });
});
