import { BUTTON_DANGER, BUTTON_SECONDARY, NO_MENTIONS, buttonRow, reply } from "../platform/interactions.js";
import { COLOR_DENIED, isRecordId, STALE_MESSAGE } from "../review.js";

import { DISCORD_ERROR } from "../platform/client.js";
import { statusCard } from "./card.js";

export const START_TAKEDOWN = "event-start-takedown";
export const CONFIRM_UNPUBLISH = "event-confirm-unpublish";
export const CONFIRM_CANCEL = "event-confirm-cancel";

export function takedownButton(id) {
  return buttonRow([{ label: "Manage published event", customId: `${START_TAKEDOWN}:${id}`, style: BUTTON_SECONDARY }]);
}

function confirmationButtons(id) {
  return buttonRow([
    { label: "Remove event listing", customId: `${CONFIRM_UNPUBLISH}:${id}`, style: BUTTON_SECONDARY },
    { label: "Cancel event", customId: `${CONFIRM_CANCEL}:${id}`, style: BUTTON_DANGER },
  ]);
}

export function createEventTakedown({ models, roles, client, announcements, now, approvalChannelId }) {
  function validate(interaction, id) {
    if (!roles.canReview(interaction.member)) return reply("Only moderators or IUGA officers can take down events.");
    if (!isRecordId(id)) return reply(STALE_MESSAGE);
  }

  async function start(interaction, id) {
    const refused = validate(interaction, id);
    if (refused) return refused;
    const submission = await models.DiscordEventSubmissions.findById(id);
    if (submission?.status !== "approved" || !submission.publishedEventId) return reply(STALE_MESSAGE);
    if (submission.removalAction) {
      return reply("This event is already off the website. You can retry Discord cleanup.", {
        components: retryButton(id, submission.removalAction),
      });
    }
    return reply(
      `Take “${submission.eName}” off the website? Remove event listing deletes the Discord announcement. Cancel event marks the original announcement as canceled without sending a new message. Both remove the Discord Scheduled Event.`,
      { components: confirmationButtons(id) },
    );
  }

  async function startFromMessage(interaction) {
    if (!roles.canReview(interaction.member)) return reply("Only moderators or IUGA officers can take down events.");
    const messageId = interaction.data?.target_id;
    if (!approvalChannelId || interaction.channel_id !== approvalChannelId || !/^\d+$/.test(messageId ?? "")) {
      return reply("Use this action on a card in the event approval channel.");
    }
    const submission = await models.DiscordEventSubmissions.findOne({ discordMessageId: messageId });
    if (!submission) return reply(STALE_MESSAGE);
    return start(interaction, String(submission._id));
  }

  async function confirm(interaction, id, action) {
    const refused = validate(interaction, id);
    if (refused) return refused;
    const submission = await hidePublication(id, action, interaction.member.user.id);
    if (!submission) return reply(STALE_MESSAGE);
    if (submission.removalAction !== action) {
      return reply("This event has already been taken down using the other option.", {
        components: retryButton(id, submission.removalAction),
      });
    }

    const problems = await cleanUpDiscord(submission);
    const cardProblem = await updateApprovalCard(submission);
    if (cardProblem) problems.push(cardProblem);
    if (problems.length) {
      return reply(`The event is off the website. ${problems.join(" ")}`, { components: retryButton(id, action) });
    }
    return reply(action === "cancel" ? "Event canceled." : "Event listing removed.");
  }

  async function updateApprovalCard(submission) {
    if (!approvalChannelId || !submission.discordMessageId) return;
    const statusText = submission.removalAction === "cancel" ? "Canceled. Off the website." : "Unpublished.";
    try {
      await client.editMessage(approvalChannelId, submission.discordMessageId, {
        embeds: [statusCard(submission, { color: COLOR_DENIED, statusText })],
        components: takedownButton(submission._id),
        allowed_mentions: NO_MENTIONS,
      });
    } catch (error) {
      if ([DISCORD_ERROR.UNKNOWN_MESSAGE, DISCORD_ERROR.UNKNOWN_CHANNEL].includes(error.discordCode)) return;
      console.error(`Updating event approval card failed: ${error.message}`);
      return "The approval card could not be updated.";
    }
  }

  async function cleanUpDiscord(submission) {
    return announcements.removePublication(submission, async (field) => {
      await models.DiscordEventSubmissions.updateOne({ _id: submission._id }, { $set: { [field]: true } });
    });
  }

  async function hidePublication(id, action, actor) {
    const submissions = models.DiscordEventSubmissions;
    const session = await models.Events.startSession();
    try {
      return await session.withTransaction(async () => {
        const submission = await submissions.findById(id, null, { session });
        if (submission?.status !== "approved" || !submission.publishedEventId) return null;
        if (submission.removalAction) return submission;

        const removedAt = now();
        // Retain the event document so participant references and the approval record remain valid.
        await models.Events.updateOne({ _id: submission.publishedEventId }, { $set: { eUnpublishedAt: removedAt } }, { session });
        return submissions.findOneAndUpdate(
          { _id: id, status: "approved" },
          { $set: { removalAction: action, removedByDiscordId: actor, removedAt } },
          { session, returnDocument: "after", runValidators: true },
        );
      }, { readConcern: { level: "snapshot" }, writeConcern: { w: "majority" } });
    } finally {
      await session.endSession();
    }
  }

  return {
    start,
    startFromMessage,
    cleanUpDiscord,
    unpublish: (interaction, id) => confirm(interaction, id, "unpublish"),
    cancel: (interaction, id) => confirm(interaction, id, "cancel"),
  };
}

function retryButton(id, action) {
  const customId = action === "cancel" ? CONFIRM_CANCEL : CONFIRM_UNPUBLISH;
  return buttonRow([{ label: "Retry Discord cleanup", customId: `${customId}:${id}`, style: BUTTON_SECONDARY }]);
}
