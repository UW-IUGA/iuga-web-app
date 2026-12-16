import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, beforeEach, describe, it } from "node:test";
import mongoose from "mongoose";
import eventsRouter from "../routes/api/v1/controllers/events.js";
import { eventsSchema, participantsSchema } from "../schemas/schemas.js";
import { createEventFlow } from "../discord/events/flow.js";
import { createServerRoles } from "../discord/roles.js";
import { discordSubmissionsSchema } from "../discord/events/submissions.js";
import { makeTestApi } from "./testApi.js";

const uri = process.env.SHOP_REPLSET_URI;
const modRoleId = "123456789012345678";
const reviewerDiscordId = "234567890123456789";
const submitterDiscordId = "345678901234567890";
const start = new Date("2026-09-01T18:00:00Z");

function failAfterInsert() {
  throw new Error("simulated failure after the event insert");
}

describe("Discord event publication against a MongoDB replica set", { skip: !uri }, () => {
  let connection, models;
  let afterEventInsert, afterApprovalUpdate, announcementCount;

  before(async () => {
    connection = await mongoose.createConnection(uri, { dbName: `discord_event_publication_${randomUUID()}` }).asPromise();
    const eventSchema = eventsSchema.clone();
    eventSchema.post("save", async function () {
      await afterEventInsert?.();
    });
    const submissionSchema = discordSubmissionsSchema.clone();
    submissionSchema.post("findOneAndUpdate", async function (submission) {
      if (submission?.status === "approved") await afterApprovalUpdate?.();
    });
    models = {
      Events: connection.model("Events", eventSchema),
      // The public details route looks up RSVP participants, even for a guest.
      Participants: connection.model("Participants", participantsSchema),
      DiscordEventSubmissions: connection.model("DiscordEventSubmissions", submissionSchema),
    };
    await Promise.all([models.Events.init(), models.DiscordEventSubmissions.init()]);
  });

  beforeEach(async () => {
    afterEventInsert = null;
    afterApprovalUpdate = null;
    announcementCount = 0;
    await Promise.all([models.Events.deleteMany(), models.DiscordEventSubmissions.deleteMany()]);
  });

  after(async () => {
    if (connection?.readyState === 1) await connection.dropDatabase();
    await connection?.close();
  });

  async function submitDiscordEvent(rsvpUrl) {
    const request = await models.DiscordEventSubmissions.create({
      rsvpUrl,
      submitterDiscordId, rsoKey: "iuga", rsoName: "IUGA", eName: "Workshop",
      eStartDate: start, eDescription: "Practice together", eLocation: "Mary Gates Hall", eLabels: ["Academic"],
    });
    const flow = createEventFlow({
      models,
      roles: createServerRoles({ modRoleId }),
      config: { announcementChannelId: "123" },
      client: { async postMessage() { announcementCount++; return { id: "456" }; } },
    });
    const approve = (reviewer = reviewerDiscordId) => flow.handle({
      type: 3,
      member: { user: { id: reviewer, username: "Reviewer" }, roles: [modRoleId] },
      data: { custom_id: `event-approve:${request.id}` },
    });
    return { request, approve };
  }

  async function guestEventDetails(t, eventId) {
    const events = await makeTestApi({
      router: eventsRouter,
      mountPath: "/api/v1/events",
      models,
      session: { isAuthenticated: false },
    });
    t.after(() => events.close());
    return events.request("GET", `/api/v1/events/id/${eventId}`);
  }

  it("still serves a previously published event missing optional RSVP fields", async (t) => {
    // Insert the historical shape without applying today's schema defaults on write.
    const { insertedId } = await models.Events.collection.insertOne({
      eName: "Past workshop",
      eOrganizers: "IUGA",
      eStartDate: new Date("2022-01-01T18:00:00Z"),
      eLocation: "Campus",
      eDescription: "Practice together",
    });
    const result = await guestEventDetails(t, insertedId);
    assert.equal(result.status, 200);
    assert.equal(result.body.eName, "Past workshop");
    assert.equal(result.body.eAltLink?.url, undefined);
  });

  it("publishes the submitted Discord link through the signed-out event details API", async (t) => {
    const url = "https://example.org/signup?from=discord&event=workshop";
    const { request, approve } = await submitDiscordEvent(url);
    await approve();
    const { publishedEventId } = await models.DiscordEventSubmissions.findById(request.id);
    assert.ok(publishedEventId);

    const result = await guestEventDetails(t, publishedEventId);
    assert.equal(result.status, 200);
    assert.deepEqual(result.body.eAltLink, { title: "Event link", url });
  });

  it("doesn't announce a rolled-back Discord event or announce twice on concurrent retries", async (t) => {
    t.mock.method(console, "error", () => {});
    const { request, approve } = await submitDiscordEvent();
    assert.match((await approve(submitterDiscordId)).data.content, /cannot approve your own event/);
    afterEventInsert = failAfterInsert;
    assert.equal((await approve()).type, 4);
    const unchanged = await models.DiscordEventSubmissions.findById(request.id);
    assert.equal(unchanged.status, "pending");
    assert.equal(unchanged.publishedEventId, undefined);
    assert.equal(await models.Events.countDocuments(), 0);
    assert.equal(announcementCount, 0);

    afterEventInsert = null;
    const outcomes = await Promise.all([approve(), approve()]);
    assert.deepEqual(outcomes.map(({ type }) => type).sort(), [4, 7]);
    const saved = await models.DiscordEventSubmissions.findById(request.id);
    assert.equal(saved.status, "approved");
    assert.ok(await models.Events.exists({ _id: saved.publishedEventId }));
    assert.equal(await models.Events.countDocuments(), 1);
    assert.equal(announcementCount, 1);
  });

  it("rolls back both writes when the Discord approval fails after saving", async (t) => {
    t.mock.method(console, "error", () => {});
    const { request, approve } = await submitDiscordEvent();
    afterApprovalUpdate = () => { throw new Error("simulated failure after the approval update"); };

    assert.equal((await approve()).type, 4);
    const unchanged = await models.DiscordEventSubmissions.findById(request.id);
    assert.equal(unchanged.status, "pending");
    assert.equal(unchanged.publishedEventId, undefined);
    assert.equal(await models.Events.countDocuments(), 0);
    assert.equal(announcementCount, 0);
  });

});
