import { DRAFT_LIFETIME_MS } from "./drafts.js";
import { eventForm, eventLinkForm, readEventForm } from "./form.js";
import { allowedAudience, audiencePicker } from "./audience.js";
import { statusCard } from "./card.js";
import { approvalCardButtons } from "./reviewing.js";
import {
  BUTTON_PRIMARY,
  BUTTON_SECONDARY,
  BUTTON_SUCCESS,
  COMPONENT_ACTION_ROW,
  COMPONENT_STRING_SELECT,
  NO_MENTIONS,
  RESPONSE_AUTOCOMPLETE,
  buttonRow,
  commandOptions,
  displayName,
  neutralizeMentions,
  reply,
  updateMessage,
} from "../platform/interactions.js";
import { COLOR_PENDING, isRecordId } from "../review.js";
import { validateSubmission } from "./submissionRules.js";

export const SEND_ACTION = "event-send";
export const EDIT_ACTION = "event-edit";
export const LINK_ACTION = "event-link";
export const PICK_RSO_ACTION = "event-pick-rso";
export const RSO_PING_ACTION = "event-rso-ping";
const AUTOCOMPLETE_LIMIT = 25;
const NOT_VERIFIED = "Only verified RSO officers can submit events. Use /rso-verify to ask the IUGA board to verify you.";
const NOT_YOUR_RSO = "You can only submit events for an RSO you're verified for. Choose one of your verified RSOs.";
const DRAFT_EXPIRED = "This draft expired. Run /event again.";
const PREVIEW_STATUS = "Preview: not sent yet. Reviewers see this card once you send it.";
const PREVIEW_PROMPT = "Check the date and time, then send your event for review.";
const PICK_AUDIENCE = "Pick at least one interest role to notify before sending for review.";
const BUTTON_LABEL_LIMIT = 80;
const ENTRY_LIMITS = { name: 200, when: 200, location: 200, description: 2000 };
const CATEGORY_PICK_LIMIT = 10;
const ENTRY_LABELS = [
  ["name", "Event name"],
  ["when", "When"],
  ["location", "Location"],
  ["categories", "Categories"],
  ["description", "Description"],
];

/*
 * @behavior Let an RSO officer draft an event: open the form, save and check their answers, preview the
 *           card, pick interest roles to notify, and send it to the approval channel. Every step re-checks
 *           that the draft is theirs and that they still represent its RSO.
 * @param models — provides DiscordEventDrafts and DiscordEventSubmissions
 * @param directory — the RSO directory; rsosOf(member) gives the RSOs a member represents and
 *                    membershipRoleOf(guildId, rsoName) gives an RSO's own members role
 * @param client — Discord REST client with postMessage
 * @param onboardingRoles — the roles members choose in onboarding; list(guildId) gives the roles officers may offer
 * @param roles — server roles; decides which roles officers may ping
 * @param config — { approvalChannelId, guildId }
 * @param now — returns the current Date
 */
