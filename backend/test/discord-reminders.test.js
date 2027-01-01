import assert from "node:assert/strict";
import { test } from "node:test";

const now = new Date("2026-12-01T20:00:00Z");

const minutesFromNow = (minutes) => new Date(+now + minutes * 60_000);

function storage(storedSubmissions) {
  const matches = (submission, filter) => Object.entries(filter).every(([key, value]) => {
    if (key === "$or") return value.some((part) => matches(submission, part));
    if (value === null) return submission[key] == null;
    if (value && "$ne" in Object(value)) return submission[key] != value.$ne;
    if (value?.$gt) return submission[key] > value.$gt && submission[key] <= value.$lte;
    if (value?.$lte) return submission[key] <= value.$lte;
    return submission[key] === value;
  });
  return {
    async findOneAndUpdate(filter, update) {
      const submission = storedSubmissions.find((candidate) => matches(candidate, filter));
      if (!submission) return null;
      Object.assign(submission, update.$set);
      return { ...submission };
    },
    async exists(filter) {
      return storedSubmissions.some((submission) => matches(submission, filter));
    },
    async updateOne(filter, update) {
      const submission = storedSubmissions.find((candidate) => matches(candidate, filter));
      if (submission) Object.assign(submission, update.$set);
    },
  };
}

const event = (id, minutes, overrides = {}) => ({
  _id: id, status: "approved", publishedEventId: id, eName: "Study @everyone",
  eLocation: "Campus", eStartDate: new Date(+now + minutes * 60_000),
  announcementChannelId: "events", ...overrides,
});

test("posts one quiet reminder for a due event across workers and skips removed, late, and pending events", async () => {
  const { sendDueEventReminders } = await import("../discord/events/reminders.js");
  const submissions = storage([
    event("due", 60), event("early", 61), event("started", 0),
    event("cancelled", 20, { removalAction: "cancel" }), event("unpublished", 20, { removalAction: "unpublish" }),
    event("pending", 20, { status: "pending" }),
  ]);
  const messages = [];
  const options = { submissions, client: { async postMessage(channel, body) { messages.push([channel, body]); } },
    channelId: "fallback", now: () => now };
  await Promise.all([sendDueEventReminders(options), sendDueEventReminders(options)]);
  await sendDueEventReminders(options);
  assert.equal(messages.length, 1);
  assert.equal(messages[0][0], "events");
  assert.deepEqual(messages[0][1].allowed_mentions, { parse: [] });
  assert.equal(messages[0][1].enforce_nonce, true);
  assert.match(messages[0][1].content, /Study/);
});

test("pings only the roles from the original announcement", async () => {
  const { sendDueEventReminders } = await import("../discord/events/reminders.js");
  const messages = [];
  await sendDueEventReminders({
    submissions: storage([
      event("announced", 30, { announcementMessageId: "post", interestRoleIds: ["123", "456"] }),
      event("not-announced", 45, { interestRoleIds: ["789"] }),
    ]),
    client: { async postMessage(_channel, body) { messages.push(body); } },
    channelId: "fallback", now: () => now,
  });
  assert.equal(messages.length, 2);
  assert.deepEqual(messages[0].allowed_mentions, { parse: [], roles: ["123", "456"] });
  assert.match(messages[0].content, /^<@&123> <@&456>\n/);
  assert.deepEqual(messages[1].allowed_mentions, { parse: [] });
  assert.doesNotMatch(messages[1].content, /<@&/);
});

test("retries a failed post after the claim expires with the same Discord nonce", async () => {
  const { sendDueEventReminders } = await import("../discord/events/reminders.js");
  const submission = event("retry", 45);
  const submissions = storage([submission]);
  let clock = now;
  const nonces = [];
  const options = {
    submissions, channelId: "fallback", now: () => clock, log: { error() {} },
    client: {
      async postMessage(_channel, body) {
        nonces.push(body.nonce);
        if (nonces.length === 1) throw new Error("Temporary failure");
      },
    },
  };
  await sendDueEventReminders(options);
  assert.equal(submission.reminderSentAt, undefined);
  await sendDueEventReminders(options);
  assert.deepEqual(nonces, ["retry"]);
  clock = new Date(+now + 60_000);
  await sendDueEventReminders(options);
  assert.deepEqual(nonces, ["retry", "retry"]);
  assert.equal(submission.reminderSentAt, clock);
});

test("retracts a reminder when the event is canceled during Discord delivery", async () => {
  const { sendDueEventReminders } = await import("../discord/events/reminders.js");
  const submission = event("race", 45);
  const removals = [];
  await sendDueEventReminders({
    submissions: storage([submission]), now: () => now, channelId: "fallback",
    client: {
      async postMessage() {
        submission.removalAction = "cancel";
        return { id: "reminder" };
      },
      async deleteMessage(channel, message) {
        removals.push([channel, message]);
      },
    },
  });
  assert.deepEqual(removals, [["events", "reminder"]]);
});

const request = (id, overrides = {}) => ({
  _id: id, status: "pending", submitterDiscordId: `officer-${id}`, discordMessageId: `card-${id}`,
  rsoName: "IUGA", eName: `Event ${id}`, eLocation: "Campus", eDescription: "Snacks", eLabels: ["Social"],
  eStartDate: minutesFromNow(-90), eEndDate: minutesFromNow(-30), ...overrides,
});

