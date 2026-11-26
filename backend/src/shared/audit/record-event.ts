import { randomUUID } from "node:crypto";
import type { Prisma } from "@prisma/client";
import prisma from "@/shared/utils/prisma";
import { getAuditContext } from "./audit-context";
import type { AuditEvent, AuditEventInput } from "./audit-event.type";

type AuditDb = Prisma.TransactionClient | typeof prisma;

function buildEvent(input: AuditEventInput): AuditEvent {
  const context = getAuditContext();

  return {
    eventId: randomUUID(),
    occurredAt: new Date().toISOString(),
    action: input.action,
    actorId: input.actorId,
    actorName: input.actorName ?? null,
    entityType: input.entityType,
    entityId: input.entityId ?? null,
    projectId: input.projectId ?? null,
    departmentId: input.departmentId ?? null,
    groupId: input.groupId ?? null,
    data: input.data ?? {},
    requestId: context?.requestId ?? null,
    ip: context?.ip ?? null,
    userAgent: context?.userAgent ?? null,
  };
}

async function insertOutbox(db: AuditDb, event: AuditEvent) {
  await db.auditOutbox.create({
    data: {
      eventId: event.eventId,
      action: event.action,
      occurredAt: new Date(event.occurredAt),
      payload: event as unknown as Prisma.InputJsonValue,
    },
  });
}

export async function recordEvent(
  tx: Prisma.TransactionClient,
  input: AuditEventInput,
): Promise<void> {
  await insertOutbox(tx, buildEvent(input));
}

// Case study: Login fail
export async function recordEventStandalone(
  input: AuditEventInput,
): Promise<void> {
  try {
    await insertOutbox(prisma, buildEvent(input));
  } catch (error) {
    console.error("Failed to record audit event:", error);
  }
}
