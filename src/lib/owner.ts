import { timingSafeEqual } from "node:crypto";

export function ownerAllowed(headers: Pick<Headers, "get">) {
  const password = process.env.OWNER_PASSWORD;
  if (!password || password.length < 24) return false;
  const expected = Buffer.from("Basic " + Buffer.from("owner:" + password).toString("base64"));
  const provided = Buffer.from(headers.get("authorization") ?? "");
  return provided.length === expected.length && timingSafeEqual(provided, expected);
}
