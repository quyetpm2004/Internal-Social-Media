import { z } from "zod";

function isRealDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

const modelDateSchema = z
  .string()
  .nullable()
  .transform((value) => (value && isRealDate(value) ? value : null));

export const modelTaskSchema = z.object({
  title: z.string().trim().min(1),
  description: z.string().nullable(),
  task_type: z.string().nullable(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]),
  assignee: z.string().nullable(),
  reviewers: z.array(z.string()).default([]),
  start_date: modelDateSchema,
  due_date: modelDateSchema,
  estimated_minutes: z.number().int().min(0).max(1_000_000).nullable(),
  evidence: z.string(),
});

export const modelOutputSchema = z.object({ tasks: z.array(modelTaskSchema) });

export type ModelTask = z.infer<typeof modelTaskSchema>;
