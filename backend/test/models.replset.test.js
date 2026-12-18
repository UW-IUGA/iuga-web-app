import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import mongoose from "mongoose";
import { connectToDatabase, models } from "../models.js";

// Registers the app's models against a real MongoDB. Start one with
// scripts/start-replica-set-mongodb.sh and pass SHOP_REPLSET_URI.
const uri = process.env.SHOP_REPLSET_URI;
const run = uri ? describe : describe.skip;

run("model registry", () => {
  before(async () => {
    const url = new URL(uri);
    url.pathname = `/models_${Date.now()}`;
    process.env.DB_URI = url.toString();
    await connectToDatabase();
  });

  after(async () => {
    if (mongoose.connection.readyState === 1)
      await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });

  it("does not register retired website request or review models", () => {
    for (const name of ["EventRequests", "EventReviews"]) {
      assert.equal(mongoose.modelNames().includes(name), false);
    }
  });

  it("reads promotional posts through the model that already stores them", async () => {
    // Compared by identity: printing a model in a failure message runs out of memory.
    assert.ok(
      models.PromotionalPost === models.ShopPosts,
      "PromotionalPost is not the ShopPosts model",
    );
    assert.equal(models.PromotionalPost.collection.name, "shopposts");
  });

  it("finds a post saved under the old name by its new name", async () => {
    const saved = await models.ShopPosts.create({
      publishedAt: new Date("2026-12-01T20:00:00Z"),
      format: "post",
      title: "Hoodie drop",
      refCode: "hoodie-drop-ab12",
      createdBy: new mongoose.Types.ObjectId(),
    });
    const found = await models.PromotionalPost.findById(saved._id).lean();
    assert.equal(found.refCode, "hoodie-drop-ab12");
  });
});
