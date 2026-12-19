import assert from "node:assert/strict";
import { after, before, beforeEach, describe, it } from "node:test";
import mongoose from "mongoose";
import * as schemas from "../schemas/index.js";
import { seedCreativeRecruitment } from "../committeeRecruitment.js";

// Runs only against a real replica set. Start one with
// scripts/start-replica-set-mongodb.sh and pass SHOP_REPLSET_URI.
const uri = process.env.SHOP_REPLSET_URI;
const run = uri ? describe : describe.skip;

run("Creative recruitment seed on a replica set", () => {
  let connection;
  let Committee;

  before(async () => {
    connection = await mongoose.createConnection(uri, { dbName: `committee_seed_${Date.now()}` }).asPromise();
    Committee = connection.model("Committees", schemas.Committee);
    await Committee.init();
  });
  after(async () => {
    await connection?.dropDatabase();
    await connection?.close();
  });
  beforeEach(async () => {
    await Committee.deleteMany({});
  });

  it("creates the Creative committee once and keeps later edits to its campaign", async () => {
    await seedCreativeRecruitment(Committee);
    await Committee.updateOne({ name: "Creative" }, { $set: { "recruitment.formUrl": "https://example.com/edited" } });
    await seedCreativeRecruitment(Committee);

    const committees = await Committee.find({ name: "Creative" }).lean();
    assert.equal(committees.length, 1);
    assert.equal(committees[0].recruitment.formUrl, "https://example.com/edited");
  });

  it("adds a campaign to an existing Creative committee that has none, but not to one an officer cleared", async () => {
    await Committee.collection.insertOne({ name: "Creative", desc: "Design", isActive: true });
    await seedCreativeRecruitment(Committee);
    assert.ok((await Committee.findOne({ name: "Creative" }).lean()).recruitment.formUrl);

    await Committee.updateOne({ name: "Creative" }, { $set: { recruitment: null } });
    await seedCreativeRecruitment(Committee);
    assert.equal((await Committee.findOne({ name: "Creative" }).lean()).recruitment, null);
  });
});
