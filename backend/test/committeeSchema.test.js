import assert from "node:assert/strict";
import { describe, it } from "node:test";
import mongoose from "mongoose";
import * as schemas from "../schemas/index.js";

const Committee = mongoose.model("CommitteeSchemaCheck", schemas.Committee);

describe("committee documents", () => {
  it("keep one committee per name, the key recruitment looks them up by", () => {
    const nameIndex = schemas.Committee.indexes().find(([fields]) => Object.keys(fields).join() === "name");
    assert.equal(nameIndex?.[1].unique, true);
  });

  it("start active with no recruitment campaign", () => {
    const committee = new Committee({ name: "Creative" });
    assert.equal(committee.isActive, true);
    assert.equal(committee.recruitment, null);
    assert.equal(committee.validateSync(), undefined);
  });

  it("require a form and a deadline on a campaign", () => {
    const committee = new Committee({ name: "Creative", recruitment: { formUrl: "https://example.com/form" } });
    assert.ok(committee.validateSync()?.errors["recruitment.closesAt"]);
  });
});
