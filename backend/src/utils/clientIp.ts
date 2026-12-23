import type { Request } from "express";

/**
 * The visitor's address, set by Cloudflare, which stands in front of Render and
 * replaces any value the visitor sends. X-Forwarded-For lists several addresses
 * there, so it does not say which one is the visitor.
 */
export const CLIENT_IP_HEADER = "cf-connecting-ip";

/** The visitor's address; without Cloudflare (local development) the connection's own. */
export const clientIp = (req: Request): string => req.get(CLIENT_IP_HEADER) ?? req.ip ?? "unknown";
