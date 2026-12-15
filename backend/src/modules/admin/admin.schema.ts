import { z } from "zod";

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

export const adminUserListQuerySchema = paginationQuerySchema.extend({
  search: z.string().optional().default(""),
  status: z.enum(["ACTIVE", "INACTIVE", "PENDING"]).optional(),
  role: z.enum(["EMPLOYEE", "MANAGER", "DIRECTOR", "ADMIN"]).optional(),
});

export const adminPostListQuerySchema = paginationQuerySchema.extend({
  search: z.string().optional().default(""),
  status: z
    .enum(["ACTIVE", "PENDING_REVIEW", "HIDDEN", "DELETED"])
    .optional(),
});

export const adminCommentListQuerySchema = paginationQuerySchema.extend({
  search: z.string().optional().default(""),
  status: z.enum(["ACTIVE", "HIDDEN", "DELETED"]).optional(),
});

export const adminGroupListQuerySchema = paginationQuerySchema.extend({
  search: z.string().optional().default(""),
  status: z.enum(["ACTIVE", "INACTIVE", "ARCHIVED"]).optional(),
});

export const adminGroupMembersQuerySchema = paginationQuerySchema;

const dateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Ngày không hợp lệ");

export const adminAuditLogListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(12),
  search: z.string().trim().max(100).optional().default(""),
  action: z.string().max(64).optional(),
  entityType: z.string().max(64).optional(),
  from: dateOnly.optional(),
  to: dateOnly.optional(),
});

export const userIdParamsSchema = z.object({
  userId: z.coerce.number().int().positive("userId không hợp lệ"),
});

export const postIdParamsSchema = z.object({
  postId: z.coerce.number().int().positive("postId không hợp lệ"),
});

export const commentIdParamsSchema = z.object({
  commentId: z.coerce.number().int().positive("commentId không hợp lệ"),
});

export const groupIdParamsSchema = z.object({
  groupId: z.coerce.number().int().positive("groupId không hợp lệ"),
});

export const updateUserStatusSchema = z.object({
  status: z.enum(["ACTIVE", "INACTIVE"]),
});

// Admin chỉ chuyển user giữa EMPLOYEE và DIRECTOR. MANAGER do Giám đốc bổ nhiệm/miễn nhiệm,
// ADMIN không cấp qua API.
export const updateUserRoleSchema = z.object({
  role: z.enum(["EMPLOYEE", "DIRECTOR"]),
});

export const reviewPostSchema = z.object({
  action: z.enum(["approve", "reject"]),
});

export const pinPostSchema = z.object({
  isPinned: z.boolean(),
});

export const updateCommentStatusSchema = z.object({
  status: z.enum(["ACTIVE", "HIDDEN", "DELETED"]),
});

export type AdminAuditLogListQuery = z.infer<typeof adminAuditLogListQuerySchema>;
export type AdminUserListQuery = z.infer<typeof adminUserListQuerySchema>;
export type AdminPostListQuery = z.infer<typeof adminPostListQuerySchema>;
export type AdminCommentListQuery = z.infer<typeof adminCommentListQuerySchema>;
export type AdminGroupListQuery = z.infer<typeof adminGroupListQuerySchema>;
export type AdminGroupMembersQuery = z.infer<typeof adminGroupMembersQuerySchema>;
export type UpdateUserStatusInput = z.infer<typeof updateUserStatusSchema>;
export type UpdateUserRoleInput = z.infer<typeof updateUserRoleSchema>;
export type ReviewPostInput = z.infer<typeof reviewPostSchema>;
export type PinPostInput = z.infer<typeof pinPostSchema>;
export type UpdateCommentStatusInput = z.infer<typeof updateCommentStatusSchema>;
