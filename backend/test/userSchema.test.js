import assert from "node:assert/strict";
import { describe, it } from "node:test";
import * as schemas from "../schemas/index.js";

describe("user documents", () => {
  it("keep one user per email, the key sign-in looks users up by", () => {
    const emailIndex = schemas.User.indexes().find(([fields]) => Object.keys(fields).join() === "email");
    assert.ok(emailIndex, "email is indexed");
    assert.equal(emailIndex[1].unique, true);
  });

  it("no longer index a NetID, which sign-in never sets", () => {
    assert.equal(schemas.User.path("uNetId"), undefined);
    assert.ok(!schemas.User.indexes().some(([fields]) => "uNetId" in fields));
  });

  it("leave Venmo and phone out of queries unless they are selected", () => {
    assert.equal(schemas.User.path("contact.venmo").options.select, false);
    assert.equal(schemas.User.path("contact.phone").options.select, false);
  });
});
