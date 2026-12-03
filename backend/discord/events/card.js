const PACIFIC = "America/Los_Angeles";

const dateFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: PACIFIC,
  dateStyle: "medium",
  timeStyle: "short",
});
const timeFormat = new Intl.DateTimeFormat("en-US", { timeZone: PACIFIC, timeStyle: "short" });

export function formatWhen(start, end) {
  const startText = `${dateFormat.format(start)} Pacific`;
  return end ? `${startText} to ${timeFormat.format(end)}` : startText;
}

// Submissions made before categories became a list store a single eLabel.
export function categoriesOf(eventDetails) {
  return eventDetails.eLabels?.length ? eventDetails.eLabels : [eventDetails.eLabel];
}

/*
 * @behavior Build the event fields every event card shows: RSO, categories, when, location, and RSVP when given.
 * @returns { title, description, fields }; callers add their own color, footer, or extra fields.
 */
export function eventCardBase(eventDetails) {
  const fields = [
    { name: "RSO", value: eventDetails.rsoName, inline: true },
    { name: "Categories", value: categoriesOf(eventDetails).join(", "), inline: true },
    { name: "When", value: formatWhen(eventDetails.eStartDate, eventDetails.eEndDate) },
    { name: "Location", value: eventDetails.eLocation },
  ];
  if (eventDetails.rsvpUrl) fields.push({ name: "Event link", value: eventDetails.rsvpUrl });
  return { title: eventDetails.eName, description: eventDetails.eDescription, fields };
}

// Role mentions inside an embed never ping, so reviewers can see the audience safely.
function audienceField(roleIds = []) {
  const value = roleIds.length ? roleIds.map((id) => `<@&${id}>`).join(" ") : "No role pings";
  return { name: "Notifies", value };
}

// Builds the Discord card shown in the officer's draft preview and during review.
export function statusCard(proposal, { color, statusText }) {
  const card = eventCardBase(proposal);
  card.fields.push(audienceField(proposal.interestRoleIds));
  if (proposal.denyReason) card.fields.push({ name: "Denial reason", value: proposal.denyReason });
  return { ...card, color, footer: { text: statusText } };
}
