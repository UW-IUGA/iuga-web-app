import assert from "node:assert/strict";
import { test } from "node:test";

const now = new Date("2026-12-01T20:00:00Z");

function storage(rows) {
  const matches = (row, filter) => Object.entries(filter).every(([key, value]) => {
    if (key === "$or") return value.some((part) => matches(row, part));
    if (value === null) return row[key] == null;
    if (value && "$ne" in Object(value)) return row[key] != value.$ne;
    if (value?.$gt) return row[key] > value.$gt && row[key] <= value.$lte;
    if (value?.$lte) return row[key] <= value.$lte;
    return row[key] === value;
  });
  return {
    async findOneAndUpdate(filter, update) {
      const row = rows.find((candidate) => matches(candidate, filter));
      if (!row) return null;
      Object.assign(row, update.$set);
      return { ...row };
    },
    async exists(filter) {
      return rows.some((row) => matches(row, filter));
    },
    async updateOne(filter, update) {
      const row = rows.find((candidate) => matches(candidate, filter));
      if (row) Object.assign(row, update.$set);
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

test("retries a failed post after the claim expires with the same Discord nonce", async () => {
  const { sendDueEventReminders } = await import("../discord/events/reminders.js");
  const row = event("retry", 45);
  const submissions = storage([row]);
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
  assert.equal(row.reminderSentAt, undefined);
  await sendDueEventReminders(options);
  assert.deepEqual(nonces, ["retry"]);
  clock = new Date(+now + 60_000);
  await sendDueEventReminders(options);
  assert.deepEqual(nonces, ["retry", "retry"]);
  assert.equal(row.reminderSentAt, clock);
});

test("retracts a reminder when the event is canceled during Discord delivery", async () => {
  const { sendDueEventReminders } = await import("../discord/events/reminders.js");
  const row = event("race", 45);
  const removals = [];
  await sendDueEventReminders({
    submissions: storage([row]), now: () => now, channelId: "fallback",
    client: {
      async postMessage() {
        row.removalAction = "cancel";
        return { id: "reminder" };
      },
      async deleteMessage(channel, message) {
        removals.push([channel, message]);
      },
    },
  });
  assert.deepEqual(removals, [["events", "reminder"]]);
});
