import assert from "node:assert/strict";
import { test } from "node:test";

const now = new Date("2026-12-01T20:00:00Z");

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
