import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import feedbackRouter from "../routes/api/v1/controllers/feedback.js";
import { makeTestApi, roleAssignmentsGranting } from "./testApi.js";
const validId = "507f1f77bcf86cd799439011";

function unusedModel() {
  return new Proxy(
    {},
    {
      get() {
        throw new Error("database should not be reached for invalid input");
      },
    },
  );
}

describe("request validation", () => {
  let feedbackApi;
  before(async () => {
    feedbackApi = await makeTestApi({
      router: feedbackRouter,
      mountPath: "/api/v1/feedback",
      models: {
        Feedback: unusedModel(),
        RoleAssignment: roleAssignmentsGranting(["feedback.manage"]),
      },
      session: { isAuthenticated: true, userId: validId },
    });
  });

  after(async () => {
    await feedbackApi.close();
  });
  it("refuses feedback deletion without the feedback permission, even for an Admin account", async () => {
    const response = await feedbackApi.request("DELETE", `/api/v1/feedback/?fID=${validId}`, undefined, {
      models: { Feedback: unusedModel(), RoleAssignment: roleAssignmentsGranting([]) },
      session: { isAdmin: true, memberType: "Admin" },
    });

    assert.equal(response.status, 403);
  });

  it("rejects malformed feedback identifiers before deletion", async () => {
    const response = await feedbackApi.request("DELETE", "/api/v1/feedback/?fID=not-an-object-id");

    assert.equal(response.status, 400);
    assert.deepEqual(response.body, {
      status: "error",
      message: "Invalid feedback ID",
    });
  });
});
