import { RESPONSE_MESSAGE, RESPONSE_UPDATE_MESSAGE } from "./interactions.js";

const DISCORD_API = "https://discord.com/api/v10";
const MAX_NON_JSON_EXCERPT_LENGTH = 200;

// Discord's numeric error codes the bot reacts to. Failed calls carry the code as error.discordCode.
export const DISCORD_ERROR = Object.freeze({
  UNKNOWN_CHANNEL: 10003,
  UNKNOWN_MEMBER: 10007,
  UNKNOWN_MESSAGE: 10008,
  UNKNOWN_ROLE: 10011,
  UNKNOWN_SCHEDULED_EVENT: 10070,
  MISSING_ACCESS: 50001,
  CANNOT_MESSAGE_USER: 50007,
  MISSING_PERMISSIONS: 50013,
});

const LIKELY_CAUSE_BY_DISCORD_CODE = {
  [DISCORD_ERROR.UNKNOWN_CHANNEL]: "the channel ID is wrong or the channel was deleted",
  [DISCORD_ERROR.MISSING_ACCESS]: "the bot is not in the server or cannot view this channel",
  [DISCORD_ERROR.CANNOT_MESSAGE_USER]: "the user does not accept direct messages from the bot",
  [DISCORD_ERROR.MISSING_PERMISSIONS]: "the bot is missing a permission in this channel, such as Send Messages or Embed Links",
};
const LIKELY_CAUSE_UNAUTHORIZED = "the bot token is invalid";

/*
 * @behavior Turn Discord's validation tree into "path CODE" entries, e.g. "embeds.0.title BASE_TYPE_MAX_LENGTH".
 *   Keeps only paths and error codes, so submitted values never reach the logs.
 */
function invalidFieldEntries(errors, path = []) {
  if (!errors || typeof errors !== "object") return [];
  return Object.entries(errors).flatMap(([key, value]) => {
    if (key !== "_errors") return invalidFieldEntries(value, [...path, key]);
    const codes = Array.isArray(value) ? value.map((error) => error?.code).filter(Boolean) : [];
    return codes.length ? [`${path.join(".")} ${codes.join(",")}`] : [];
  });
}

function nonJsonExcerpt(text) {
  const singleLine = text.replace(/\s+/g, " ").trim();
  return singleLine.length > MAX_NON_JSON_EXCERPT_LENGTH
    ? `${singleLine.slice(0, MAX_NON_JSON_EXCERPT_LENGTH)}…`
    : singleLine;
}

/*
 * @behavior Describe a failed Discord call for operators: route, status, Discord's code and message,
 *   a likely cause when the code is well known, and any invalid fields. Never includes the token.
 * @returns { message, discordCode, likelyCause }; discordCode and likelyCause are undefined when unknown
 */
async function describeFailure(method, path, response) {
  const summary = `Discord ${method} ${path} failed with status ${response.status}`;
  const text = await response.text().catch(() => "");

  let body;
  try {
    body = JSON.parse(text);
  } catch {
    const excerpt = nonJsonExcerpt(text);
    return { message: excerpt ? `${summary}: ${excerpt}` : summary, discordCode: undefined };
  }

  const hasDiscordCode = typeof body?.code === "number";
  const discordReason = hasDiscordCode ? `, code ${body.code} ${JSON.stringify(String(body.message ?? ""))}` : "";
  const sentences = [`${summary}${discordReason}`];
  const likelyCause =
    response.status === 401 ? LIKELY_CAUSE_UNAUTHORIZED : LIKELY_CAUSE_BY_DISCORD_CODE[body?.code];
  if (likelyCause) sentences.push(`Likely cause: ${likelyCause}`);
  const invalidFields = invalidFieldEntries(body?.errors);
  if (invalidFields.length) sentences.push(`Invalid fields: ${invalidFields.join("; ")}`);
  return { message: sentences.join(". "), discordCode: hasDiscordCode ? body.code : undefined, likelyCause };
}

/*
 * @behavior Call the Discord REST API as the bot. Errors name the route, status, and Discord's reason, never the token,
 *   and carry Discord's numeric code as error.discordCode when Discord sent one.
 * @param botToken — the bot token from the environment
 * @param fetchImpl — fetch to use; injected so tests never reach Discord
 */
export function createDiscordClient({ botToken, fetchImpl = fetch }) {
  async function call(method, path, body, { signal } = {}) {
    const response = await fetchImpl(`${DISCORD_API}${path}`, {
      method,
      ...(signal && { signal }),
      headers: { Authorization: `Bot ${botToken}`, "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (!response.ok) {
      const { message, discordCode, likelyCause } = await describeFailure(method, path, response);
      throw Object.assign(new Error(message), { discordCode, likelyCause });
    }
    return response.status === 204 ? null : response.json();
  }

  return {
    async completeDeferredInteraction(interaction, result) {
      const updateCard = result.type === RESPONSE_UPDATE_MESSAGE;
      if (!updateCard && result.type !== RESPONSE_MESSAGE) throw new Error("Unsupported deferred interaction result");
      const webhook = `/webhooks/${encodeURIComponent(interaction.application_id)}/${encodeURIComponent(interaction.token)}`;
      const path = updateCard ? `${webhook}/messages/@original` : webhook;
      let response;
      try {
        response = await fetchImpl(`${DISCORD_API}${path}`, {
          method: updateCard ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(result.data),
        });
      } catch {
        // The webhook URL is a credential; do not expose transport errors that could include it.
        throw new Error("Discord deferred interaction request failed");
      }
      if (!response.ok) throw new Error(`Discord deferred interaction failed with status ${response.status}`);
    },
    postMessage(channelId, body, options) {
      return call("POST", `/channels/${channelId}/messages`, body, options);
    },
    editMessage(channelId, messageId, body) {
      return call("PATCH", `/channels/${channelId}/messages/${messageId}`, body);
    },
    deleteMessage(channelId, messageId) {
      return call("DELETE", `/channels/${channelId}/messages/${messageId}`);
    },
    createScheduledEvent(guildId, body) {
      return call("POST", `/guilds/${guildId}/scheduled-events`, body);
    },
    deleteScheduledEvent(guildId, eventId) {
      return call("DELETE", `/guilds/${guildId}/scheduled-events/${eventId}`);
    },
    registerGuildCommands(applicationId, guildId, commands) {
      return call("PUT", `/applications/${applicationId}/guilds/${guildId}/commands`, commands);
    },
    listRoles(guildId) {
      return call("GET", `/guilds/${guildId}/roles`);
    },
    getGuildOnboarding(guildId) {
      return call("GET", `/guilds/${guildId}/onboarding`);
    },
    createRole(guildId, role) {
      return call("POST", `/guilds/${guildId}/roles`, role);
    },
    addMemberRole(guildId, userId, roleId) {
      return call("PUT", `/guilds/${guildId}/members/${userId}/roles/${roleId}`);
    },
    deleteRole(guildId, roleId) {
      return call("DELETE", `/guilds/${guildId}/roles/${roleId}`);
    },
    async sendDirectMessage(userId, body) {
      const channel = await call("POST", "/users/@me/channels", { recipient_id: userId });
      return call("POST", `/channels/${channel.id}/messages`, body);
    },
  };
}
