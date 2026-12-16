import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import apiv1Router from "../routes/api/v1/apiv1.js";
import { makeTestApi, roleAssignmentsGranting } from "./testApi.js";

const requestId = "507f1f77bcf86cd799439013";

// Event approval moved to Discord, so the website API no longer creates or approves
// event requests, even for an officer who still holds every events permission.
describe("retired website event requests", () => {
  const touchedModels = [];
  let api;

  before(async () => {
    const roleAssignments = roleAssignmentsGranting([
      "events.requests.manage",
      "events.leadership.approve",
      "events.finance.manage",
      "events.purchases.complete",
    ]);
    // Records every model a request reads, so the test can show nothing reached the database.
    const models = new Proxy(
      {},
      {
        get(_target, name) {
          if (name === "RoleAssignments") return roleAssignments;
          touchedModels.push(name);
          return undefined;
        },
      },
    );

    api = await makeTestApi({
      router: apiv1Router,
      mountPath: "/api/v1",
      models,
      session: { isAuthenticated: true, userId: "507f1f77bcf86cd799439011" },
    });
  });

  after(async () => {
    await api.close();
  });

  for (const [method, path, body] of [
    ["POST", "/api/v1/event-requests", { eventName: "Officer workshop" }],
    ["GET", "/api/v1/event-requests"],
    ["POST", `/api/v1/event-requests/${requestId}/approve`, {}],
  ]) {
    it(`answers ${method} ${path} with 404 without reading a model`, async () => {
      touchedModels.length = 0;
      const res = await api.request(method, path, body);

      assert.equal(res.status, 404);
      assert.deepEqual(touchedModels, []);
    });
  }
});
