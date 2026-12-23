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
      InventoryHold: "InventoryHolds",
      Order: "Orders", DropInventory: "DropInventories",
      UserProductCount: "UserProductCounts",
      CheckoutRevision: "CheckoutRevisions",
      PromotionalPost: "PromotionalPosts",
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
      contact: { phone: "private", venmo: "private" },
    });
    const { insertedId } = await models.RoleAssignment.collection.insertOne({ userId });
    const assignment = await models.RoleAssignment.findById(insertedId).populate("userId").lean();
    assert.ok(assignment.userId._id.equals(userId));
    assert.equal(assignment.userId.contact?.phone, undefined);
    assert.equal(assignment.userId.contact?.venmo, undefined);
  });

  it("stores shop counters and posts in collections named after their models", () => {
    for (const [name, collection] of Object.entries({
      DropInventory: "dropinventories",
      UserProductCount: "userproductcounts",
      CheckoutRevision: "checkoutrevisions",
      PromotionalPost: "promotionalposts",
    })) {
      assert.equal(models[name].collection.collectionName, collection, name);
    }
    for (const name of ["ShopPosts", "ShopCapacity", "ShopStudentUnits", "ShopStudentCheckouts"]) {
      assert.equal(mongoose.modelNames().includes(name), false, name);
    }
  });

  it("reads a post already stored in the promotionalposts collection", async () => {
    const { insertedId } = await mongoose.connection.collection("promotionalposts").insertOne({
      publishedAt: new Date("2026-12-01T20:00:00Z"),
      format: "post",
      title: "Hoodie drop",
      refCode: "hoodie-drop-ab12",
      createdBy: new mongoose.Types.ObjectId(),
    });
    const found = await models.PromotionalPost.findById(insertedId).lean();
    assert.equal(found?.refCode, "hoodie-drop-ab12");
  });
});
