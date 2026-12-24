import { Prisma } from "@prisma/client";

const RETRYABLE_CODES = new Set(["P2002", "P2025"]);

export const isReactionConflict = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError &&
  RETRYABLE_CODES.has(error.code);

export async function retryOnReactionConflict<T>(
  task: () => Promise<T>,
  attempts = 3,
): Promise<T> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await task();
    } catch (error: unknown) {
      if (!isReactionConflict(error) || attempt >= attempts) throw error;
    }
  }
}
