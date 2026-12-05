import assert from "node:assert/strict";
import { after, before, beforeEach, describe, it } from "node:test";
import mongoose from "mongoose";
import { shopSettingsSchema } from "../schemas/schemas.js";
import { findCheckoutSettings } from "../routes/api/v1/utils/shopCheckoutStore.js";
import {
  findPickupSchedule,
  readPickupSchedule,
  savePickupSchedule,
  upcomingPickup,
} from "../routes/api/v1/utils/shopPickup.js";

// Runs only against a real replica set. Start one with
// scripts/start-replica-set-mongodb.sh and pass SHOP_REPLSET_URI.
const uri = process.env.SHOP_REPLSET_URI;
const run = uri ? describe : describe.skip;

// Friday, December 4, 2026 at 5 pm Pacific.
const NOW_MS = Date.parse("2026-12-05T01:00:00Z");
const slot = (date, startMinute = 720, endMinute = 960) => ({ date, startMinute, endMinute });

run("pickup schedule on a replica set", () => {
  let connection;
  let models;

  before(async () => {
    connection = await mongoose.createConnection(uri, { dbName: `shop_pickup_${Date.now()}` }).asPromise();
    models = { ShopSettings: connection.model("ShopSettings", shopSettingsSchema) };
    await models.ShopSettings.init();
  });

  after(async () => {
    await connection.dropDatabase();
    await connection.close();
  });

  beforeEach(async () => {
    await models.ShopSettings.deleteMany({});
  });

  it("reads a missing settings document as no schedule", async () => {
    assert.deepEqual(upcomingPickup(await findPickupSchedule(models), NOW_MS), { location: "", room: "", slots: [] });
  });

  it("saves a schedule on a fresh database and reads it back", async () => {
    const { fields } = readPickupSchedule(
      { location: "MGH 4th floor", room: "iLounge (416)", slots: [slot("2026-12-10"), slot("2026-12-07")] },
      NOW_MS,
    );
    await savePickupSchedule(models, fields);
    assert.deepEqual(upcomingPickup(await findPickupSchedule(models), NOW_MS), {
      location: "MGH 4th floor",
      room: "iLounge (416)",
      slots: [slot("2026-12-07"), slot("2026-12-10")],
    });
    assert.equal(await models.ShopSettings.countDocuments(), 1);
  });

  it("keeps the checkout pause and maintenance switches when the schedule changes", async () => {
    const maintenanceAt = new Date("2026-12-06T08:00:00Z");
    await models.ShopSettings.create({ key: "shop", newCheckoutsPaused: true, maintenanceAt });
    await savePickupSchedule(models, readPickupSchedule({ location: "MGH", slots: [slot("2026-12-07")] }, NOW_MS).fields);
    assert.deepEqual(await findCheckoutSettings(models), {
      newCheckoutsPaused: true,
      maintenanceAtMs: maintenanceAt.getTime(),
    });
  });

  it("leaves the pickup schedule alone when checkout is paused", async () => {
    await savePickupSchedule(models, readPickupSchedule({ location: "MGH", slots: [slot("2026-12-07")] }, NOW_MS).fields);
    await models.ShopSettings.updateOne({ key: "shop" }, { $set: { newCheckoutsPaused: true } });
    assert.equal((await findPickupSchedule(models)).pickupSlots.length, 1);
  });

  it("keeps one settings document and one whole schedule when two officers save at once", async () => {
    const first = readPickupSchedule({ location: "MGH 4th floor", slots: [slot("2026-12-07"), slot("2026-12-10")] }, NOW_MS).fields;
    const second = readPickupSchedule({ location: "Odegaard", room: "Room 220", slots: [slot("2026-12-08", 600, 720)] }, NOW_MS).fields;
    await Promise.all([savePickupSchedule(models, first), savePickupSchedule(models, second)]);

    assert.equal(await models.ShopSettings.countDocuments(), 1);
    const saved = await findPickupSchedule(models);
    const stored = { pickupLocation: saved.pickupLocation, pickupRoom: saved.pickupRoom, pickupSlots: saved.pickupSlots };
    // Last write wins, and never a mix of the two saves.
    assert.ok(
      [first, second].some((fields) => JSON.stringify(fields) === JSON.stringify(stored)),
      `stored a mix of two saves: ${JSON.stringify(stored)}`,
    );
  });

  it("refuses a malformed slot at the database even if the route check is skipped", async () => {
    await assert.rejects(
      savePickupSchedule(models, { pickupLocation: "MGH", pickupRoom: "", pickupSlots: [{ date: "Dec 7", startMinute: 720, endMinute: 960 }] }),
      /validation|date/i,
    );
  });
});
