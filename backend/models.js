import mongoose from "mongoose";
import {
  eventsSchema,
  participantsSchema,
  usersSchema,
  feedbackSchema,
  rolesSchema,
  roleAssignmentsSchema,
  eventRequestsSchema,
  eventReviewsSchema,
  committeesSchema,
  shopHoldsSchema,
  shopPurchasesSchema,
  shopPostsSchema,
  shopCapacitySchema,
  shopStudentUnitsSchema,
  shopStudentCheckoutsSchema,
  shopProductLimitsSchema,
  shopLimitDefaultSchema,
  shopSettingsSchema,
} from "./schemas/schemas.js";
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

  const publicEventsSchema = eventsSchema.clone();
  publicEventsSchema.add({ eUnpublishedAt: Date });
  models.Events = mongoose.model("Events", publicEventsSchema);
  models.Participants = mongoose.model("Participants", participantsSchema);
  models.Users = mongoose.model("Users", usersSchema);
  models.Feedback = mongoose.model("Feedback", feedbackSchema);
  models.Roles = mongoose.model("Roles", rolesSchema);
  models.RoleAssignments = mongoose.model("RoleAssignments", roleAssignmentsSchema);
  models.ShopHolds = mongoose.model("ShopHolds", shopHoldsSchema);
  models.ShopPurchases = mongoose.model("ShopPurchases", shopPurchasesSchema);
  models.ShopPosts = mongoose.model("ShopPosts", shopPostsSchema);
  // The app's name for a model points at the one already registered, so records stay in the same collection.
  models.PromotionalPost = models.ShopPosts;
  models.ShopCapacity = mongoose.model("ShopCapacity", shopCapacitySchema);
  models.ShopStudentUnits = mongoose.model("ShopStudentUnits", shopStudentUnitsSchema);
  models.ShopStudentCheckouts = mongoose.model("ShopStudentCheckouts", shopStudentCheckoutsSchema);
  models.ShopProductLimits = mongoose.model("ShopProductLimits", shopProductLimitsSchema);
  models.ShopLimitDefault = mongoose.model("ShopLimitDefault", shopLimitDefaultSchema);
  models.ShopSettings = mongoose.model("ShopSettings", shopSettingsSchema);
  models.EventRequests = mongoose.model("EventRequests", eventRequestsSchema);
  models.EventReviews = mongoose.model("EventReviews", eventReviewsSchema);
  models.Committees = mongoose.model("Committees", committeesSchema);
  models.CommitteeRecruitment = mongoose.model("CommitteeRecruitment", committeeRecruitmentSchema);
  models.DiscordEventSubmissions = mongoose.model("DiscordEventSubmissions", discordSubmissionsSchema);
  models.DiscordEventDrafts = mongoose.model("DiscordEventDrafts", discordEventDraftsSchema);
  models.DiscordRsos = mongoose.model("DiscordRsos", discordRsosSchema);
  models.DiscordRsoRequests = mongoose.model("DiscordRsoRequests", discordRsoRequestsSchema);

  console.log(`[startup] mongoose models created after ${Date.now() - connectionStartedAt}ms`);
}

//Ship the models variable with all the schemas in it to be used externally.
export { models, connectToDatabase };
