import { formatWhen } from "./card.js";
import { neutralizeMentions, NO_MENTIONS } from "../platform/interactions.js";

const MINUTE = 60_000;
const REMINDER_LEAD = 60 * MINUTE;
const CLAIM_DURATION = MINUTE;
const POST_TIMEOUT = 10_000;
const BATCH_SIZE = 25;

function eligibleAt(time) {
  return {
    status: "approved",
    publishedEventId: { $ne: null },
    removalAction: null,
    reminderSentAt: null,
    eStartDate: { $gt: time, $lte: new Date(+time + REMINDER_LEAD) },
  };
}

// An expiring claim lets a new worker resume after a crash. Discord's nonce protects short retries
// when Discord accepted a post but the worker did not receive or save the result.
export async function sendDueEventReminders({ submissions, client, channelId, now = () => new Date(), log = console }) {
  for (let count = 0; count < BATCH_SIZE; count++) {
    const time = now();
    const claimUntil = new Date(+time + CLAIM_DURATION);
    const row = await submissions.findOneAndUpdate(
      { ...eligibleAt(time), $or: [{ reminderClaimUntil: null }, { reminderClaimUntil: { $lte: time } }] },
      { $set: { reminderClaimUntil: claimUntil } },
      { sort: { eStartDate: 1 }, returnDocument: "after", lean: true },
    );
    if (!row) return;

    const claim = { _id: row._id, reminderClaimUntil: claimUntil };
    const destination = row.announcementChannelId || channelId;
    try {
      if (!await submissions.exists({ ...claim, ...eligibleAt(now()) })) continue;
      const message = await client.postMessage(destination, {
        content: [
          `Starting soon: **${neutralizeMentions(row.eName)}**`,
          `${formatWhen(row.eStartDate)} · ${neutralizeMentions(row.eLocation)}`,
          "https://iuga.info/events",
        ].join("\n"),
        allowed_mentions: NO_MENTIONS,
        nonce: String(row._id),
        enforce_nonce: true,
      }, { signal: AbortSignal.timeout(POST_TIMEOUT) });
      await submissions.updateOne(claim, { $set: { reminderSentAt: now() } });

      // If the event was taken down while Discord was handling the request, retract this post.
      if (message?.id && await submissions.exists({ _id: row._id, removalAction: { $ne: null } })) {
        await client.deleteMessage(destination, message.id);
      }
    } catch (error) {
      log.error(`Discord reminder for ${row._id} failed: ${error.message}`);
    }
  }
}

export function startEventReminders({ log = console, ...options }) {
  let timer;
  let stopped = false;

  async function tick() {
    try {
      await sendDueEventReminders({ ...options, log });
    } catch (error) {
      log.error(`Discord reminder check failed: ${error.message}`);
    } finally {
      if (!stopped) timer = setTimeout(tick, MINUTE).unref();
    }
  }

  void tick();
  return () => {
    stopped = true;
    clearTimeout(timer);
  };
}
