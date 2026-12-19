import assert from "node:assert/strict";
import { after, before, beforeEach, describe, it } from "node:test";
import mongoose from "mongoose";
import * as schemas from "../schemas/index.js";
import { buildStoreSettings, migrateStoreSettings } from "../scripts/migrations/store-settings.mjs";
import { findCheckoutSettings } from "../routes/api/v1/utils/shopCheckoutStore.js";
import { findPickupSchedule } from "../routes/api/v1/utils/shopPickup.js";
import { currentLimits, invalidateLimits, limitFor } from "../routes/api/v1/utils/shopLimits.js";

// Runs only against a real replica set. Start one with
// scripts/start-replica-set-mongodb.sh and pass SHOP_REPLSET_URI.
const uri = process.env.SHOP_REPLSET_URI;
const run = uri ? describe : describe.skip;

const OLD_COLLECTIONS = ["shopsettings", "shoplimitdefaults", "shopproductlimits"];
const PAUSES_AT = new Date("2026-12-06T08:00:00Z");
const OLD_SETTINGS = {
  _id: new mongoose.Types.ObjectId(),
  key: "shop",
  newCheckoutsPaused: true,
  maintenanceAt: PAUSES_AT,
  pickupLocation: "MGH 4th floor",
  pickupRoom: "iLounge (416)",
  pickupSlots: [{ date: "2026-12-07", startMinute: 720, endMinute: 960 }],
  createdAt: new Date("2026-10-01T00:00:00Z"),
  updatedAt: new Date("2026-11-01T00:00:00Z"),
};

describe("store settings migration plan", () => {
  it("has nothing to move when every old collection is empty", () => {
    assert.deepEqual(buildStoreSettings({ settings: null, defaultLimit: null, productLimits: [] }), { doc: null, problems: [] });
  });

  it("refuses a SKU that cannot be a key", () => {
    const { doc, problems } = buildStoreSettings({
      settings: null, defaultLimit: null, productLimits: [{ sku: "info.hoodie", perStudentLimit: 2 }],
    });
    assert.equal(doc, null);
    assert.equal(problems.length, 1);
  });

  it("reads legacy settings that predate pickup and maintenance", () => {
    const { doc } = buildStoreSettings({
      settings: { _id: new mongoose.Types.ObjectId(), key: "shop", newCheckoutsPaused: false },
      defaultLimit: null,
      productLimits: [],
    });
    assert.deepEqual(doc.checkout, { paused: false, pausesAt: null });
    assert.deepEqual(doc.pickup, { location: "", room: "", slots: [] });
    assert.deepEqual(doc.limits, { defaultPerStudent: null, bySku: {} });
  });
});

run("store settings migration on a replica set", () => {
  let connection;
  let db;
  let models;

  before(async () => {
    connection = await mongoose.createConnection(uri, { dbName: `store_settings_migration_${Date.now()}` }).asPromise();
    db = connection.db;
    models = { StoreSettings: connection.model("StoreSettings", schemas.StoreSettings, "storesettings") };
    await models.StoreSettings.init();
  });

  after(async () => {
    await connection.dropDatabase();
    await connection.close();
  });

  beforeEach(async () => {
    for (const name of [...OLD_COLLECTIONS, "storesettings"]) await db.collection(name).deleteMany({});
    invalidateLimits();
  });

  async function seedOld() {
    await db.collection("shopsettings").insertOne(OLD_SETTINGS);
    await db.collection("shoplimitdefaults").insertOne({ key: "default", perStudentLimit: 4 });
    await db.collection("shopproductlimits").insertMany([
      { sku: "info-hoodie", perStudentLimit: 2 },
      { sku: "info-crewneck", perStudentLimit: 3 },
    ]);
  }

  async function snapshotOld() {
    return Promise.all(OLD_COLLECTIONS.map((name) => db.collection(name).find({}).sort({ _id: 1 }).toArray()));
  }

  it("writes nothing on a dry run", async () => {
    await seedOld();
    const result = await migrateStoreSettings(db, { apply: false });
    assert.equal(result.outcome, "would-insert");
    assert.equal(await db.collection("storesettings").countDocuments(), 0);
  });

  it("moves every value, and the helpers read the same behavior as before", async () => {
    await seedOld();
    const oldState = await snapshotOld();

    const result = await migrateStoreSettings(db, { apply: true });

    assert.equal(result.outcome, "inserted");
    assert.deepEqual(result.counts, { shopsettings: 1, shoplimitdefaults: 1, shopproductlimits: 2, storesettings: 1 });
    const stored = await db.collection("storesettings").findOne({ key: "shop" });
    assert.equal(String(stored._id), String(OLD_SETTINGS._id), "keeps the settings document's _id");
    assert.deepEqual(await findCheckoutSettings(models), { newCheckoutsPaused: true, maintenanceAtMs: PAUSES_AT.getTime() });
    assert.deepEqual(await findPickupSchedule(models), {
      location: "MGH 4th floor",
      room: "iLounge (416)",
      slots: [{ date: "2026-12-07", startMinute: 720, endMinute: 960 }],
    });
    const limits = await currentLimits(models);
    assert.equal(limitFor(limits, "info-hoodie"), 2);
    assert.equal(limitFor(limits, "info-crewneck"), 3);
    assert.equal(limitFor(limits, "info-tote-bag"), 4);
    assert.deepEqual(await snapshotOld(), oldState, "the old collections are untouched");
    assert.equal(new models.StoreSettings(stored).validateSync(), undefined, "the result passes the schema");
  });

  it("changes nothing on a second run", async () => {
    await seedOld();
    await migrateStoreSettings(db, { apply: true });
    const first = await db.collection("storesettings").find({}).toArray();

    const result = await migrateStoreSettings(db, { apply: true });

    assert.equal(result.outcome, "already-migrated");
    assert.deepEqual(await db.collection("storesettings").find({}).toArray(), first);
  });

  it("stops on a conflict instead of overwriting newer values", async () => {
    await seedOld();
    await db.collection("storesettings").insertOne({ key: "shop", checkout: { paused: false, pausesAt: null } });

    const result = await migrateStoreSettings(db, { apply: true });

    assert.equal(result.outcome, "conflict");
    assert.equal((await db.collection("storesettings").findOne({ key: "shop" })).checkout.paused, false);
  });

  it("moves limits alone when there is no settings document", async () => {
    await db.collection("shopproductlimits").insertOne({ sku: "info-hoodie", perStudentLimit: 1 });

    assert.equal((await migrateStoreSettings(db, { apply: true })).outcome, "inserted");
    assert.equal(limitFor(await currentLimits(models), "info-hoodie"), 1);
    assert.deepEqual(await findCheckoutSettings(models), { newCheckoutsPaused: false, maintenanceAtMs: null });
  });

  it("reports nothing to move on an empty database", async () => {
    assert.equal((await migrateStoreSettings(db, { apply: true })).outcome, "nothing-to-move");
    assert.equal(await db.collection("storesettings").countDocuments(), 0);
  });
});
