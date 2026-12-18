import { z } from "zod";

export const myTaskListQuerySchema = z.object({
  scope: z.enum(["mine", "assigned"]).default("mine"),
  q: z
    .string()
    .trim()
    .max(200)
    .optional()
    .transform((value) => (value ? value : undefined)),
  projectId: z.coerce.number().int().positive().optional(),
  role: z.enum(["ASSIGNEE", "REVIEWER", "REPORTER"]).optional(),
  due: z.enum(["overdue", "today", "week", "none"]).optional(),
});

export type MyTaskListQuery = z.infer<typeof myTaskListQuerySchema>;

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Ngày không hợp lệ");

const optionalText = z
  .string()
  .trim()
  .max(200)
  .optional()
  .transform((value) => (value ? value : undefined));

export const TASK_LOOKUP_METRICS = [
  "running",
  "done",
  "overdue",
  "dueToday",
  "onTime",
  "assigned",
  "late",
  "reopened",
  "todo",
  "inProgress",
  "cancelled",
] as const;

export const taskLookupQuerySchema = z
  .object({
    metric: z.enum(TASK_LOOKUP_METRICS).default("overdue"),
    period: z.enum(["week", "month", "quarter"]).default("month"),
    q: optionalText,
    assignee: optionalText,
    from: isoDate.optional(),
    to: isoDate.optional(),
    departmentId: z.coerce.number().int().positive().optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .refine((value) => !value.from || !value.to || value.from <= value.to, {
    message: "Khoảng ngày không hợp lệ",
    path: ["to"],
  });

export type TaskLookupQuery = z.infer<typeof taskLookupQuerySchema>;
export type TaskLookupMetric = TaskLookupQuery["metric"];
