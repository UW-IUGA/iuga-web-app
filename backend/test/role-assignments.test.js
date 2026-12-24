import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import rolesRouter from "../routes/api/v1/controllers/roles.js";
import { makeTestApi } from "./testApi.js";

const userId = "507f1f77bcf86cd799439011";
const roleId = "507f1f77bcf86cd799439012";
const assignmentId = "507f1f77bcf86cd799439013";

const users = Array.from({ length: 26 }, (_, i) => ({ _id: `user${i}` }));
let calls;

function makeModels({
  existingAssignment = null,
  roleActive = true,
  updatedAssignment = null,
  permissions = ["users.roles.manage"],
} = {}) {
  calls = { find: [], sort: null, select: null, findOne: [], findOneAndUpdate: [] };
  return {
    User: {
      find(filter) {
        calls.find.push(filter);
        let skip = 0;
        let limit = Infinity;
        const query = {
          select: (fields) => ((calls.select = fields), query),
          sort: (order) => ((calls.sort = order), query),
          skip: (value) => ((skip = value), query),
          limit: (value) => ((limit = value), query),
          lean: async () => users.slice(skip, skip + limit),
        };
        return query;
      },
      async countDocuments() {
        return users.length;
      },
      async findById(id) {
        return id === userId ? { _id: userId } : null;
      },
    },
    Committee: {
      async findById() {
        return null;
      },
    },
    RoleAssignment: {
      find() {
        return {
          async populate() {
            return [{ roleId: { isActive: true, permissions } }];
          },
        };
      },
      async findOne(filter) {
        calls.findOne.push(filter);
        return existingAssignment;
      },
      async create(fields) {
        return { _id: assignmentId, ...fields };
      },
      async findOneAndUpdate(filter, update) {
        calls.findOneAndUpdate.push({ filter, update });
        return updatedAssignment;
      },
    },
    Role: {
      async findById(id) {
        return id === roleId ? { _id: roleId, isActive: roleActive } : null;
      },
      async create(fields) {
        return { _id: roleId, ...fields };
      },
    },
  };
}

