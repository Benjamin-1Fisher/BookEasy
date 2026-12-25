import { tmpdir } from "node:os";
import { DatabaseSync, backup } from "node:sqlite";
import { readFileSync, unlinkSync } from "node:fs";

const db = new DatabaseSync(process.env.CLIENT_DB, { readOnly: true });
const file = tmpdir() + "/snapshot-" + process.pid + ".sqlite";
try {
  await backup(db, file);
  process.stdout.write(readFileSync(file));
} finally {
  db.close();
  unlinkSync(file);
}
