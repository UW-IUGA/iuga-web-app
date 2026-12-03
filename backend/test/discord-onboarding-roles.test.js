import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createOnboardingRoles } from "../discord/events/onboardingRoles.js";

function createClient({ prompts, roles }) {
  const client = {
    reads: 0,
    async getGuildOnboarding() {
      client.reads += 1;
      return { prompts };
    },
    async listRoles() {
      return roles;
    },
  };
  return client;
}

const ROLES = [
  { id: "swe", name: "Software Engineering" },
  { id: "ux", name: "UX/Design Research" },
  { id: "study", name: "Study Group" },
  { id: "admin", name: "Admin" },
];

const PROMPTS = [
  { title: "Interests", options: [{ role_ids: ["swe"] }, { role_ids: ["ux", "swe"] }] },
  { title: "Looking for", options: [{ role_ids: ["study"] }, { role_ids: [] }, { role_ids: ["deleted-role"] }] },
];

describe("onboarding roles", () => {
  it("lists each onboarding role once, in question order, with its question", async () => {
    const onboarding = createOnboardingRoles({ client: createClient({ prompts: PROMPTS, roles: ROLES }) });

    const listed = await onboarding.list("g1");

    assert.deepEqual(
      listed.map((role) => [role.id, role.name, role.group]),
      [
        ["swe", "Software Engineering", "Interests"],
        ["ux", "UX/Design Research", "Interests"],
        ["study", "Study Group", "Looking for"],
      ],
    );
  });

  it("reads Discord once per five minutes, so a board's onboarding edit shows up soon after", async () => {
    let clock = 0;
    const client = createClient({ prompts: PROMPTS, roles: ROLES });
    const onboarding = createOnboardingRoles({ client, now: () => clock });

    await onboarding.list("g1");
    clock += 4 * 60_000;
    await onboarding.list("g1");
    assert.equal(client.reads, 1);

    clock += 2 * 60_000;
    await onboarding.list("g1");
    assert.equal(client.reads, 2);
  });

  it("is empty for a server without onboarding questions", async () => {
    const onboarding = createOnboardingRoles({ client: createClient({ prompts: [], roles: ROLES }) });
    assert.deepEqual(await onboarding.list("g1"), []);
  });
});
