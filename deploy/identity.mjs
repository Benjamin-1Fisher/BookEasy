// A deployment identifier is generated once per business installation and
// must not change with its public name, slug, hostname, or owner password.
/** @param {string | undefined} [value] */
export function requiredDeploymentId(value = process.env.CLIENT_DEPLOYMENT_ID) {
  if (typeof value !== "string" || !/^[a-f0-9]{32}$/.test(value)) {
    throw new Error("CLIENT_DEPLOYMENT_ID must be a unique 32-character lowercase hexadecimal identifier");
  }
  return value;
}

/** @param {unknown} snapshot @param {string} expected */
export function assertDeploymentIdentity(snapshot, expected) {
  if (!snapshot || typeof snapshot !== "object" || !("deploymentId" in snapshot) || snapshot.deploymentId !== expected) {
    throw new Error("BookEasy deployment identity does not match; no data was replaced");
  }
}

/** @param {import('node:sqlite').DatabaseSync} db @param {string} expected */
export function validateBackup(db, expected) {
  const result = db.prepare("PRAGMA integrity_check").get();
  if (result?.integrity_check !== "ok") throw new Error("Invalid BookEasy backup");
  const row = db.prepare("SELECT data FROM business WHERE id=1").get();
  if (!row || typeof row.data !== "string") throw new Error("Invalid BookEasy backup");
  const store = JSON.parse(row.data);
  assertDeploymentIdentity(store, expected);
  if (!Array.isArray(store.businesses) || store.businesses.length !== 1 ||
      store.businesses[0]?.id !== "client" || !Array.isArray(store.bookings)) {
    throw new Error("Invalid BookEasy backup");
  }
}
