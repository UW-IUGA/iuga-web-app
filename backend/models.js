import mongoose from "mongoose";
import * as schemas from "./schemas/index.js";
import { discordSubmissionsSchema } from "./discord/events/submissions.js";
import { discordEventDraftsSchema } from "./discord/events/drafts.js";
import { discordRsosSchema } from "./discord/rsos/rsos.js";
import { discordRsoRequestsSchema } from "./discord/rsos/requests.js";

// Preserve the Mongoose 6 unknown-filter behavior during the staged upgrade.
mongoose.set("strictQuery", true);

const models = {};

async function connectToDatabase(){
    const db_uri = process.env.DB_URI;
    if (!db_uri) throw new Error('DB_URI is not set (set it in backend/env/.env.dev or inject via pipeline)');
    const connectionStartedAt = Date.now();
    console.log(`[startup] connecting to mongodb at ${new Date(connectionStartedAt).toISOString()}`)
    await mongoose.connect(db_uri);
    console.log(`[startup] successfully connected to mongodb after ${Date.now() - connectionStartedAt}ms`)

  const publicEventsSchema = schemas.Event.clone();
  publicEventsSchema.add({ eUnpublishedAt: Date });
  // Registered names determine collection selection and populate() targets.
  models.Event = mongoose.model("Events", publicEventsSchema);
  models.User = mongoose.model("Users", schemas.User);
  models.Role = mongoose.model("Roles", schemas.Role);
  models.RoleAssignment = mongoose.model("RoleAssignments", schemas.RoleAssignment);

  models.InventoryHold = mongoose.model("InventoryHolds", schemas.InventoryHold);
  models.Order = mongoose.model("Orders", schemas.Order);
  models.PromotionalPost = mongoose.model("PromotionalPosts", schemas.PromotionalPost);
  models.DropInventory = mongoose.model("DropInventories", schemas.DropInventory);
  models.UserProductCount = mongoose.model("UserProductCounts", schemas.UserProductCount);
  models.CheckoutRevision = mongoose.model("CheckoutRevisions", schemas.CheckoutRevision);
  models.StoreSettings = mongoose.model("StoreSettings", schemas.StoreSettings, "storesettings");

  models.Committee = mongoose.model("Committees", schemas.Committee);

  models.DiscordEventSubmissions = mongoose.model("DiscordEventSubmissions", discordSubmissionsSchema);
  models.DiscordEventDrafts = mongoose.model("DiscordEventDrafts", discordEventDraftsSchema);
  models.DiscordRsos = mongoose.model("DiscordRsos", discordRsosSchema);
  models.DiscordRsoRequests = mongoose.model("DiscordRsoRequests", discordRsoRequestsSchema);

  console.log(`[startup] mongoose models created after ${Date.now() - connectionStartedAt}ms`);
}

//Ship the models variable with all the schemas in it to be used externally.
export { models, connectToDatabase };
