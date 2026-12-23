import assert from "node:assert/strict";
import { describe, it } from "node:test";
import mongoose from "mongoose";
import * as schemas from "../schemas/index.js";

const RoleAssignment = mongoose.model("RoleAssignmentSchemaCheck", schemas.RoleAssignment);

describe("role documents", () => {
  it("keep role names unique, ignoring case", () => {
    const nameIndex = schemas.Role.indexes().find(([fields]) => Object.keys(fields).join() === "name");
    assert.ok(nameIndex, "name is indexed");
    assert.equal(nameIndex[1].unique, true);
    assert.deepEqual(nameIndex[1].collation, { locale: "en", strength: 2 });
  });

  it("no longer carry a roleKey", () => {
    assert.equal(schemas.Role.path("roleKey"), undefined);
  });
});

describe("role assignment documents", () => {
  it("start active, with no deactivation", () => {
    const assignment = new RoleAssignment({ userId: new mongoose.Types.ObjectId(), roleId: new mongoose.Types.ObjectId() });
    assert.equal(assignment.deactivated, null);
    assert.equal(assignment.validateSync(), undefined);
  });

  it("require a time on a deactivation", () => {
    const assignment = new RoleAssignment({
      userId: new mongoose.Types.ObjectId(), roleId: new mongoose.Types.ObjectId(), deactivated: { by: null },
    });
    assert.ok(assignment.validateSync()?.errors["deactivated.at"]);
  });
});
