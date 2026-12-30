import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, existsSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { DatabaseSync } from "node:sqlite";

const directory = mkdtempSync(resolve(tmpdir(), "bookeasy-restore-check-"));
const aId = randomBytes(16).toString("hex");
const bId = randomBytes(16).toString("hex");
const a = resolve(directory, "a.sqlite");
const b = resolve(directory, "b.sqlite");
const legacy = resolve(directory, "legacy.sqlite");
const empty = resolve(directory, "empty.sqlite");
const missingIdDestination = resolve(directory, "unconfigured.sqlite");

function make(file, deploymentId, label) {
  const db = new DatabaseSync(file);
  try {
    db.exec("CREATE TABLE business (id INTEGER PRIMARY KEY CHECK(id=1), data TEXT NOT NULL)");
    const store = { deploymentId, businesses: [{ id: "client", name: label }], bookings: [{ id: label }] };
    db.prepare("INSERT INTO business VALUES (1,?)").run(JSON.stringify(store));
  } finally {
    db.close();
  }
}

function run(script, target, id, input) {
  const env = { ...process.env, CLIENT_DB: target, TMPDIR: directory };
  delete env.CLIENT_DEPLOYMENT_ID;
  if (id !== undefined) env.CLIENT_DEPLOYMENT_ID = id;
  return spawnSync(process.execPath, [resolve("deploy", script)], { env, input });
}

function rejectedWithoutChange(target, id, input) {
  const before = existsSync(target) ? readFileSync(target) : undefined;
  const result = run("restore.mjs", target, id, input);
  assert.notEqual(result.status, 0, "invalid restore must fail");
  if (before) assert.deepEqual(readFileSync(target), before, "destination must remain byte-identical");
  else assert.equal(existsSync(target), false, "invalid restore must not create destination");
  assert.ok(!readdirSync(directory).some(name => name.startsWith(".bookeasy-restore-")), "temporary restore must be removed");
}

try {
  make(a, aId, "Synthetic A");
  make(b, bId, "Synthetic B");
  make(legacy, undefined, "Legacy synthetic");
  const aBackup = run("backup.mjs", a, aId);
  const bBackup = run("backup.mjs", b, bId);
  assert.equal(aBackup.status, 0);
  assert.equal(bBackup.status, 0);
  for (const [target, id] of [[a,bId],[legacy,bId],[b,undefined]]) {
    const badBackup = run("backup.mjs", target, id);
    assert.notEqual(badBackup.status, 0);
    assert.equal(badBackup.stdout.length, 0, "invalid backup must emit no bytes");
  }
  rejectedWithoutChange(b, bId, aBackup.stdout); // valid but belongs to A
  rejectedWithoutChange(b, bId, readFileSync(legacy)); // missing identity
  rejectedWithoutChange(b, bId, Buffer.from("not a database"));
  rejectedWithoutChange(b, undefined, bBackup.stdout);
  rejectedWithoutChange(b, aId, aBackup.stdout); // mismatched destination even if input matches config
  rejectedWithoutChange(legacy, bId, bBackup.stdout); // never implicitly adopt old database
  rejectedWithoutChange(missingIdDestination, bId, aBackup.stdout); // wrong business even on empty target
  const valid = run("restore.mjs", b, bId, bBackup.stdout);
  assert.equal(valid.status, 0, valid.stderr.toString());
  const recovered = run("restore.mjs", empty, bId, bBackup.stdout);
  assert.equal(recovered.status, 0, recovered.stderr.toString());
  for (const file of [b, empty]) {
    const db = new DatabaseSync(file, { readOnly: true });
    try {
      const stored = JSON.parse(db.prepare("SELECT data FROM business WHERE id=1").get().data);
      assert.equal(stored.deploymentId, bId);
      assert.equal(stored.bookings[0].id, "Synthetic B");
    } finally { db.close(); }
  }
  console.log("Backup identity checks passed: cross-business, legacy, corrupt, misconfigured and empty-target rejection; same-business restore and disaster recovery passed");
} finally {
  rmSync(directory, { recursive: true, force: true });
}
