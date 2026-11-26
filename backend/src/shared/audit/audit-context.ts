import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";
import type { NextFunction, Request, Response } from "express";

export interface AuditContext {
  requestId: string;
  ip: string | null;
  userAgent: string | null;
}

const storage = new AsyncLocalStorage<AuditContext>();

export function auditContextMiddleware(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  const requestIdHeader = req.headers["x-request-id"];
  const userAgentHeader = req.headers["user-agent"];

  const context: AuditContext = {
    requestId:
      typeof requestIdHeader === "string" &&
      requestIdHeader.length > 0 &&
      requestIdHeader.length <= 64
        ? requestIdHeader
        : randomUUID(),
    ip: req.ip ?? null,
    userAgent:
      typeof userAgentHeader === "string"
        ? userAgentHeader.slice(0, 255)
        : null,
  };

  storage.run(context, () => next());
}

export function getAuditContext(): AuditContext | undefined {
  return storage.getStore();
}
