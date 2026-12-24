import { z } from "zod";
import { AppError } from "@/shared/errors/app-error";

export type SortDirection = "asc" | "desc";

export type KeysetPart = {
  field: string;
  value: Date | number | boolean;
  direction: SortDirection;
};

type WhereClause = Record<string, unknown>;

export const encodeCursor = (payload: Record<string, unknown>): string =>
  Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");

export function decodeCursor<T>(
  cursor: string | undefined,
  schema: z.ZodType<T>,
): T | null {
  if (!cursor) return null;

  try {
    const raw: unknown = JSON.parse(
      Buffer.from(cursor, "base64url").toString("utf8"),
    );
    return schema.parse(raw);
  } catch {
    throw new AppError(400, "Cursor không hợp lệ");
  }
}

const afterCondition = (part: KeysetPart): WhereClause | null => {
  if (typeof part.value === "boolean") {
    const nextValue = part.direction === "desc" ? false : true;
    return part.value === nextValue ? null : { [part.field]: nextValue };
  }

  return {
    [part.field]: { [part.direction === "desc" ? "lt" : "gt"]: part.value },
  };
};

export function buildKeysetWhere(parts: KeysetPart[]): WhereClause {
  const branches: WhereClause[] = [];

  parts.forEach((part, index) => {
    const condition = afterCondition(part);
    if (!condition) return;

    const equals = parts
      .slice(0, index)
      .map((previous) => ({ [previous.field]: previous.value }));

    branches.push(equals.length ? { AND: [...equals, condition] } : condition);
  });

  return branches.length ? { OR: branches } : { id: { in: [] } };
}

export function sliceWithCursor<T>(
  rows: T[],
  limit: number,
  toCursor: (item: T) => Record<string, unknown>,
) {
  const hasMore = rows.length > limit;
  const items = hasMore ? rows.slice(0, limit) : rows;
  const last = items[items.length - 1];

  return {
    items,
    hasMore,
    nextCursor: hasMore && last ? encodeCursor(toCursor(last)) : null,
  };
}

export const timeIdCursorSchema = z.object({
  c: z.coerce.date(),
  i: z.number().int().positive(),
});

export type TimeIdCursor = z.infer<typeof timeIdCursorSchema>;

export const cursorQuerySchema = z.string().trim().min(1).max(512).optional();
