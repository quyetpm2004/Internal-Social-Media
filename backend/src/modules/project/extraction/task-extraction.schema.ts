import { z } from "zod";
import { taskDateSchema } from "@/modules/project/project.schema";
import { saveTaskProposalSchema } from "@/modules/project/task-proposal.schema";

export const MAX_SOURCE_LENGTH = 20_000;

export const createTaskExtractionSchema = z.object({
  sourceText: z
    .string()
    .trim()
    .min(1, "Biên bản không được để trống")
    .max(MAX_SOURCE_LENGTH, "Biên bản tối đa 20000 ký tự"),
  meetingDate: taskDateSchema,
});

export const taskExtractionParamsSchema = z.object({
  id: z.coerce.number().int().positive("ID dự án không hợp lệ"),
  extractionId: z.coerce
    .number()
    .int()
    .positive("ID lượt trích xuất không hợp lệ"),
});

export const submitTaskExtractionSchema = z.object({
  items: z
    .array(saveTaskProposalSchema)
    .min(1, "Chọn ít nhất một công việc")
    .max(50, "Tối đa 50 công việc mỗi lần"),
});

export type CreateTaskExtractionInput = z.infer<
  typeof createTaskExtractionSchema
>;
export type SubmitTaskExtractionInput = z.infer<
  typeof submitTaskExtractionSchema
>;