export function createEventDrafting({ models, directory: rsoDirectory, client, onboardingRoles, roles, config, now }) {
  const submissions = () => models.DiscordEventSubmissions;
  const drafts = () => models.DiscordEventDrafts;

  /*
   * Decide which RSO an event is for, using only the RSOs the directory says this member represents.
   * Returns { rso } or { refusal } with the private message to send instead.
   */
  async function chooseRso(member, pickedKey) {
    const eligibleRsos = await rsoDirectory.rsosOf(member);
    if (eligibleRsos.length === 0) return { refusal: NOT_VERIFIED };
    if (pickedKey) {
      const selectedRso = eligibleRsos.find((rso) => rso.rsoKey === pickedKey);
      return selectedRso ? { rso: selectedRso } : { refusal: NOT_YOUR_RSO };
    }
    if (eligibleRsos.length > 1) return { eligibleRsos };
    return { rso: eligibleRsos[0] };
  }

  async function start(interaction) {
    const member = interaction.member;
    if (!member?.user) return reply("Use /event inside the IUGA server.");
    const pickedKey = interaction.data?.values?.[0] ?? commandOptions(interaction).rso;
    const { rso, refusal, eligibleRsos } = await chooseRso(member, pickedKey);
    if (refusal) return reply(refusal);
    if (eligibleRsos) {
      return reply("Which RSO is this event for?", {
        components: [{
          type: COMPONENT_ACTION_ROW,
          components: [{
            type: COMPONENT_STRING_SELECT,
            custom_id: PICK_RSO_ACTION,
            placeholder: "Choose your RSO",
            // shortcut: Discord limits a picker to 25 options; paginate if officers represent more.
            options: eligibleRsos.slice(0, AUTOCOMPLETE_LIMIT).map(({ rsoKey, rsoName }) => ({
              label: rsoName.slice(0, 100),
              value: rsoKey,
            })),
          }],
        }],
      });
    }
    const draft = await drafts().create({
      submitterDiscordId: member.user.id,
      rsoKey: rso.rsoKey,
      rsoName: rso.rsoName,
      expiresAt: draftExpiry(),
    });
    return eventForm(String(draft._id));
  }

  async function suggestRsos(interaction) {
    const member = interaction.member;
    const typed = String(interaction.data?.options?.find((option) => option.focused)?.value ?? "").toLowerCase();
    let eligibleRsos = [];
    try {
      if (member?.user) eligibleRsos = await rsoDirectory.rsosOf(member);
    } catch (error) {
      console.error(`RSO suggestions failed: ${error.message}`);
    }
    const choices = eligibleRsos
      .filter((rso) => rso.rsoName.toLowerCase().includes(typed))
      .slice(0, AUTOCOMPLETE_LIMIT)
      .map((rso) => ({ name: rso.rsoName, value: rso.rsoKey }));
    return { type: RESPONSE_AUTOCOMPLETE, data: { choices } };
  }

  async function interestRoles() {
    try {
      return await onboardingRoles.list(config.guildId);
    } catch (error) {
      console.error(`Onboarding roles failed: ${error.message}`);
      return [];
    }
  }

  async function rsoRoleOf(rso) {
    try {
      return await rsoDirectory.membershipRoleOf(config.guildId, rso.rsoName);
    } catch (error) {
      console.error(`RSO role lookup failed: ${error.message}`);
      return null;
    }
  }

  // Everyone the event notifies: the officer's own RSO unless they turned it off, then their picks.
  function audienceFor(draft, rsoRole) {
    const picks = audienceOf(draft);
    const pingsRso = rsoRole && !draft.skipRsoPing && roles.canBePinged(rsoRole, config.guildId);
    return pingsRso ? [rsoRole.id, ...picks.filter((id) => id !== rsoRole.id)] : picks;
  }

  async function previewFor(draftId, draft, rso, value, note) {
    const [available, rsoRole] = await Promise.all([interestRoles(), rsoRoleOf(rso)]);
    const rsoPingable = Boolean(rsoRole) && roles.canBePinged(rsoRole, config.guildId);
    const warning =
      rsoRole && !rsoPingable
        ? `\n${neutralizeMentions(rsoRole.name)} members can't be notified yet. An admin needs to turn on "Allow anyone to @mention" for that role.`
        : "";
    const audience = audienceFor(draft, rsoRole);
    const prompt = available.length && !audience.length ? PICK_AUDIENCE : PREVIEW_PROMPT;
    return {
      note: `${note ?? prompt}${warning}`,
      ...preview(draftId, rso, { ...value, rsvpUrl: draft.rsvpUrl }, {
        roleIds: audience,
        picks: audienceOf(draft),
        available,
        rsoPing: rsoPingable ? { on: !draft.skipRsoPing } : null,
      }),
    };
  }

  function draftExpiry() {
    return new Date(now().getTime() + DRAFT_LIFETIME_MS);
  }

  /*
   * Load a draft for the member acting on it, re-checking that it's theirs, still current, and for an
   * RSO they still represent. Draft ids arrive in client-controlled custom_ids, so nothing else is trusted.
   * Returns { draft, rso } or { refusal } with the private reply to send instead.
   */
  async function ownDraft(member, draftId) {
    if (!member?.user) return { refusal: reply("Use /event inside the IUGA server.") };
    const draft = isRecordId(draftId) ? await drafts().findById(draftId) : null;
    if (!draft || draft.submitterDiscordId !== member.user.id || new Date(draft.expiresAt) <= now()) {
      return { refusal: reply(DRAFT_EXPIRED) };
    }
    const { rso, refusal } = await chooseRso(member, draft.rsoKey);
    if (refusal) return { refusal: reply(refusal) };
    return { draft, rso };
  }

  async function saveForm(interaction) {
    const { draftId, entries } = readEventForm(interaction);
    const { draft, rso, refusal } = await ownDraft(interaction.member, draftId);
    if (refusal) return refusal;

    const saved = clippedEntries(entries);
    await drafts().updateOne({ _id: draft._id }, { $set: { entries: saved, expiresAt: draftExpiry() } });

    const checked = validateSubmission(saved, now());
    if (!checked.ok) return reply(problemNote(checked.errors), { components: fixButton(draftId) });
    const { note, ...view } = await previewFor(draftId, draft, rso, checked.value);
    return reply(note, view);
  }

  async function chooseAudience(interaction, draftId) {
    const { draft, rso, refusal } = await ownDraft(interaction.member, draftId);
    if (refusal) return refusal;

    const checked = validateSubmission(entriesOf(draft), now());
    if (!checked.ok) return updateMessage(problemNote(checked.errors), { components: fixButton(draftId) });

    const { roleIds, refused } = allowedAudience(interaction.data?.values ?? [], await interestRoles(), {
      guildId: config.guildId,
      roles,
    });
    await drafts().updateOne({ _id: draft._id }, { $set: { interestRoleIds: roleIds, expiresAt: draftExpiry() } });

    const note = refused.length ? refusalNote(refused) : undefined;
    const { note: fullNote, ...view } = await previewFor(draftId, { ...draft, interestRoleIds: roleIds }, rso, checked.value, note);
    return updateMessage(fullNote, view);
  }

  async function toggleRsoPing(interaction, draftId) {
    const { draft, rso, refusal } = await ownDraft(interaction.member, draftId);
    if (refusal) return refusal;

    const checked = validateSubmission(entriesOf(draft), now());
    if (!checked.ok) return updateMessage(problemNote(checked.errors), { components: fixButton(draftId) });

    const skipRsoPing = !draft.skipRsoPing;
    await drafts().updateOne({ _id: draft._id }, { $set: { skipRsoPing, expiresAt: draftExpiry() } });
    const { note, ...view } = await previewFor(draftId, { ...draft, skipRsoPing }, rso, checked.value);
    return updateMessage(note, view);
  }

  async function edit(interaction, draftId) {
    const { draft, refusal } = await ownDraft(interaction.member, draftId);
    if (refusal) return refusal;
    const entries = entriesOf(draft);
    const checked = validateSubmission(entries, now());
    return eventForm(draftId, { entries, problems: checked.ok ? {} : checked.errors });
  }

  async function editLink(interaction, draftId) {
    const { draft, refusal } = await ownDraft(interaction.member, draftId);
    return refusal ?? eventLinkForm(draftId, draft.rsvpUrl);
  }

  async function saveLink(interaction, draftId) {
    const { draft, rso, refusal } = await ownDraft(interaction.member, draftId);
    if (refusal) return refusal;
    const checked = validateSubmission(entriesOf(draft), now());
    if (!checked.ok) return updateMessage(problemNote(checked.errors), { components: fixButton(draftId) });

    const rsvpUrl = String(interaction.data?.components?.[0]?.component?.value ?? "").trim();
    if (rsvpUrl && (rsvpUrl.length > 300 || !/^https:\/\//i.test(rsvpUrl) || !URL.canParse(rsvpUrl))) {
      return reply("Enter a full HTTPS link, or leave it blank to remove the link.");
    }
    await drafts().updateOne({ _id: draft._id }, { $set: { rsvpUrl, expiresAt: draftExpiry() } });
    const { note, ...view } = await previewFor(draftId, { ...draft, rsvpUrl }, rso, checked.value);
    return updateMessage(note, view);
  }

  async function send(interaction, draftId) {
    const member = interaction.member;
    const { draft, rso, refusal } = await ownDraft(member, draftId);
    if (refusal) return refusal;

    const checked = validateSubmission(entriesOf(draft), now());
    if (!checked.ok) return updateMessage(problemNote(checked.errors), { components: fixButton(draftId) });

    const [available, rsoRole] = await Promise.all([interestRoles(), rsoRoleOf(rso)]);
    const { roleIds } = allowedAudience(audienceOf(draft), available, { guildId: config.guildId, roles });
    const audience = audienceFor(available.length ? { ...draft, interestRoleIds: roleIds } : draft, rsoRole);
    if (available.length && !audience.length) return reply(PICK_AUDIENCE);

    // Claim the draft before submitting, so a double-click can't send it twice.
    const claimed = await drafts().findOneAndDelete({ _id: draft._id });
    if (!claimed) return reply(DRAFT_EXPIRED);

    const submission = await submissions().create({
      submitterDiscordId: member.user.id,
      rsoKey: rso.rsoKey,
      rsoName: rso.rsoName,
      ...checked.value,
      rsvpUrl: claimed.rsvpUrl || undefined,
      interestRoleIds: audience,
      status: "pending",
    });
    const id = String(submission._id);
    const card = statusCard(submission, {
      color: COLOR_PENDING,
      statusText: `Submitted by ${displayName(member)}. Waiting for approval.`,
    });

    let message;
    try {
      message = await client.postMessage(config.approvalChannelId, {
        allowed_mentions: NO_MENTIONS,
        embeds: [card],
        components: approvalCardButtons(id),
      });
    } catch (error) {
      console.error(`Approval card post failed: ${error.message}`);
      await submissions().deleteOne({ _id: submission._id });
      await drafts().create(restorableDraft(claimed));
      return reply("The approval post failed, so your event wasn't sent. Click Send for review again in a few minutes.");
    }

    await submissions().updateOne({ _id: submission._id }, { $set: { discordMessageId: message.id } });
    return updateMessage(`Sent **${submission.eName}** for review. A reviewer will approve or deny it.`, { embeds: [card] });
  }

  return { start, suggestRsos, saveForm, chooseAudience, toggleRsoPing, edit, editLink, saveLink, send };
}

function clippedEntries(entries) {
  const text = (key) => String(entries[key] ?? "").slice(0, ENTRY_LIMITS[key]);
  const categories = (entries.categories ?? []).map(String).slice(0, CATEGORY_PICK_LIMIT);
  return { name: text("name"), when: text("when"), location: text("location"), categories, description: text("description") };
}

function entriesOf(draft) {
  const entries = draft.entries ?? {};
  return clippedEntries({ ...entries, categories: [...(entries.categories ?? [])] });
}

function restorableDraft(draft) {
  const { _id, submitterDiscordId, rsoKey, rsoName, expiresAt } = draft;
  return {
    _id,
    submitterDiscordId,
    rsoKey,
    rsoName,
    entries: entriesOf(draft),
    rsvpUrl: draft.rsvpUrl,
    interestRoleIds: audienceOf(draft),
    skipRsoPing: Boolean(draft.skipRsoPing),
    expiresAt,
  };
}

function audienceOf(draft) {
  return [...(draft.interestRoleIds ?? [])].map(String);
}

function preview(draftId, rso, value, { roleIds, picks, available, rsoPing }) {
  const card = statusCard(
    { rsoName: rso.rsoName, ...value, interestRoleIds: roleIds },
    { color: COLOR_PENDING, statusText: PREVIEW_STATUS },
  );
  const buttons = [
    { label: "Send for review", customId: `${SEND_ACTION}:${draftId}`, style: BUTTON_SUCCESS },
    { label: "Edit", customId: `${EDIT_ACTION}:${draftId}`, style: BUTTON_SECONDARY },
    { label: value.rsvpUrl ? "Edit event link" : "Add event link", customId: `${LINK_ACTION}:${draftId}`, style: BUTTON_SECONDARY },
  ];
  if (rsoPing) {
    const label = `Notify ${neutralizeMentions(rso.rsoName)} members: ${rsoPing.on ? "on" : "off"}`;
    buttons.push({ label: label.slice(0, BUTTON_LABEL_LIMIT), customId: `${RSO_PING_ACTION}:${draftId}`, style: BUTTON_SECONDARY });
  }
  return {
    embeds: [card],
    components: [...audiencePicker(draftId, available, picks, !rsoPing?.on), ...buttonRow(buttons)],
  };
}

function refusalNote(refused) {
  return refused
    .map(({ name, reason }) => {
      const label = neutralizeMentions(name);
      if (reason === "special") return `${label} is a staff, officer, or bot role, so it's never notified.`;
      if (reason === "mention-off") {
        return `${label} can't be notified yet. An admin needs to turn on "Allow anyone to @mention" for it.`;
      }
      return `${label} isn't one of the onboarding roles.`;
    })
    .join("\n");
}

function problemNote(errors) {
  const lines = ENTRY_LABELS.filter(([key]) => errors[key]).map(([key, label]) => `- ${label}: ${errors[key]}`);
  return `Almost there. Fix these, then submit again:\n${lines.join("\n")}`;
}

function fixButton(draftId) {
  return buttonRow([{ label: "Fix it", customId: `${EDIT_ACTION}:${draftId}`, style: BUTTON_PRIMARY }]);
}
