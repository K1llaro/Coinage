import { createFreebuffNext } from "@freebuff/auth/next";

let instance: ReturnType<typeof createFreebuffNext> | null = null;

export function isFreebuffConfigured() {
  return Boolean(
    process.env.FREEBUFF_CLIENT_ID?.trim() && process.env.APP_ORIGIN?.trim(),
  );
}

export function getFreebuff() {
  if (instance) return instance;

  const clientId = process.env.FREEBUFF_CLIENT_ID?.trim();
  const baseUrl = process.env.APP_ORIGIN?.trim();
  if (!clientId || !baseUrl) {
    throw new Error("Sign in is not configured for this Centuro instance.");
  }

  instance = createFreebuffNext({
    clientId,
    baseUrl,
    issuer: process.env.FREEBUFF_ISSUER?.trim() || undefined,
    allowInsecureLocalhost: /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(baseUrl),
  });
  return instance;
}
