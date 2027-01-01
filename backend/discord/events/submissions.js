import mongoose from "mongoose";
import { CATEGORIES } from "./submissionRules.js";

// Pending Discord event requests. The Event model is public with no status field, so requests wait here until approved.
export const discordSubmissionsSchema = new mongoose.Schema(
  {
    submitterDiscordId: { type: String, required: true },
    rsoKey: { type: String, required: true },
    rsoName: { type: String, required: true },
    eName: { type: String, required: true, maxlength: 120 },
    eStartDate: { type: Date, required: true },
    eEndDate: { type: Date },
    eLocation: { type: String, required: true, maxlength: 120 },
    eDescription: { type: String, required: true, maxlength: 1000 },
    eLabels: {
      type: [{ type: String, enum: CATEGORIES }],
      validate: { validator: (labels) => labels.length > 0, message: "Pick at least one category." },
    },
    eLabel: { type: String, enum: CATEGORIES },
    rsvpUrl: { type: String, maxlength: 300 },
    status: {
      type: String,
      enum: ["pending", "approved", "denied", "expired"],
      default: "pending",
      required: true,
    },
    denyReason: { type: String, maxlength: 500 },
    reviewerDiscordId: { type: String },
    discordMessageId: { type: String },
    interestRoleIds: { type: [String], default: [] },
    announcementChannelId: { type: String },
    announcementMessageId: { type: String },
    scheduledEventId: { type: String },
    removalAction: { type: String, enum: ["unpublish", "cancel"] },
    removedByDiscordId: { type: String },
    removedAt: { type: Date },
    reminderClaimUntil: { type: Date },
    reminderSentAt: { type: Date },
    announcementRemoved: { type: Boolean },
    scheduledEventRemoved: { type: Boolean },
    publishedEventId: { type: mongoose.Schema.Types.ObjectId },
  },
  { timestamps: true },
);

discordSubmissionsSchema.index({ status: 1, createdAt: 1 });

discordSubmissionsSchema.index({ status: 1, removalAction: 1, reminderSentAt: 1, eStartDate: 1 });
