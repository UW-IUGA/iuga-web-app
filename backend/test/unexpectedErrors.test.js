import assert from "node:assert/strict";
import { describe, it } from "node:test";
import eventsRouter from "../routes/api/v1/controllers/events.js";
import recruitmentRouter from "../routes/api/v1/controllers/recruitment.js";
import rolesRouter from "../routes/api/v1/controllers/roles.js";
import usersRouter from "../routes/api/v1/controllers/user.js";
import { createShopRouter } from "../routes/api/v1/controllers/shop.js";
import { shopCatalog } from "./shopCatalogFixture.js";
import { makeTestApi, roleAssignmentsGranting } from "./testApi.js";

const ID = "507f1f77bcf86cd799439011";
const STUDENT_EMAIL = "example-student@uw.edu";
const NOW_MS = Date.parse("2030-03-10T19:00:00Z");
const REAL_FETCH = globalThis.fetch;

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

const shopRouter = createShopRouter({
  catalog: shopCatalog,
  now: () => NOW_MS,
  pickupStore: failingStore("findPickupSchedule", "savePickupSchedule"),
  insightsStore: failingStore("getInsights", "createPost", "deletePost"),
});

const manageRoles = ["users.roles.manage"];
const reviewOrders = ["shop.purchases.review"];
const routes = [
  { router: eventsRouter, method: "GET", path: "/" },
  { router: eventsRouter, method: "GET", path: `/id/${ID}` },
  { router: eventsRouter, method: "GET", path: "/upcoming" },
  { router: recruitmentRouter, method: "GET", path: "/creative" },
  { router: rolesRouter, method: "GET", path: "/", permissions: manageRoles },
  { router: rolesRouter, method: "POST", path: "/", permissions: manageRoles, body: { name: "Lead", permissions: [] } },
  { router: rolesRouter, method: "PATCH", path: `/${ID}`, permissions: manageRoles, body: { name: "Lead" } },
  { router: rolesRouter, method: "GET", path: `/users?search=${STUDENT_EMAIL}`, permissions: manageRoles },
  { router: rolesRouter, method: "GET", path: `/users/${ID}/assignments`, permissions: manageRoles },
  { router: rolesRouter, method: "POST", path: `/users/${ID}/assignments`, permissions: manageRoles, body: { roleId: ID } },
  { router: rolesRouter, method: "DELETE", path: `/users/${ID}/assignments/${ID}`, permissions: manageRoles },
  { router: rolesRouter, method: "GET", path: "/", name: "a permission check" },
  { router: usersRouter, method: "GET", path: "/permissions" },
  { router: shopRouter, method: "GET", path: "/pickup" },
  { router: shopRouter, method: "PUT", path: "/pickup", permissions: reviewOrders, body: { location: "", slots: [] } },
  { router: shopRouter, method: "GET", path: "/insights", permissions: reviewOrders },
  {
    router: shopRouter,
    method: "POST",
    path: "/insights/posts",
    permissions: reviewOrders,
    body: { publishedAt: "2030-03-08T19:00:00.000Z", format: "reel", title: "Drop" },
  },
  { router: shopRouter, method: "DELETE", path: `/insights/posts/${ID}`, permissions: reviewOrders },
];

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

function assertGenericFailure(response) {
  assert.equal(response.status, 500);
  assert.deepEqual(response.body, { status: "error", message: "There was an error on our side :(" });
}

describe("unexpected route failures", () => {
  for (const route of routes) {
    const label = `${route.method} ${route.path}`;
    it(`answers ${route.name ?? label} with the generic 500`, async (t) => {
      const { response } = await requestFailing(t, route);
      assertGenericFailure(response);
    });

    it(`logs ${route.name ?? label} once without personal details`, async (t) => {
      const { output } = await requestFailing(t, route);
      assert.equal(output.length, 1);
      assert.ok(!output[0].includes(STUDENT_EMAIL), output[0]);
    });
  }

  for (const [name, session] of [
    ["the session cannot be rotated", { regenerate: (done) => done(failure()) }],
    ["the account cannot be saved", {}],
  ]) {
    it(`answers sign-in with the generic 500 when ${name}, and logs no personal details`, async (t) => {
      t.mock.method(globalThis, "fetch", async (url, init) =>
        String(url).startsWith("http://127.0.0.1")
          ? REAL_FETCH(url, init)
          : { ok: true, status: 200, json: async () => ({ displayName: "Example Student", givenName: "Example", surname: "Student", mail: STUDENT_EMAIL }) },
      );
      const { response, output } = await requestFailing(t, { router: usersRouter, method: "POST", path: "/login", session });
      assertGenericFailure(response);
      assert.equal(output.length, 1);
      assert.ok(!output[0].includes(STUDENT_EMAIL), output[0]);
    });
  }
});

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
