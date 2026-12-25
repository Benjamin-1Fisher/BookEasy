import { DatabaseSync } from "node:sqlite";
import { readFileSync, renameSync, writeFileSync } from "node:fs";

const target = process.env.CLIENT_DB;
const temporary = target + ".restore-" + process.pid;
writeFileSync(temporary, readFileSync(0), { mode: 0o600 });
const db = new DatabaseSync(temporary, { readOnly: true });
try {
  const result = db.prepare("PRAGMA integrity_check").get();
  const snapshot = db.prepare("SELECT data FROM business WHERE id=1").get();
  const store = JSON.parse(snapshot.data);
  if (result.integrity_check !== "ok" || store.businesses.length !== 1 ||
      store.businesses[0].id !== "client" || !Array.isArray(store.bookings)) {
    throw new Error("Invalid BookEasy backup");
  }
} finally {
  db.close();
}
renameSync(temporary, target);
