import mongoose from "mongoose";
import * as schemas from "./schemas/index.js";
import { committeeRecruitmentSchema } from "./committeeRecruitment.js";
import { discordSubmissionsSchema } from "./discord/events/submissions.js";
import { discordEventDraftsSchema } from "./discord/events/drafts.js";
import { discordRsosSchema } from "./discord/rsos/rsos.js";
import { discordRsoRequestsSchema } from "./discord/rsos/requests.js";

// Preserve the Mongoose 6 unknown-filter behavior during the staged upgrade.
mongoose.set("strictQuery", true);

let models = {};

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
  models.Participant = mongoose.model("Participants", schemas.Participant);
  models.User = mongoose.model("Users", schemas.User);
  models.Feedback = mongoose.model("Feedback", schemas.Feedback);
  models.Role = mongoose.model("Roles", schemas.Role);
  models.RoleAssignment = mongoose.model("RoleAssignments", schemas.RoleAssignment);

  models.InventoryHold = mongoose.model("ShopHolds", schemas.InventoryHold);
  models.Order = mongoose.model("ShopPurchases", schemas.Order);
  models.PromotionalPost = mongoose.model("ShopPosts", schemas.PromotionalPost);
  models.DropInventory = mongoose.model("ShopCapacity", schemas.DropInventory);
  models.UserProductCount = mongoose.model("ShopStudentUnits", schemas.UserProductCount);
  models.CheckoutRevision = mongoose.model("ShopStudentCheckouts", schemas.CheckoutRevision);
  models.ProductLimit = mongoose.model("ShopProductLimits", schemas.ProductLimit);
  models.DefaultProductLimit = mongoose.model("ShopLimitDefault", schemas.DefaultProductLimit);
  models.StoreSettings = mongoose.model("ShopSettings", schemas.StoreSettings);

  models.EventRequests = mongoose.model("EventRequests", schemas.eventRequestsSchema);
  models.EventReviews = mongoose.model("EventReviews", schemas.eventReviewsSchema);
  models.Committee = mongoose.model("Committees", schemas.Committee);

  models.CommitteeRecruitment = mongoose.model("CommitteeRecruitment", committeeRecruitmentSchema);
  models.DiscordEventSubmissions = mongoose.model("DiscordEventSubmissions", discordSubmissionsSchema);
  models.DiscordEventDrafts = mongoose.model("DiscordEventDrafts", discordEventDraftsSchema);
  models.DiscordRsos = mongoose.model("DiscordRsos", discordRsosSchema);
  models.DiscordRsoRequests = mongoose.model("DiscordRsoRequests", discordRsoRequestsSchema);

  // Compatibility keys for callers that still use the original model names.
  models.Events = models.Event;
  models.Participants = models.Participant;
  models.Users = models.User;
  models.Roles = models.Role;
  models.RoleAssignments = models.RoleAssignment;
  models.Committees = models.Committee;
  models.ShopHolds = models.InventoryHold;
  models.ShopPurchases = models.Order;
  models.ShopPosts = models.PromotionalPost;
  models.ShopCapacity = models.DropInventory;
  models.ShopStudentUnits = models.UserProductCount;
  models.ShopStudentCheckouts = models.CheckoutRevision;
  models.ShopProductLimits = models.ProductLimit;
  models.ShopLimitDefault = models.DefaultProductLimit;
  models.ShopSettings = models.StoreSettings;

  console.log(`[startup] mongoose models created after ${Date.now() - connectionStartedAt}ms`);
}

//Ship the models variable with all the schemas in it to be used externally.
export { models, connectToDatabase };
