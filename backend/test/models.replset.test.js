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

  it("exposes only domain keys for existing Mongoose registrations", () => {
    for (const [name, registered] of Object.entries({
      User: "Users", Role: "Roles", RoleAssignment: "RoleAssignments", Committee: "Committees",
      Event: "Events",
      InventoryHold: "ShopHolds",
      Order: "ShopPurchases", DropInventory: "ShopCapacity",
      UserProductCount: "ShopStudentUnits",
      CheckoutRevision: "ShopStudentCheckouts",
    })) {
      assert.ok(models[name] === mongoose.model(registered), name);
      assert.equal(Object.hasOwn(models, registered), false, registered);
      assert.equal(mongoose.modelNames().includes(name), false);
    }
    assert.ok(models.Event.schema.path("eUnpublishedAt"));
  });

  it("registers store settings under its own name in the storesettings collection", () => {
    assert.ok(models.StoreSettings === mongoose.model("StoreSettings"));
    assert.equal(models.StoreSettings.collection.collectionName, "storesettings");
    for (const name of ["ShopSettings", "ShopLimitDefault", "ShopProductLimits", "ProductLimit", "DefaultProductLimit"]) {
      assert.equal(mongoose.modelNames().includes(name), false, name);
      assert.equal(Object.hasOwn(models, name), false, name);
    }
  });

  it("does not register retired models", () => {
    for (const name of ["EventRequests", "EventReviews", "Participants", "Feedback"]) {
      assert.equal(mongoose.modelNames().includes(name), false);
    }
  });

  it("populates existing user references without exposing private fields", async () => {
    const { insertedId: userId } = await models.User.collection.insertOne({
      uPhoneNumber: "private", uVenmoUsername: "private",
    });
    const { insertedId } = await models.RoleAssignment.collection.insertOne({ userId });
    const assignment = await models.RoleAssignment.findById(insertedId).populate("userId").lean();
    assert.ok(assignment.userId._id.equals(userId));
    assert.equal(assignment.userId.uPhoneNumber, undefined);
    assert.equal(assignment.userId.uVenmoUsername, undefined);
  });

  it("reads promotional posts through the model that already stores them", async () => {
    // Compared by identity: printing a model in a failure message runs out of memory.
    assert.ok(
      models.PromotionalPost === mongoose.model("ShopPosts"),
      "PromotionalPost is not the ShopPosts model",
    );
    assert.equal(Object.hasOwn(models, "ShopPosts"), false);
    assert.equal(models.PromotionalPost.collection.name, "shopposts");
  });

  it("finds a post saved under the old name by its new name", async () => {
    const saved = await mongoose.model("ShopPosts").create({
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
