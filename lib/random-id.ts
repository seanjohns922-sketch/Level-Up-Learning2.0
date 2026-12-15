/**
 * A random 128-bit id. crypto.randomUUID needs a secure page (https or localhost) and iOS 15.4+;
 * getRandomValues works everywhere. The fallback is 32 hex digits, which PostgreSQL also reads as a uuid.
 */
export function randomId() {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, "0")).join("");
}
