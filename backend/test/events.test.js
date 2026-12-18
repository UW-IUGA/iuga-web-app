import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import eventsRouter from "../routes/api/v1/controllers/events.js";
import { makeTestApi } from "./testApi.js";

const userId = "507f1f77bcf86cd799439011";
const eventId = "507f1f77bcf86cd799439012";
const otherEventId = "507f1f77bcf86cd799439013";

// A stored event as older records still hold it, native RSVP fields included.
function makeEvent(overrides = {}) {
  return {
    _id: eventId,
    eName: "Baseline event",
    eStartDate: new Date("2099-09-01T18:00:00Z"),
    eLocation: "Campus",
    eOrganizers: "IUGA",
    eDescription: "A baseline event",
    eLabels: ["community"],
    eParticipants: ["507f1f77bcf86cd799439099"],
    eShowParticipants: true,
    eRsvpEnabled: true,
    rsvpQuestions: [{ qId: "diet", qString: "Dietary needs?" }],
    ...overrides,
  };
}

const summaryOf = (event) => ({
  eId: event._id,
  eName: event.eName,
  eStartDate: event.eStartDate.toISOString(),
  eLocation: event.eLocation,
  eOrganizers: event.eOrganizers,
  eDescription: event.eDescription,
  eLabels: event.eLabels,
  eThumbnailPath: event.eThumbnailPath,
});

const signedOut = { isAuthenticated: false };
const signedIn = { isAuthenticated: true, userId };

describe("public events", () => {
  let api;

  before(async () => {
    api = await makeTestApi({
      router: eventsRouter,
      mountPath: "/api/v1/events",
      models: {},
      session: signedIn,
    });
  });

  after(async () => {
    await api.close();
  });

  it("lists the same event fields to guests and signed-in visitors, without RSVP state", async () => {
    const event = makeEvent({ eThumbnailPath: "https://example.test/baseline.jpg" });
    for (const session of [signedOut, signedIn]) {
      const result = await api.request("GET", "/api/v1/events", undefined, {
        session,
        models: { Event: { find: async () => [event] } },
      });

      assert.equal(result.status, 200);
      assert.deepEqual(result.body, [summaryOf(event)]);
    }
  });

  it("returns an event's details without RSVP questions, answers or attendance", async () => {
    const event = makeEvent({ eThumbnailPath: "https://example.test/baseline.jpg" });
    for (const session of [signedOut, signedIn]) {
      const result = await api.request("GET", `/api/v1/events/id/${eventId}`, undefined, {
        session,
        models: { Event: { findById: async () => event } },
      });

      assert.equal(result.status, 200);
      assert.deepEqual(result.body, summaryOf(event));
    }
  });

  it("returns a Discord event link in the details to guests", async () => {
    const link = { title: "Event link", url: "https://example.org/signup?from=discord" };
    const result = await api.request("GET", `/api/v1/events/id/${eventId}`, undefined, {
      session: signedOut,
      models: { Event: { findById: async () => makeEvent({ eAltLink: link }) } },
    });

    assert.equal(result.status, 200);
    assert.deepEqual(result.body.eAltLink, link);
  });

  it("lists an event's link with the event, for guests and signed-in visitors", async () => {
    const link = { title: "Event link", url: "https://example.org/signup?from=discord" };
    const withLink = makeEvent({ _id: "507f1f77bcf86cd799439031", eAltLink: link });
    const withoutLink = makeEvent({ _id: "507f1f77bcf86cd799439032", eAltLink: {} });
    for (const session of [signedOut, signedIn]) {
      const result = await api.request("GET", "/api/v1/events", undefined, {
        session,
        models: { Event: { find: async () => [withLink, withoutLink] } },
      });

      assert.equal(result.status, 200);
      assert.deepEqual(result.body[0].eAltLink, link);
      assert.equal("eAltLink" in result.body[1], false);
    }
  });

  it("lists a link that has a url but no title", async () => {
    const event = makeEvent({ eAltLink: { url: "https://lu.ma/iuga" } });
    const result = await api.request("GET", "/api/v1/events", undefined, {
      session: signedOut,
      models: { Event: { find: async () => [event] } },
    });

    assert.equal(result.status, 200);
    assert.deepEqual(result.body[0].eAltLink, { url: "https://lu.ma/iuga" });
  });

  it("returns only a link's title and url, not other stored keys", async () => {
    const event = makeEvent({
      eAltLink: { title: "Event link", url: "https://lu.ma/iuga", reviewerNote: "internal" },
    });
    const models = { Event: { find: async () => [event], findById: async () => event } };
    const listing = await api.request("GET", "/api/v1/events", undefined, { session: signedOut, models });
    const details = await api.request("GET", `/api/v1/events/id/${eventId}`, undefined, { session: signedOut, models });

    const expected = { title: "Event link", url: "https://lu.ma/iuga" };
    assert.deepEqual(listing.body[0].eAltLink, expected);
    assert.deepEqual(details.body.eAltLink, expected);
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
          Event: {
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

  it("keeps an unpublished event out of listings and refuses direct viewing", async () => {
    const hidden = makeEvent({ eUnpublishedAt: new Date() });
    const visible = makeEvent({ _id: otherEventId });
    const models = {
      Event: {
        find: async (filter) =>
          [hidden, visible].filter((event) => filter.eUnpublishedAt !== null || !event.eUnpublishedAt),
        findById: async () => hidden,
      },
    };
    const listing = await api.request("GET", "/api/v1/events", undefined, { models });
    assert.deepEqual(listing.body.map((event) => event.eId), [otherEventId]);
    const detail = await api.request("GET", `/api/v1/events/id/${eventId}`, undefined, { models });
    assert.equal(detail.status, 404);
  });

  it("rejects an event lookup with a malformed id", async () => {
    const result = await api.request("GET", "/api/v1/events/id/not-an-id");

    assert.equal(result.status, 400);
  });

  it("no longer offers native RSVP, withdrawal or participant records", async () => {
    const unreachable = new Proxy({}, {
      get() {
        throw new Error("a retired RSVP route reached the database");
      },
    });
    const models = { Event: unreachable, Participant: unreachable };
    for (const [method, path, body] of [
      ["POST", "/api/v1/events/rsvp", { eId: eventId, rsvpAnswers: [] }],
      ["DELETE", `/api/v1/events/withdraw/${eventId}/${otherEventId}`],
      ["GET", `/api/v1/events/${otherEventId}`],
    ]) {
      const result = await api.request(method, path, body, { models });
      assert.equal(result.status, 404, `${method} ${path}`);
    }
  });
});
