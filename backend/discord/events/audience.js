import { COMPONENT_ACTION_ROW, COMPONENT_STRING_SELECT } from "../platform/interactions.js";

export const AUDIENCE_ACTION = "event-audience";
export const AUDIENCE_PICK_LIMIT = 3;
const OPTION_LIMIT = 25;
const TEXT_LIMIT = 100;

/*
 * @behavior Keep only the roles an officer may ping with an event: roles members get from onboarding
 *           that a server admin has marked "Allow anyone to @mention", never a staff, officer, or bot role.
 * @param picked — role ids chosen in the picker; untrusted
 * @param available — the onboarding roles the picker offers
 * @param rules — { guildId, roles } where roles decides which roles can be pinged
 * @returns { roleIds, refused } where refused lists each picked role that can't be pinged as
 *          { name, reason }: "not-offered", "special" (staff, officer, or bot), or "mention-off"
 */
export function allowedAudience(picked, available, { guildId, roles }) {
  const byId = new Map(available.map((role) => [role.id, role]));
  const roleIds = [];
  const refused = [];
  for (const id of picked.map(String).slice(0, AUDIENCE_PICK_LIMIT)) {
    const role = byId.get(id);
    if (!role) refused.push({ name: "Unknown role", reason: "not-offered" });
    else if (roles.canBePinged(role, guildId)) roleIds.push(id);
    else refused.push({ name: role.name, reason: roles.isSpecialRole(role, guildId) ? "special" : "mention-off" });
  }
  return { roleIds, refused };
}

// The dropdown of onboarding roles, or nothing when onboarding offers none.
export function audiencePicker(draftId, available, roleIds) {
  const offered = available.slice(0, OPTION_LIMIT);
  if (offered.length === 0) return [];
  return [
    {
      type: COMPONENT_ACTION_ROW,
      components: [
        {
          type: COMPONENT_STRING_SELECT,
          custom_id: `${AUDIENCE_ACTION}:${draftId}`,
          placeholder: `Notify interest roles (optional, up to ${AUDIENCE_PICK_LIMIT})`,
          min_values: 0,
          max_values: Math.min(AUDIENCE_PICK_LIMIT, offered.length),
          options: offered.map((role) => ({
            label: String(role.name).slice(0, TEXT_LIMIT),
            value: role.id,
            ...(role.group && { description: String(role.group).slice(0, TEXT_LIMIT) }),
            default: roleIds.includes(role.id),
          })),
        },
      ],
    },
  ];
}
