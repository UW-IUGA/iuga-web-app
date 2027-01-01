import { createEventAnnouncements } from "./announcements.js";
import { createEventTakedown, takedownButton } from "./takedown.js";
import { categoriesOf, statusCard } from "./card.js";
import { EVENT_OVER_MESSAGE, isEventOver } from "./expiry.js";
import { NO_MENTIONS, displayName, modalText, neutralizeMentions, reply, updateCard } from "../platform/interactions.js";
import {
  COLOR_APPROVED,
  COLOR_DENIED,
  isRecordId,
  reasonModal,
  reviewButtons,
  REVIEWED_MESSAGE,
  STALE_MESSAGE,
} from "../review.js";
import { publishApprovedEvent } from "../../eventPublication.js";

const REVIEW_PREFIX = "event-";
export const APPROVE_ACTION = `${REVIEW_PREFIX}approve`;
export const DENY_ACTION = `${REVIEW_PREFIX}deny`;
export const DENY_REASON_ACTION = `${REVIEW_PREFIX}deny-reason`;
const REASON_LIMIT = 500;

// The Approve and Deny buttons on a submission's approval card.
export function approvalCardButtons(submissionId) {
  return reviewButtons(REVIEW_PREFIX, submissionId);
}

/*
 * @behavior Let moderators (or administrators) approve or deny a submitted event. Approval publishes
 *           exactly one event, then announces it in Discord; denial tells the officer why.
 *           A submission is reviewed once, never by the officer who sent it, and can't be approved
 *           after the event is over.
 * @param models — provides DiscordEventSubmissions and Event
 * @param client — Discord REST client with postMessage, createScheduledEvent, and sendDirectMessage
 * @param roles — server roles; decides who may review
 * @param config — { announcementChannelId, guildId }
 * @param now — returns the current Date
 */
export function createEventReviewing({ models, client, roles, config, now }) {
  const submissions = () => models.DiscordEventSubmissions;
  const announcements = createEventAnnouncements({
    client,
    channelId: config.announcementChannelId,
    guildId: config.guildId,
    now,
  });

  const takedown = createEventTakedown({ models, roles, client, announcements, now, approvalChannelId: config.approvalChannelId });

  async function replyNoLongerPending(id) {
    const submission = await submissions().findById(id);
    return reply(submission?.status === "expired" ? EVENT_OVER_MESSAGE : REVIEWED_MESSAGE);
  }

  async function approve(interaction, id) {
    const reviewer = interaction.member;
    if (!roles.canReview(reviewer)) return reply("Only moderators or IUGA officers can approve events.");
    if (!isRecordId(id)) return reply(STALE_MESSAGE);

    const refusalFor = (submission) => {
      if (submission.submitterDiscordId === reviewer.user.id) return "You cannot approve your own event.";
      if (isEventOver(submission, now())) return EVENT_OVER_MESSAGE;
      return null;
    };
    let result;
    try {
      result = await publishApprovedEvent({
        Event: models.Event,
        submissions: submissions(),
        id,
        reviewableStatuses: ["pending"],
        prepareApproval: (submission) => {
          const refusal = refusalFor(submission);
          if (refusal) return { refusal };
          return { eventFields: publishedEventFields(submission), approvalFields: { reviewerDiscordId: reviewer.user.id } };
        },
      });
    } catch (error) {
      console.error(`Event publish failed: ${error.message}`);
      return reply("Couldn't confirm publication. Try approving again to check the current status.");
    }
    if (result.kind === "missing") return reply(STALE_MESSAGE);
    if (result.kind === "reviewed") return replyNoLongerPending(id);
    if (result.kind === "refused") return reply(result.refusal);

    const approved = result.submission;
    const { problems, latest } = await announceApproved(id, approved);
    if (latest?.removalAction) {
      return updateCard(statusCard(approved, { color: COLOR_APPROVED, statusText: "Taken off the website." }), takedownButton(id));
    }
    const statusText = [`Approved by ${displayName(reviewer)}. Published to the Events page.`, ...problems].join(" ");
    return updateCard(statusCard(approved, { color: COLOR_APPROVED, statusText }), takedownButton(id));
  }

  // The event is already published, so a failed announcement is reported on the card, not undone.
  async function announceApproved(id, submission) {
    const { problems, ...created } = await announcements.announce(submission);
    if (Object.keys(created).length) {
      try {
        await submissions().updateOne({ _id: id }, { $set: created });
      } catch (error) {
        console.error(`Saving announcement IDs failed: ${error.message}`);
      }
    }
    let latest;
    try {
      latest = await submissions().findById(id);
      // An older approval card can be managed while this approval is still posting to Discord.
      if (latest?.removalAction) problems.push(...await takedown.cleanUpDiscord(latest));
    } catch (error) {
      console.error(`Checking event publication status failed: ${error.message}`);
    }
    return { problems, latest };
  }

  async function startDeny(interaction, id) {
    const reviewer = interaction.member;
    if (!roles.canReview(reviewer)) return reply("Only moderators or IUGA officers can deny events.");
    if (!isRecordId(id)) return reply(STALE_MESSAGE);

    const submission = await submissions().findById(id);
    if (!submission) return reply(STALE_MESSAGE);
    if (submission.status !== "pending") return replyNoLongerPending(id);
    if (submission.submitterDiscordId === reviewer.user.id) return reply("You cannot deny your own event.");

    return reasonModal({
      customId: `${DENY_REASON_ACTION}:${id}`,
      title: "Deny event",
      label: "Reason (optional)",
      required: false,
      maxLength: REASON_LIMIT,
    });
  }

  async function deny(interaction, id) {
    const reviewer = interaction.member;
    if (!roles.canReview(reviewer)) return reply("Only moderators or IUGA officers can deny events.");
    if (!isRecordId(id)) return reply(STALE_MESSAGE);

    const existing = await submissions().findById(id);
    if (!existing) return reply(STALE_MESSAGE);
    if (existing.submitterDiscordId === reviewer.user.id) return reply("You cannot deny your own event.");

    const reason = neutralizeMentions(modalText(interaction, "reason").trim()).slice(0, REASON_LIMIT);
    const set = { status: "denied", reviewerDiscordId: reviewer.user.id };
    if (reason) set.denyReason = reason;

    const claimed = await submissions().findOneAndUpdate({ _id: id, status: "pending" }, { $set: set }, { new: true });
    if (!claimed) return replyNoLongerPending(id);

    try {
      await client.sendDirectMessage(claimed.submitterDiscordId, {
        allowed_mentions: NO_MENTIONS,
        content: `Your event "${claimed.eName}" was not approved.${reason ? ` Reason: ${reason}` : ""}`,
      });
    } catch (error) {
      console.error(`Denial DM failed: ${error.message}`);
    }

    return updateCard(statusCard(claimed, { color: COLOR_DENIED, statusText: `Denied by ${displayName(reviewer)}.` }));
  }

  return { approve, startDeny, deny, takedown };
}

function publishedEventFields(submission) {
  const fields = {
    eName: submission.eName,
    eOrganizers: submission.rsoName,
    eStartDate: submission.eStartDate,
    eLocation: submission.eLocation,
    eDescription: submission.eDescription,
    eLabels: categoriesOf(submission),
  };
  if (submission.eEndDate) fields.eEndDate = submission.eEndDate;
  if (submission.rsvpUrl) fields.eAltLink = { title: "Event link", url: submission.rsvpUrl };
  return fields;
}
