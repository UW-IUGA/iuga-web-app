import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createShopRouter } from "../routes/api/v1/controllers/shop.js";
import { shopCatalog } from "./shopCatalogFixture.js";
import { makeTestApi, roleAssignmentsGranting } from "./testApi.js";

const ID = "507f1f77bcf86cd799439011";
const STUDENT_EMAIL = "example-student@uw.edu";
const NOW_MS = Date.parse("2030-03-10T19:00:00Z");

const failure = () => new Error(`lookup failed for ${STUDENT_EMAIL}`);
const failingStore = (...names) =>
  Object.fromEntries(names.map((name) => [name, async () => { throw failure(); }]));

// Every model fails on use, except the permission lookup when `permissions` are given.
function failingModels(permissions) {
  const known = permissions ? { RoleAssignment: roleAssignmentsGranting(permissions) } : {};
  return new Proxy(known, {
    get(target, name) {
      if (name in target) return target[name];
      throw failure();
    },
  });
}

async function requestFailing(t, { router, method, path, body, permissions, session = {} }) {
  const logged = ["error", "log"].map((name) => t.mock.method(console, name, () => {}));
  const api = await makeTestApi({
    router,
    mountPath: "/api",
    models: failingModels(permissions),
    session: { isAuthenticated: true, userId: ID, ...session },
  });
  try {
    const response = await api.request(method, `/api${path}`, body, { headers: { authorization: "Bearer test-token" } });
    const output = logged.flatMap(({ mock }) => mock.calls.map((call) => call.arguments.map((part) => part?.stack ?? String(part)).join(" ")));
    return { response, output };
  } finally {
    await api.close();
  }
}

describe("shop failures with their own message", () => {
  const checkoutStore = failingStore("findLimits", "findCheckoutSettings", "getHold");
  const router = createShopRouter({ catalog: shopCatalog, now: () => NOW_MS, manualCheckoutExposed: true, checkoutStore });
  for (const [path, message] of [
    ["/catalog", "Unable to load the shop catalog right now. Please try again."],
    ["/status", "Unable to load the shop status right now."],
    [`/holds/${ID}`, "Unable to update your hold right now. Please try again."],
  ]) {
    it(`keeps the message for GET ${path} and logs no personal details`, async (t) => {
      const { response, output } = await requestFailing(t, { router, method: "GET", path });
      assert.equal(response.status, 500);
      assert.equal(response.body.message, message);
      assert.equal(output.length, 1);
      assert.ok(!output[0].includes(STUDENT_EMAIL), output[0]);
    });
  }
});
