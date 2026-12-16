import assert from "node:assert/strict";
import mongoose from "mongoose";
import { after, before, describe, it } from "node:test";
import eventsRouter from "../routes/api/v1/controllers/events.js";
import { makeTestApi } from "./testApi.js";

const userId = "507f1f77bcf86cd799439011";
const eventId = "507f1f77bcf86cd799439012";
const participantId = "507f1f77bcf86cd799439013";

function query(value) {
  let populatedPath;
  return {
    populate(path) {
      populatedPath = path;
      return this;
    },
    async exec() {
      assert.equal(populatedPath, "eParticipants");
      return value;
    },
  };
}

function makeEvent(overrides = {}) {
  return {
    _id: eventId,
    eName: "Baseline event",
    eStartDate: new Date("2099-09-01T18:00:00Z"),
    eLocation: "Campus",
    eOrganizers: "IUGA",
    eDescription: "A baseline event",
    eLabels: ["community"],
    eParticipants: [],
    eShowParticipants: true,
    eRsvpEnabled: true,
    rsvpQuestions: [],
    ...overrides,
  };
}

describe("event Mongoose boundaries", () => {
  let api;

  before(async () => {
    api = await makeTestApi({
      router: eventsRouter,
      mountPath: "/api/v1/events",
      models: {},
      session: { isAuthenticated: true, userId },
    });
  });

  after(async () => {
    await api.close();
  });

  it("returns the documented event shape with RSVP state", async () => {
    const event = makeEvent({
      eThumbnailPath: "https://example.test/baseline.jpg",
      eParticipants: [
        { pUID: new mongoose.Types.ObjectId(userId) },
      ],
    });
    const result = await api.request("GET", "/api/v1/events", undefined, {
      models: {
        Events: { find: () => query([event]) },
      },
    });

    assert.equal(result.status, 200);
    assert.deepEqual(result.body, [
      {
        eId: eventId,
        eName: "Baseline event",
        eStartDate: event.eStartDate.toISOString(),
        eLocation: "Campus",
        eOrganizers: "IUGA",
        eDescription: "A baseline event",
        eLabels: ["community"],
        eThumbnailPath: "https://example.test/baseline.jpg",
        hasRSVPd: true,
      },
    ]);
  });

  it("returns a Discord event link to guests without a native RSVP", async () => {
    const link = { title: "Event link", url: "https://example.org/signup?from=discord" };
    const event = makeEvent({ eAltLink: link, eRsvpEnabled: false });
    const result = await api.request("GET", `/api/v1/events/id/${eventId}`, undefined, {
      session: { isAuthenticated: false },
      models: { Events: { findById: () => query(event) } },
    });

    assert.equal(result.status, 200);
    assert.deepEqual(result.body.eAltLink, link);
    assert.equal(result.body.rsvpEnabled, false);
  });

  it("lists an event's link with the event, for guests and signed-in visitors", async () => {
    const link = { title: "Event link", url: "https://example.org/signup?from=discord" };
    const withLink = makeEvent({ _id: "507f1f77bcf86cd799439031", eAltLink: link });
    const withoutLink = makeEvent({ _id: "507f1f77bcf86cd799439032", eAltLink: {} });
    for (const session of [{ isAuthenticated: false }, { isAuthenticated: true, userId }]) {
      const events = [withLink, withoutLink];
      const result = await api.request("GET", "/api/v1/events", undefined, {
        session,
        models: { Events: { find: () => (session.isAuthenticated ? query(events) : events) } },
      });

      assert.equal(result.status, 200);
      assert.deepEqual(result.body[0].eAltLink, link);
      assert.equal("eAltLink" in result.body[1], false);
    }
  });

  it("lists a link that has a url but no title", async () => {
    const event = makeEvent({ eAltLink: { url: "https://lu.ma/iuga" } });
    const result = await api.request("GET", "/api/v1/events", undefined, {
      session: { isAuthenticated: false },
      models: { Events: { find: () => [event] } },
    });

    assert.equal(result.status, 200);
    assert.deepEqual(result.body[0].eAltLink, { url: "https://lu.ma/iuga" });
  });

  it("lists only a link's title and url, not other stored keys", async () => {
    const event = makeEvent({
      eAltLink: { title: "Event link", url: "https://lu.ma/iuga", reviewerNote: "internal" },
    });
    const result = await api.request("GET", "/api/v1/events", undefined, {
      session: { isAuthenticated: false },
      models: { Events: { find: () => [event] } },
    });

    assert.deepEqual(result.body[0].eAltLink, { title: "Event link", url: "https://lu.ma/iuga" });
  });

  it("returns only a link's title and url in an event's details", async () => {
    const event = makeEvent({
      eAltLink: { title: "Event link", url: "https://lu.ma/iuga", reviewerNote: "internal" },
    });
    const result = await api.request("GET", `/api/v1/events/id/${eventId}`, undefined, {
      session: { isAuthenticated: false },
      models: { Events: { findById: () => query(event) } },
    });

    assert.equal(result.status, 200);
    assert.deepEqual(result.body.eAltLink, { title: "Event link", url: "https://lu.ma/iuga" });
  });

  it("returns the thumbnail to signed-out visitors without an RSVP state", async () => {
    const event = makeEvent({ eThumbnailPath: "https://example.test/baseline.jpg" });
    const result = await api.request("GET", "/api/v1/events", undefined, {
      session: { isAuthenticated: false },
      models: {
        Events: { find: async () => [event] },
      },
    });

    assert.equal(result.status, 200);
    assert.deepEqual(result.body, [
      {
        eId: eventId,
        eName: "Baseline event",
        eStartDate: event.eStartDate.toISOString(),
        eLocation: "Campus",
        eOrganizers: "IUGA",
        eDescription: "A baseline event",
        eLabels: ["community"],
        eThumbnailPath: "https://example.test/baseline.jpg",
        hasRSVPd: false,
      },
    ]);
  });
  it("reports each event's own RSVP state in a signed-in list", async () => {
    const someoneElse = new mongoose.Types.ObjectId("507f1f77bcf86cd799439099");
    const result = await api.request("GET", "/api/v1/events", undefined, {
      models: {
        Events: {
          find: () =>
            query([
              makeEvent({
                _id: "507f1f77bcf86cd799439021",
                eParticipants: [{ pUID: someoneElse }],
              }),
              makeEvent({
                _id: "507f1f77bcf86cd799439022",
                eParticipants: [{ pUID: new mongoose.Types.ObjectId(userId) }],
              }),
            ]),
        },
      },
    });

    assert.equal(result.status, 200);
    assert.deepEqual(
      result.body.map((event) => [event.eId, event.hasRSVPd]),
      [
        ["507f1f77bcf86cd799439021", false],
        ["507f1f77bcf86cd799439022", true],
      ],
    );
  });

  it("queries the nearest three future events in chronological order", async () => {
    let pipeline;
    const upcomingEvents = [
      { eId: "soonest", eName: "Soonest event" },
      { eId: "next", eName: "Next event" },
      { eId: "third", eName: "Third event" },
    ];
    const result = await api.request(
      "GET",
      "/api/v1/events/upcoming",
      undefined,
      {
        models: {
          Events: {
            async aggregate(stages) {
              pipeline = stages;
              return upcomingEvents;
            },
          },
        },
      },
    );

    const matchStage = pipeline.find((stage) => stage.$match);
    const sortStage = pipeline.find((stage) => stage.$sort);
    const limitStage = pipeline.find((stage) => stage.$limit);

    assert.equal(result.status, 200);
    assert.equal(matchStage.$match.eUnpublishedAt, null);
    assert.ok(matchStage.$match.eStartDate.$gt instanceof Date);
    assert.ok(Math.abs(Date.now() - matchStage.$match.eStartDate.$gt.getTime()) < 5000);
    assert.deepEqual(sortStage, { $sort: { eStartDate: 1 } });
    assert.equal(limitStage.$limit, 3);
    assert.deepEqual(result.body, upcomingEvents);
  });

  it("keeps an unpublished event out of listings and refuses direct viewing or new RSVPs", async () => {
    const hidden = makeEvent({ eUnpublishedAt: new Date() });
    const visible = makeEvent({ _id: participantId });
    const models = {
      Events: {
        find(filter) {
          return query([hidden, visible].filter((event) => filter.eUnpublishedAt !== null || !event.eUnpublishedAt));
        },
        findById: () => query(hidden),
      },
    };
    const listing = await api.request("GET", "/api/v1/events", undefined, { models });
    assert.deepEqual(listing.body.map((event) => event.eId), [participantId]);
    const detail = await api.request("GET", `/api/v1/events/id/${eventId}`, undefined, { models });
    assert.equal(detail.status, 404);
    const rsvp = await api.request("POST", "/api/v1/events/rsvp", { eId: eventId, rsvpAnswers: [] }, { models });
    assert.equal(rsvp.status, 404);
  });

  it("rejects an event lookup with a malformed id", async () => {
    const result = await api.request("GET", "/api/v1/events/id/not-an-id");

    assert.equal(result.status, 400);
  });

  for (const offset of [-1, 0, 1]) {
    it(`enforces the RSVP cutoff when the event starts in ${offset} ms`, async (t) => {
      const now = new Date("2026-10-13T09:00:00Z");
      t.mock.timers.enable({ apis: ["Date"], now });
      const event = makeEvent({ eStartDate: new Date(now.getTime() + offset) });
      let saved = false;
      event.save = async () => {};
      class Participant {
        constructor(fields) { Object.assign(this, fields); }
        async save() {
          saved = true;
          return { _id: participantId };
        }
      }
      const result = await api.request("POST", "/api/v1/events/rsvp",
        { eId: eventId, rsvpAnswers: [] },
        { models: { Events: { findById: () => query(event) }, Participants: Participant } });
      assert.equal(result.status, offset > 0 ? 200 : 400);
      assert.equal(saved, offset > 0);
    });
  }

  it("converts the authenticated user id before saving an RSVP", async () => {
    const event = makeEvent();
    let savedParticipant;
    let eventSaved = false;

    event.save = async () => {
      eventSaved = true;
    };

    class Participant {
      constructor(fields) {
        savedParticipant = fields;
      }

      async save() {
        return { _id: participantId, ...savedParticipant };
      }
    }

    const result = await api.request(
      "POST",
      "/api/v1/events/rsvp",
      { eId: eventId, rsvpAnswers: [] },
      {
        models: {
          Events: { findById: () => query(event) },
          Participants: Participant,
        },
      },
    );

    assert.equal(result.status, 200);
    assert.equal(savedParticipant.pUID.toString(), userId);
    assert.equal(savedParticipant.eID, eventId);
    assert.equal(event.eParticipants[0]._id, participantId);
    assert.equal(eventSaved, true);
  });
});
