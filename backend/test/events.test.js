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

function attendanceModels(event, seed = []) {
  const records = new Map(seed.map((participant) => [String(participant._id), { eID: event._id, ...participant }]));
  const contains = (ids, id) => ids.some((value) => String(value) === String(id));

  class Participants {
    constructor(fields) {
      Object.assign(this, fields, { _id: new mongoose.Types.ObjectId() });
    }

    async save() {
      records.set(String(this._id), this);
      return this;
    }

    static async find({ _id, pUID }) {
      return [...records.values()].filter(
        (participant) => contains(_id.$in, participant._id) && String(participant.pUID) === String(pUID),
      );
    }

    static async deleteOne({ _id }) {
      records.delete(String(_id));
    }

    static async deleteMany({ _id }) {
      for (const id of _id.$in) records.delete(String(id));
    }
  }

  return {
    Events: {
      findById() {
        const snapshot = { ...event, eParticipants: [...event.eParticipants] };
        return {
          ...query({
            ...snapshot,
            eParticipants: snapshot.eParticipants.map((id) => records.get(String(id))).filter(Boolean),
          }),
          then(resolve, reject) {
            return Promise.resolve(snapshot).then(resolve, reject);
          },
        };
      },
      async updateOne(filter, change) {
        const expected = filter.eParticipants ?? filter.$or?.[0].eParticipants;
        if (expected && JSON.stringify(event.eParticipants) !== JSON.stringify(expected)) {
          return { matchedCount: 0 };
        }
        if (change.$push) {
          event.eParticipants.push(change.$push.eParticipants);
        }
        if (change.$pull) {
          event.eParticipants = event.eParticipants.filter(
            (id) => !contains(change.$pull.eParticipants.$in, id),
          );
        }
        return { matchedCount: 1 };
      },
    },
    Participants,
    Users: {
      async find({ _id }) {
        return [
          { _id: userId, uDisplayName: "Alex Green", uEmail: "alex@example.test" },
          { _id: "507f1f77bcf86cd799439099", uDisplayName: "Sam Rivera", uEmail: "sam@example.test" },
          { _id: "507f1f77bcf86cd799439098", uDisplayName: "old@example.test" },
        ].filter(({ _id: id }) => contains(_id.$in, id));
      },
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
        participants: 1,
        showParticipants: true,
        hasRSVPd: true,
      },
    ]);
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
        participants: 0,
        showParticipants: true,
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
        findById: () => Object.assign(hidden, query(hidden)),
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

  const rsvpPath = "/api/v1/events/rsvp";
  const detailsPath = `/api/v1/events/id/${eventId}`;
  const cancelPath = `${rsvpPath}/${eventId}`;

  for (const offset of [-1, 0, 1]) {
    it(`enforces the RSVP cutoff when the event starts in ${offset} ms`, async (t) => {
      const now = new Date("2026-10-13T09:00:00Z");
      t.mock.timers.enable({ apis: ["Date"], now });
      const event = makeEvent({ eStartDate: new Date(now.getTime() + offset) });
      const result = await api.request("POST", rsvpPath,
        { eId: eventId, rsvpAnswers: [] },
        { models: attendanceModels(event) });
      assert.equal(result.status, offset > 0 ? 200 : 400);
      assert.equal(event.eParticipants.length, offset > 0 ? 1 : 0);
    });
  }

  it("keeps an RSVP private by default, while still counting it", async () => {
    const models = attendanceModels(makeEvent());
    const register = await api.request("POST", rsvpPath, { eId: eventId, rsvpAnswers: [] }, { models });
    assert.equal(register.status, 200);
    const result = await api.request("GET", detailsPath, undefined, { models });
    assert.equal(result.body.hasRSVPd, true);
    assert.equal(result.body.participants, 1);
    assert.deepEqual(result.body.publicAttendees, []);
  });

  it("lists only explicitly public names, never emails, and respects event visibility", async () => {
    const staleId = new mongoose.Types.ObjectId();
    const legacyId = new mongoose.Types.ObjectId();
    const emailOnlyId = new mongoose.Types.ObjectId();
    const event = makeEvent({ eParticipants: [legacyId, emailOnlyId] });
    const models = attendanceModels(event, [
      { _id: legacyId, pUID: "507f1f77bcf86cd799439099", rsvpAnswers: [] },
      { _id: emailOnlyId, pUID: "507f1f77bcf86cd799439098", isPublic: true },
      { _id: staleId, pUID: "507f1f77bcf86cd799439099", isPublic: true },
    ]);
    const payload = { eId: eventId, rsvpAnswers: [], isPublic: true };
    assert.equal((await api.request("POST", rsvpPath, payload, { models })).status, 200);
    const config = { models, session: { isAuthenticated: false } };
    const visible = await api.request("GET", detailsPath, undefined, config);
    assert.equal(visible.body.participants, 3);
    assert.deepEqual(visible.body.publicAttendees, [{ name: "Alex Green" }]);
    event.eShowParticipants = false;
    const hidden = await api.request("GET", detailsPath, undefined, config);
    assert.equal(hidden.body.participants, null);
    assert.deepEqual(hidden.body.publicAttendees, []);
  });

  it("does not turn a hidden registration into a public name when visibility changes", async () => {
    const event = makeEvent({ eShowParticipants: false });
    const models = attendanceModels(event);
    const payload = { eId: eventId, rsvpAnswers: [], isPublic: true };

    assert.equal((await api.request("POST", rsvpPath, payload, { models })).status, 400);
    assert.equal((await api.request("POST", rsvpPath, { ...payload, isPublic: false }, { models })).status, 200);
    event.eShowParticipants = true;
    const result = await api.request("GET", detailsPath, undefined, { models });
    assert.equal(result.body.participants, 1);
    assert.deepEqual(result.body.publicAttendees, []);
  });

  it("withdraws only the signed-in attendee, updates the count and allows rejoining", async () => {
    const otherId = new mongoose.Types.ObjectId();
    const event = makeEvent({ eParticipants: [otherId] });
    const models = attendanceModels(event, [
      { _id: otherId, pUID: "507f1f77bcf86cd799439099", rsvpAnswers: [] },
    ]);
    const payload = { eId: eventId, rsvpAnswers: [], isPublic: true };
    assert.equal((await api.request("POST", rsvpPath, payload, { models })).status, 200);
    assert.equal((await api.request("DELETE", cancelPath, { participantId: otherId }, { models })).status, 200);
    const result = await api.request("GET", detailsPath, undefined, { models });
    assert.equal(result.body.hasRSVPd, false);
    assert.equal(result.body.participants, 1);
    assert.deepEqual(result.body.publicAttendees, []);
    assert.deepEqual(event.eParticipants, [otherId]);
    assert.equal((await api.request("POST", rsvpPath, payload, { models })).status, 200);
  });

  it("rejects unsigned mutations and non-boolean visibility", async () => {
    const payload = { eId: eventId, rsvpAnswers: [], isPublic: true };
    const signedOut = { session: { isAuthenticated: false } };
    assert.equal((await api.request("POST", rsvpPath, payload, signedOut)).status, 401);
    assert.equal((await api.request("DELETE", cancelPath, undefined, signedOut)).status, 401);
    assert.equal((await api.request("POST", rsvpPath, { ...payload, isPublic: "true" })).status, 400);
  });

  it("requires configured answers and returns them only to their author", async () => {
    const event = makeEvent({ rsvpQuestions: [{ qId: "diet", qString: "Dietary needs?" }] });
    const models = attendanceModels(event);
    const request = { eId: eventId, rsvpAnswers: [] };
    assert.equal((await api.request("POST", rsvpPath, request, { models })).status, 400);
    const rsvpAnswers = [{ qId: "diet", aString: "None" }];
    assert.equal((await api.request("POST", rsvpPath, { ...request, rsvpAnswers }, { models })).status, 200);
    const ownDetail = await api.request("GET", detailsPath, undefined, { models });
    assert.deepEqual(ownDetail.body.rsvpAnswers, rsvpAnswers);
    const publicDetail = await api.request("GET", detailsPath, undefined, {
      models,
      session: { isAuthenticated: false },
    });
    assert.deepEqual(publicDetail.body.rsvpAnswers, []);
  });

  it("never creates two active RSVPs when submissions race", async () => {
    const event = makeEvent();
    const models = attendanceModels(event);
    const payload = { eId: eventId, rsvpAnswers: [] };
    const responses = await Promise.all([
      api.request("POST", rsvpPath, payload, { models }),
      api.request("POST", rsvpPath, payload, { models }),
    ]);
    assert.deepEqual(responses.map(({ status }) => status).sort(), [200, 400]);
    assert.equal(event.eParticipants.length, 1);
  });

  it("keeps external and no-registration events out of native registration", async () => {
    for (const fields of [
      { eAltLink: { url: "https://example.test/signup" } },
      { eRsvpEnabled: false },
    ]) {
      const event = makeEvent(fields);
      const models = attendanceModels(event);
      const payload = { eId: eventId, rsvpAnswers: [] };
      assert.equal((await api.request("POST", rsvpPath, payload, { models })).status, 400);
      const result = await api.request("GET", detailsPath, undefined, { models });
      assert.equal(result.body.participants, null);
      assert.deepEqual(result.body.publicAttendees, []);
      if (fields.eAltLink) assert.deepEqual(result.body.eAltLink, fields.eAltLink);
    }
  });
});
