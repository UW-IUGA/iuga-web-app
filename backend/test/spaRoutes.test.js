import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, describe, it } from "node:test";
import express from "express";
import { createSpaRouter } from "../http/spaRoutes.js";

const HOLD_ID = "64b000000000000000000001";

describe("createSpaRouter", () => {
  let dir;
  let server;
  let baseUrl;

  before(async () => {
    dir = mkdtempSync(join(tmpdir(), "spa-routes-"));
    const indexPath = join(dir, "index.html");
    writeFileSync(indexPath, "<html>app shell</html>");

    const app = express();
    app.use(createSpaRouter({ indexPath }));
    server = app.listen(0, "127.0.0.1");
    await once(server, "listening");
    baseUrl = `http://127.0.0.1:${server.address().port}`;
  });

  after(() => {
    server.close();
    rmSync(dir, { recursive: true, force: true });
  });

  it("serves the app shell when a checkout page is loaded directly by its hold id", async () => {
    const response = await fetch(`${baseUrl}/shop/checkout/${HOLD_ID}`);

    assert.equal(response.status, 200);
    assert.match(await response.text(), /app shell/);
  });

  it("serves the app shell when the list of previous events is loaded directly", async () => {
    const response = await fetch(`${baseUrl}/events/past`);

    assert.equal(response.status, 200);
    assert.match(await response.text(), /app shell/);
  });

  it("serves the app shell when a past event is loaded directly, by recap name or record id", async () => {
    for (const id of ["portfolio-clinic", HOLD_ID]) {
      const response = await fetch(`${baseUrl}/events/past/${id}`);

      assert.equal(response.status, 200);
      assert.match(await response.text(), /app shell/);
    }
  });

  it("serves the app shell when the admin home is loaded directly", async () => {
    const response = await fetch(`${baseUrl}/admin`);

    assert.equal(response.status, 200);
    assert.match(await response.text(), /app shell/);
  });

  it("serves the app shell when the admin orders page is loaded directly", async () => {
    const response = await fetch(`${baseUrl}/admin/shop/orders`);

    assert.equal(response.status, 200);
    assert.match(await response.text(), /app shell/);
  });

  it("serves the app shell when the admin pickup page is loaded directly", async () => {
    const response = await fetch(`${baseUrl}/admin/shop/pickup`);

    assert.equal(response.status, 200);
    assert.match(await response.text(), /app shell/);
  });

  it("serves the app shell when Roles is loaded directly", async () => {
    const response = await fetch(`${baseUrl}/admin/members/roles`);

    assert.equal(response.status, 200);
    assert.match(await response.text(), /app shell/);
  });

  it("no longer serves the app shell at the old officer paths under /shop", async () => {
    const orders = await fetch(`${baseUrl}/shop/orders`);
    const pickup = await fetch(`${baseUrl}/shop/pickup`);

    assert.equal(orders.status, 404);
    assert.equal(pickup.status, 404);
  });

  it("does not serve the app shell for a checkout path that is not a hold id", async () => {
    const response = await fetch(`${baseUrl}/shop/checkout/abc`);

    assert.equal(response.status, 404);
  });
});
