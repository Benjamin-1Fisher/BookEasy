import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { z } from "zod";
import { availabilityRuleSchema, businessPatchSchema, serviceSchema, staffSchema } from "./validation";
import type { BookeasyStore } from "./types";
import { assertDeploymentIdentity, requiredDeploymentId } from "../../deploy/identity.mjs";

const profile = businessPatchSchema.omit({ businessId: true }).required();
const config = z.object({
  business: profile,
  staff: staffSchema.optional(),
  services: z.array(serviceSchema.omit({ businessId: true })).min(1),
  hours: z.array(availabilityRuleSchema.omit({ id: true, businessId: true })).min(1),
});

function initialize(deploymentId: string): BookeasyStore {
  const input = JSON.parse(readFileSync(process.env.CLIENT_CONFIG!, "utf8").replace(/^\uFEFF/, ""));
  const { business, services, hours, staff } = config.parse(input);
  if (!hours.some(rule => rule.isActive) || new Set(hours.map(rule => rule.dayOfWeek)).size !== hours.length ||
      hours.some(rule => rule.startTime >= rule.endTime) || !services.some(item => item.isActive !== false)) {
    throw new Error("Check opening hours and active services in client configuration");
  }
  const ids = new Set(services.map((_, index) => "service-" + index));
  if (staff && (!staff.some(member => member.isActive) ||
      staff.some(member => member.services?.some(item => !ids.has(item.serviceId))))) {
    throw new Error("Check staff and service IDs");
  }
  const now = new Date().toISOString();
  const dates = { createdAt: now, updatedAt: now };
  const businessId = "client";
  return {
    deploymentId,
    businesses: [{ ...business, staff, ...dates, id: businessId, timezone: "Asia/Jerusalem", isActive: true }],
    services: services.map((service, index) => ({
      ...service, ...dates, businessId, id: "service-" + index,
      isActive: service.isActive ?? true, description: service.description ?? "",
    })),
    availabilityRules: hours.map(rule => ({ ...rule, businessId, id: "day-" + rule.dayOfWeek })),
    availabilityExceptions: [], bookings: [], demoRequests: [], users: [],
  };
}

// A single business snapshot keeps the existing store model. Lock before reading
// on writes so a second process always checks the latest reservations.
export function clientStore<T>(operation: (store: BookeasyStore) => T, write: boolean): T {
  const deploymentId = requiredDeploymentId();
  if (!process.env.CLIENT_DB) throw new Error("CLIENT_DB is required");
  const db = new DatabaseSync(process.env.CLIENT_DB);
  try {
    db.exec("PRAGMA busy_timeout=5000");
    db.exec("CREATE TABLE IF NOT EXISTS business (id INTEGER PRIMARY KEY CHECK(id=1), data TEXT NOT NULL)");
    if (write) db.exec("BEGIN IMMEDIATE");
    let row = db.prepare("SELECT data FROM business WHERE id=1").get();
    if (!row) {
      db.prepare("INSERT OR IGNORE INTO business VALUES (1, ?)").run(JSON.stringify(initialize(deploymentId)));
      row = db.prepare("SELECT data FROM business WHERE id=1").get();
    }
    const store = JSON.parse(String(row!.data)) as BookeasyStore;
    assertDeploymentIdentity(store, deploymentId);
    const result = operation(store);
    assertDeploymentIdentity(store, deploymentId);
    if (write) {
      db.prepare("UPDATE business SET data=? WHERE id=1").run(JSON.stringify(store));
      db.exec("COMMIT");
    }
    return result;
  } finally {
    db.close();
  }
}
