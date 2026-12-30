import { tmpdir } from "node:os";
import { DatabaseSync, backup } from "node:sqlite";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { requiredDeploymentId, validateBackup } from "./identity.mjs";

const expected = requiredDeploymentId();
const db = new DatabaseSync(process.env.CLIENT_DB, { readOnly: true });
const directory = mkdtempSync(join(tmpdir(), "bookeasy-backup-"));
const file = join(directory, "snapshot.sqlite");
try {
  await backup(db, file);
  const snapshot = new DatabaseSync(file, { readOnly: true });
  try {
    validateBackup(snapshot, expected);
  } finally {
    snapshot.close();
  }
  process.stdout.write(readFileSync(file));
} finally {
  db.close();
  rmSync(directory, { recursive: true, force: true });
}
