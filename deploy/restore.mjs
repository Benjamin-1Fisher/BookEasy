import { DatabaseSync } from "node:sqlite";
import { existsSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { requiredDeploymentId, validateBackup } from "./identity.mjs";

const expected = requiredDeploymentId();
const target = process.env.CLIENT_DB;
if (!target) throw new Error("CLIENT_DB is required");
const directory = mkdtempSync(join(dirname(target), ".bookeasy-restore-"));
const temporary = join(directory, "snapshot.sqlite");

function validate(file) {
  const db = new DatabaseSync(file, { readOnly: true });
  try {
    validateBackup(db, expected);
  } finally {
    db.close();
  }
}

try {
  writeFileSync(temporary, readFileSync(0), { mode: 0o600, flag: "wx" });
  validate(temporary);
  // Existing destination data also has to belong to the configured deployment.
  // A new server can restore a matching backup into an empty destination.
  if (existsSync(target)) validate(target);
  renameSync(temporary, target);
} finally {
  rmSync(directory, { recursive: true, force: true });
}
