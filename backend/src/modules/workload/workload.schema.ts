import { z } from "zod";
import { taskDateSchema } from "@/modules/project/project.schema";

export const workloadWeekQuerySchema = z.object({
  weekStart: taskDateSchema.optional(),
});

export type WorkloadWeekQuery = z.infer<typeof workloadWeekQuerySchema>;
