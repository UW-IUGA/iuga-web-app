import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { it } from "node:test";

const backendDir = fileURLToPath(new URL("..", import.meta.url));
const startupScript = readFileSync(new URL("../../scripts/start-backend.sh", import.meta.url), "utf8");
const dotenvCli = path.join(backendDir, "node_modules/dotenv-cli/cli.js");
const SEEDS = ["seed-shop-orders", "seed-roles", "seed-shop-insights"];

// Runs the real startup script in a fake checkout. The database, dotenv, the server, and the seed
// scripts are stubs that print what they received, so no MongoDB or Docker is needed.
function runStartup(t, { envLines = "", failingSeed } = {}) {
  const root = mkdtempSync(path.join(tmpdir(), "local-startup-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const dir of ["scripts", "backend/bin", "backend/scripts", "bin"]) mkdirSync(path.join(root, dir), { recursive: true });
  writeFileSync(path.join(root, "scripts/start-backend.sh"), startupScript);
  writeFileSync(path.join(root, "scripts/start-replica-set-mongodb.sh"), "printf 'DB_URI=mongodb://127.0.0.1/replica-set\\n'\n");
  const envFile = path.join(root, "local.env");
  writeFileSync(envFile, `${envLines}\nDB_URI=mongodb://copied-env/shared\n`);
  writeFileSync(path.join(root, "bin/dotenv"), `#!/bin/bash\nexec '${process.execPath}' '${dotenvCli}' "$@"\n`, { mode: 0o755 });
  writeFileSync(
    path.join(root, "backend/bin/www.cjs"),
    'console.log("STARTED " + JSON.stringify({ checkout: process.env.SHOP_MANUAL_CHECKOUT_EXPOSED, uri: process.env.DB_URI }))',
  );
  for (const seed of SEEDS) {
    writeFileSync(
      path.join(root, `backend/scripts/${seed}.mjs`),
      `console.log(\`${seed} \${process.argv.slice(2).join(" ")} uri=\${process.env.DB_URI}\`);\nprocess.exit(${seed === failingSeed ? 1 : 0});\n`,
    );
  }
  return spawnSync("/bin/bash", [path.join(root, "scripts/start-backend.sh"), envFile], {
    encoding: "utf8",
    env: { PATH: `${path.join(root, "bin")}:${process.env.PATH}`, DB_URI: "mongodb://inherited/shared" },
  });
}

it("seeds every local page on the replica set before the server starts, keeping earlier edits", (t) => {
  const result = runStartup(t);
  assert.equal(result.status, 0, result.stderr);
  const lines = result.stdout.trim().split("\n");
  const started = lines.findIndex((line) => line.startsWith("STARTED"));
  for (const seed of SEEDS) {
    const index = lines.indexOf(`${seed} --if-empty uri=mongodb://127.0.0.1/replica-set`);
    assert.ok(index !== -1 && index < started, `${seed} must run before the server starts:\n${result.stdout}`);
  }
});

it("opens manual checkout on the local replica set whatever the env file says", (t) => {
  const result = runStartup(t, { envLines: "SHOP_MANUAL_CHECKOUT_EXPOSED=false" });
  assert.equal(result.status, 0, result.stderr);
  const settings = JSON.parse(result.stdout.trim().split("\n").at(-1).replace("STARTED ", ""));
  assert.deepEqual(settings, { checkout: "true", uri: "mongodb://127.0.0.1/replica-set" });
});

it("stops startup when a seed fails, so the error is not hidden", (t) => {
  for (const failingSeed of SEEDS) {
    const result = runStartup(t, { failingSeed });
    assert.notEqual(result.status, 0);
    assert.ok(!result.stdout.includes("STARTED"), `server must not start after ${failingSeed} fails`);
  }
});
