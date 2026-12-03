const CACHE_MS = 5 * 60_000;

/*
 * @behavior Know which server roles members can give themselves in Discord's onboarding questions, so
 *           officers can notify the people who chose an interest. Read from Discord, so a board that
 *           edits onboarding changes the list with no code or config. Empty roles are included.
 * @param client — Discord REST client with getGuildOnboarding and listRoles
 * @param now — returns the current time in milliseconds
 */
export function createOnboardingRoles({ client, now = () => Date.now() }) {
  const cache = new Map();

  /*
   * @returns the server's role objects in onboarding order, each with the title of the question it
   *          answers as group
   */
  async function list(guildId) {
    const cached = cache.get(guildId);
    if (cached && now() - cached.at < CACHE_MS) return cached.roles;
    const [onboarding, serverRoles] = await Promise.all([client.getGuildOnboarding(guildId), client.listRoles(guildId)]);
    const byId = new Map(serverRoles.map((role) => [role.id, role]));
    const found = new Map();
    for (const prompt of onboarding?.prompts ?? []) {
      for (const option of prompt.options ?? []) {
        for (const id of option.role_ids ?? []) {
          const role = byId.get(id);
          if (role && !found.has(id)) found.set(id, { ...role, group: prompt.title });
        }
      }
    }
    const roles = [...found.values()];
    cache.set(guildId, { at: now(), roles });
    return roles;
  }

  return { list };
}
