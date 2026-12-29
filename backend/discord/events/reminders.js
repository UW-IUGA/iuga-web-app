import { formatWhen } from "./card.js";
import { expirePastRequests } from "./expiry.js";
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
    const claimedSubmission = await submissions.findOneAndUpdate(
      { ...eligibleAt(time), $or: [{ reminderClaimUntil: null }, { reminderClaimUntil: { $lte: time } }] },
      { $set: { reminderClaimUntil: claimUntil } },
      { sort: { eStartDate: 1 }, returnDocument: "after", lean: true },
    );
    if (!claimedSubmission) return;

    const claim = { _id: claimedSubmission._id, reminderClaimUntil: claimUntil };
    const destination = claimedSubmission.announcementChannelId || channelId;
    try {
      if (!await submissions.exists({ ...claim, ...eligibleAt(now()) })) continue;
      const roleIds = claimedSubmission.announcementMessageId ? (claimedSubmission.interestRoleIds ?? []) : [];
      const message = await client.postMessage(destination, {
        content: [
          ...(roleIds.length ? [roleIds.map((id) => `<@&${id}>`).join(" ")] : []),
          `Starting soon: **${neutralizeMentions(claimedSubmission.eName)}**`,
          `${formatWhen(claimedSubmission.eStartDate)} · ${neutralizeMentions(claimedSubmission.eLocation)}`,
          "https://iuga.info/events",
        ].join("\n"),
        allowed_mentions: roleIds.length ? { ...NO_MENTIONS, roles: roleIds } : NO_MENTIONS,
        nonce: String(claimedSubmission._id),
        enforce_nonce: true,
      }, { signal: AbortSignal.timeout(POST_TIMEOUT) });
      await submissions.updateOne(claim, { $set: { reminderSentAt: now() } });

      // If the event was taken down while Discord was handling the request, retract this post.
      if (message?.id && await submissions.exists({ _id: claimedSubmission._id, removalAction: { $ne: null } })) {
        await client.deleteMessage(destination, message.id);
      }
    } catch (error) {
      log.error(`Discord reminder for ${claimedSubmission._id} failed: ${error.message}`);
    }
  }
}

// Each check has its own timer, so a slow Discord reply in one never delays the other.
export function startEventTimers({ submissions, client, announcementChannelId, approvalChannelId, now, log = console }) {
  const stops = [everyMinute(
    () => expirePastRequests({ submissions, client, approvalChannelId, now, log }),
    (error) => log.error(`Discord expired request check failed: ${error.message}`),
  )];
  if (announcementChannelId) {
    stops.push(everyMinute(
      () => sendDueEventReminders({ submissions, client, channelId: announcementChannelId, now, log }),
      (error) => log.error(`Discord reminder check failed: ${error.message}`),
    ));
  }
  return () => stops.forEach((stop) => stop());
}

function everyMinute(check, onError) {
  let timer;
  let stopped = false;

  async function tick() {
    try {
      await check();
    } catch (error) {
      onError(error);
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