describe("role assignment API", () => {
  let api;

  before(async () => {
    api = await makeTestApi({
      router: rolesRouter,
      mountPath: "/api/v1/roles",
      models: makeModels(),
      session: {
        isAuthenticated: true,
        userId: "507f1f77bcf86cd799439014",
      },
    });
  });

  after(async () => {
    await api.close();
  });
  it("denies role reads and mutations to a Shop-only reviewer", async () => {
    const shopApi = await makeTestApi({
      router: rolesRouter,
      mountPath: "/api/v1/roles",
      models: makeModels({ permissions: ["shop.purchases.review"] }),
      session: { isAuthenticated: true, userId },
    });
    try {
      const path = `/api/v1/roles/users/${userId}/assignments`;
      assert.equal((await shopApi.request("GET", "/api/v1/roles/users?search=demo")).status, 403);
      assert.equal((await shopApi.request("GET", path)).status, 403);
      assert.equal((await shopApi.request("POST", path, { roleId })).status, 403);
      assert.equal((await shopApi.request("DELETE", `${path}/${assignmentId}`)).status, 403);
    } finally {
      await shopApi.close();
    }
  });

  it("lists everyone A to Z, 25 to a page, when there is no search", async () => {
    const first = await api.request("GET", "/api/v1/roles/users");
    assert.equal(first.status, 200);
    assert.equal(first.body.users.length, 25);
    assert.deepEqual(
      { page: first.body.page, pageSize: first.body.pageSize, total: first.body.total },
      { page: 1, pageSize: 25, total: 26 },
    );
    assert.deepEqual(calls.find.at(-1), {});
    assert.deepEqual(calls.sort, { "name.display": 1, email: 1, _id: 1 });

    const second = await api.request("GET", "/api/v1/roles/users?page=2");
    assert.deepEqual(second.body.users, [{ _id: "user25" }]);
    assert.equal(second.body.page, 2);
  });

  it("reads each person's name and email, not their account type", async () => {
    await api.request("GET", "/api/v1/roles/users");
    assert.deepEqual(calls.select.split(" ").sort(), [
      "_id",
      "email",
      "name",
    ]);
  });

  it("matches a search against names and email, and treats a bad page as the first", async () => {
    const response = await api.request("GET", "/api/v1/roles/users?search=a.b&page=nope");
    assert.equal(response.status, 200);
    assert.equal(response.body.page, 1);
    const fields = calls.find.at(-1).$or.map((clause) => Object.keys(clause)[0]);
    assert.deepEqual(fields, ["name.display", "name.first", "name.last", "email"]);
    assert.equal(calls.find.at(-1).$or[0]["name.display"].source, "a\\.b");
  });

  it("rejects a search longer than 120 characters", async () => {
    const response = await api.request("GET", `/api/v1/roles/users?search=${"x".repeat(121)}`);
    assert.equal(response.status, 400);
  });

  it("accepts a role that grants shop purchase review", async () => {
    const result = await api.request("POST", "/api/v1/roles", {
      name: "Merch lead",
      permissions: ["shop.purchases.review"],
    });

    assert.equal(result.status, 201);
    assert.deepEqual(result.body.role.permissions, ["shop.purchases.review"]);
  });

  it("accepts the permissions that replaced the Admin account type", async () => {
    const permissions = ["users.roles.manage", "shop.purchases.review"];
    const result = await api.request("POST", "/api/v1/roles", {
      name: "Officer",
      permissions,
    });

    assert.equal(result.status, 201);
    assert.deepEqual(result.body.role.permissions, permissions);
  });

  for (const retired of ["events.participants.manage", "feedback.manage"]) {
    it(`refuses a role granting ${retired}, which belonged to a removed feature`, async () => {
      const result = await api.request("POST", "/api/v1/roles", {
        name: "Officer",
        permissions: [retired],
      });

      assert.equal(result.status, 400);
      assert.equal(result.body.message, "permissions contains an unknown permission");
    });
  }

  it("creates an assignment for an existing user and active role", async () => {
    const result = await api.request(
      "POST",
      `/api/v1/roles/users/${userId}/assignments`,
      { roleId },
    );

    assert.equal(result.status, 201);
    assert.equal(result.body.status, "success");
    assert.equal(result.body.assignment.userId, userId);
    assert.equal(result.body.assignment.roleId, roleId);
    assert.equal(result.body.assignment.assignedBy, "507f1f77bcf86cd799439014");
    assert.equal(result.body.assignment.deactivated ?? null, null);
    assert.equal(result.body.assignment.assignedAt, undefined);
  });

  it("rejects a malformed target user ID", async () => {
    const result = await api.request(
      "POST",
      "/api/v1/roles/users/not-an-object-id/assignments",
      { roleId },
    );

    assert.equal(result.status, 400);
    assert.equal(result.body.message, "Invalid user ID");
  });

  it("rejects an assignment without a role ID", async () => {
    const result = await api.request(
      "POST",
      `/api/v1/roles/users/${userId}/assignments`,
      {},
    );

    assert.equal(result.status, 400);
    assert.equal(result.body.message, "Invalid role ID");
  });

  it("rejects a duplicate active role assignment", async () => {
    const result = await api.request(
      "POST",
      `/api/v1/roles/users/${userId}/assignments`,
      { roleId },
      { models: makeModels({ existingAssignment: { _id: assignmentId } }) },
    );

    assert.equal(result.status, 409);
    assert.equal(result.body.message, "Role already assigned");
    assert.deepEqual(calls.findOne.at(-1), { userId, roleId, deactivated: null });
  });

  it("rejects an inactive role", async () => {
    const result = await api.request(
      "POST",
      `/api/v1/roles/users/${userId}/assignments`,
      { roleId },
      { models: makeModels({ roleActive: false }) },
    );

    assert.equal(result.status, 409);
    assert.equal(result.body.message, "Role is inactive");
  });

  it("deactivates an assignment and records the revoking actor", async () => {
    const revokedAt = "2026-08-12T00:00:00.000Z";
    const result = await api.request(
      "DELETE",
      `/api/v1/roles/users/${userId}/assignments/${assignmentId}`,
      undefined,
      { models: makeModels({
        updatedAssignment: {
          _id: assignmentId,
          userId,
          deactivated: { by: "507f1f77bcf86cd799439014", at: revokedAt },
        },
      }) },
    );

    assert.equal(result.status, 200);
    assert.equal(result.body.status, "success");
    assert.deepEqual(result.body.assignment.deactivated, { by: "507f1f77bcf86cd799439014", at: revokedAt });
    const { filter, update } = calls.findOneAndUpdate.at(-1);
    assert.deepEqual(filter, { _id: assignmentId, userId, deactivated: null });
    assert.equal(update.$set.deactivated.by, "507f1f77bcf86cd799439014");
    assert.ok(update.$set.deactivated.at instanceof Date);
  });
});

describe("role names", () => {
  const duplicate = async () => {
    throw Object.assign(new Error("E11000 duplicate key error"), { code: 11000 });
  };

  for (const [method, path] of [["POST", "/roles"], ["PATCH", `/roles/${roleId}`]]) {
    it(`answers 409 when ${method} uses a name another role has`, async () => {
      const models = makeModels();
      models.Role = { create: duplicate, findByIdAndUpdate: duplicate };
      const api = await makeTestApi({
        router: rolesRouter,
        mountPath: "/roles",
        models,
        session: { isAuthenticated: true, userId },
      });
      try {
        const response = await api.request(method, path, { name: "Lead", permissions: [] });
        assert.equal(response.status, 409);
        assert.equal(response.body.message, "A role with that name already exists");
      } finally {
        await api.close();
      }
    });
  }
});
