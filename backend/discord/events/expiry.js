import { statusCard } from "./card.js";
import { NO_MENTIONS } from "../platform/interactions.js";

export const EVENT_OVER_MESSAGE = "This event is already over, so its request can't be reviewed.";

const COLOR_EXPIRED = 0x99aab5;
// Each closed request edits a card in the same channel, which Discord rate-limits.
const BATCH_SIZE = 5;
const DIRECT_MESSAGE_WINDOW = 24 * 60 * 60_000;

// Requests saved before the form required an end time are over once they start.
const overSince = (submission) => submission.eEndDate ?? submission.eStartDate;

export function isEventOver(submission, time) {
  return overSince(submission) <= time;
}

function pendingAndOver(time) {
  return {
    status: "pending",
    $or: [{ eEndDate: { $lte: time } }, { eEndDate: null, eStartDate: { $lte: time } }],
  };
}

/*
 * @behavior Mark pending requests expired once their event is over, close their approval cards, and
 *           tell each officer unless the event ended more than a day ago. Only the worker that changes
 *           a request's status contacts Discord, and a Discord failure is logged without reopening the
 *           request. A backlog clears over several runs.
 */
export async function expirePastRequests({ submissions, client, approvalChannelId, now = () => new Date(), log = console }) {
  for (let count = 0; count < BATCH_SIZE; count++) {
    const expired = await submissions.findOneAndUpdate(
      pendingAndOver(now()),
      { $set: { status: "expired" } },
      { returnDocument: "after", lean: true },
    );
    if (!expired) return;

    await closeApprovalCard(expired);
    await tellOfficer(expired);
  }

  async function closeApprovalCard(expired) {
    if (!expired.discordMessageId) return;
    try {
      await client.editMessage(approvalChannelId, expired.discordMessageId, {
        embeds: [statusCard(expired, { color: COLOR_EXPIRED, statusText: "Closed. The event passed before it was reviewed." })],
        components: [],
        allowed_mentions: NO_MENTIONS,
      });
    } catch (error) {
      log.error(`Closing the approval card for expired request ${expired._id} failed: ${error.message}`);
    }
  }

  async function tellOfficer(expired) {
    if (now() - overSince(expired) > DIRECT_MESSAGE_WINDOW) return;
    try {
      await client.sendDirectMessage(expired.submitterDiscordId, {
        allowed_mentions: NO_MENTIONS,
        content: `Your event "${expired.eName}" passed before it was reviewed, so it wasn't published and the request is closed.`,
      });
    } catch (error) {
      log.error(`Expired request DM for ${expired._id} failed: ${error.message}`);
    }
  }
}