function recordingClient(overrides = {}) {
  const edits = [];
  const directMessages = [];
  return {
    edits, directMessages,
    async editMessage(channelId, messageId, body) { edits.push({ channelId, messageId, body }); },
    async sendDirectMessage(userId, body) { directMessages.push({ userId, body }); },
    ...overrides,
  };
}

test("closes a pending request once its event ends, updating the card and telling the officer once", async () => {
  const { expirePastRequests } = await import("../discord/events/expiry.js");
  const ended = request("ended", { eEndDate: now });
  const client = recordingClient();
  const options = { submissions: storage([ended]), client, approvalChannelId: "approvals", now: () => now };
  await Promise.all([expirePastRequests(options), expirePastRequests(options)]);

  assert.equal(ended.status, "expired");
  assert.equal(client.edits.length, 1);
  const [{ channelId, messageId, body }] = client.edits;
  assert.deepEqual([channelId, messageId], ["approvals", "card-ended"]);
  assert.deepEqual(body.components, []);
  assert.match(body.embeds[0].footer.text, /passed before it was reviewed/);
  assert.equal(client.directMessages.length, 1);
  assert.equal(client.directMessages[0].userId, "officer-ended");
  assert.match(client.directMessages[0].body.content, /"Event ended" passed before it was reviewed/);
  assert.deepEqual(client.directMessages[0].body.allowed_mentions, { parse: [] });
});

test("leaves requests alone that are still running, upcoming, or already reviewed", async () => {
  const { expirePastRequests } = await import("../discord/events/expiry.js");
  const requests = [
    request("running", { eEndDate: minutesFromNow(1) }),
    request("upcoming-without-end", { eStartDate: minutesFromNow(1), eEndDate: undefined }),
    request("approved", { status: "approved" }),
    request("denied", { status: "denied" }),
  ];
  const client = recordingClient();
  await expirePastRequests({ submissions: storage(requests), client, approvalChannelId: "approvals", now: () => now });
  assert.deepEqual(requests.map(({ status }) => status), ["pending", "pending", "approved", "denied"]);
  assert.equal(client.edits.length + client.directMessages.length, 0);
});

test("treats a request with no end time as over once it starts", async () => {
  const { expirePastRequests } = await import("../discord/events/expiry.js");
  const started = request("started", { eStartDate: now, eEndDate: undefined });
  await expirePastRequests({
    submissions: storage([started]), client: recordingClient(), approvalChannelId: "approvals", now: () => now,
  });
  assert.equal(started.status, "expired");
});

test("closes a request more than a day late without messaging the officer", async () => {
  const { expirePastRequests } = await import("../discord/events/expiry.js");
  const requests = [
    request("one-day", { eEndDate: minutesFromNow(-24 * 60) }),
    request("older", { eEndDate: minutesFromNow(-24 * 60 - 1) }),
  ];
  const client = recordingClient();
  await expirePastRequests({ submissions: storage(requests), client, approvalChannelId: "approvals", now: () => now });
  assert.deepEqual(client.edits.map(({ messageId }) => messageId), ["card-one-day", "card-older"]);
  assert.deepEqual(client.directMessages.map(({ userId }) => userId), ["officer-one-day"]);
});

test("a failed card update or direct message doesn't stop the remaining requests", async () => {
  const { expirePastRequests } = await import("../discord/events/expiry.js");
  const requests = [request("first"), request("second")];
  const attempts = [];
  const errors = [];
  const fail = (kind) => async () => {
    attempts.push(kind);
    throw new Error(`${kind} unavailable`);
  };
  await expirePastRequests({
    submissions: storage(requests), approvalChannelId: "approvals", now: () => now,
    client: { editMessage: fail("card"), sendDirectMessage: fail("message") },
    log: { error: (message) => errors.push(message) },
  });
  assert.deepEqual(requests.map(({ status }) => status), ["expired", "expired"]);
  assert.deepEqual(attempts.toSorted(), ["card", "card", "message", "message"]);
  assert.equal(errors.length, 4);
});

test("the running timer sends reminders and closes past requests until it is stopped", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const { startEventTimers } = await import("../discord/events/reminders.js");
  const stored = [event("due", 30), request("ended")];
  const client = recordingClient({ posts: [], async postMessage(channelId) { this.posts.push(channelId); } });
  const settle = () => new Promise((resolve) => setImmediate(resolve));
  const stop = startEventTimers({
    submissions: storage(stored), client, announcementChannelId: "events", approvalChannelId: "approvals", now: () => now,
  });
  await settle();
  assert.deepEqual(client.posts, ["events"]);
  assert.deepEqual(client.edits.map(({ channelId }) => channelId), ["approvals"]);

  stored.push(request("later"));
  t.mock.timers.tick(60_000);
  await settle();
  assert.equal(client.edits.length, 2);

  stop();
  stored.push(request("after-stop"), event("due-after-stop", 30));
  t.mock.timers.tick(60_000);
  await settle();
  assert.equal(client.edits.length, 2);
  assert.deepEqual(client.posts, ["events"]);
});

test("closes past requests without sending reminders when no announcement channel is set", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const { startEventTimers } = await import("../discord/events/reminders.js");
  const ended = request("ended");
  const due = event("due", 30, { announcementChannelId: undefined });
  const posts = [];
  const stop = startEventTimers({
    submissions: storage([due, ended]), now: () => now, approvalChannelId: "approvals",
    client: recordingClient({ async postMessage(channelId) { posts.push(channelId); } }),
  });
  await new Promise((resolve) => setImmediate(resolve));
  stop();
  assert.equal(ended.status, "expired");
  assert.deepEqual(posts, []);
});
