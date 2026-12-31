import { z } from "zod";
import {
  createProjectTaskSchema,
  taskDateSchema,
} from "@/modules/project/project.schema";

export const saveTaskProposalSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Tên không được để trống")
    .max(200, "Tên tối đa 200 ký tự"),
  description: z.string().max(20000, "Mô tả tối đa 20000 ký tự").nullable(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]),
  estimatedMinutes: z.number().int().min(0).max(1_000_000).nullable(),
  startDate: taskDateSchema.nullable(),
  dueDate: taskDateSchema.nullable(),
  taskTypeId: z.number().int().positive().nullable().optional(),
  phaseId: z.number().int().positive().nullable().optional(),
  proposedAssigneeId: z.number().int().positive().nullable().optional(),
  proposedReviewerId: z.number().int().positive().nullable().optional(),
});

export const taskProposalParamsSchema = z.object({
  id: z.coerce.number().int().positive("ID dự án không hợp lệ"),
  proposalId: z.coerce.number().int().positive("ID đề xuất không hợp lệ"),
});

export const taskProposalListQuerySchema = z.object({
  status: z.enum(["PENDING", "APPROVED", "REJECTED"]).optional(),
});

export const approveTaskProposalSchema = createProjectTaskSchema.omit({
  description: true,
  reporterId: true,
  attachmentIds: true,
});

export const rejectTaskProposalSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(1, "Cần nhập lý do từ chối")
    .max(1000, "Lý do tối đa 1000 ký tự"),
});

export type SaveTaskProposalInput = z.infer<typeof saveTaskProposalSchema>;
export type TaskProposalListQuery = z.infer<typeof taskProposalListQuerySchema>;
export type ApproveTaskProposalInput = z.infer<
  typeof approveTaskProposalSchema
>;
export type RejectTaskProposalInput = z.infer<typeof rejectTaskProposalSchema>;
