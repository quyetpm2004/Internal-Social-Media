import { Router } from "express";
import * as adminController from "@/modules/admin/admin.controller";
import {
  adminAuditLogListQuerySchema,
  adminCommentListQuerySchema,
  adminGroupListQuerySchema,
  adminGroupMembersQuerySchema,
  adminPostListQuerySchema,
  adminUserListQuerySchema,
  commentIdParamsSchema,
  groupIdParamsSchema,
  pinPostSchema,
  postIdParamsSchema,
  reviewPostSchema,
  updateCommentStatusSchema,
  updateUserRoleSchema,
  updateUserStatusSchema,
  userIdParamsSchema,
} from "@/modules/admin/admin.schema";
import { asyncHandler } from "@/shared/middlewares/async-handler.middleware";
import { authMiddleware } from "@/shared/middlewares/auth.middleware";
import { requirePermission } from "@/shared/middlewares/role.middleware";
import {
  validateBody,
  validateParams,
  validateQuery,
} from "@/shared/middlewares/validate.middleware";

const router = Router();

router.use(authMiddleware, requirePermission("admin.access"));

router.get("/dashboard", asyncHandler(adminController.getDashboard));

router.get(
  "/audit-logs/summary",
  asyncHandler(adminController.getAuditLogSummary),
);
router.get(
  "/audit-logs",
  validateQuery(adminAuditLogListQuerySchema),
  asyncHandler(adminController.listAuditLogs),
);

router.get(
  "/users",
  validateQuery(adminUserListQuerySchema),
  asyncHandler(adminController.listUsers),
);
router.patch(
  "/users/:userId/status",
  validateParams(userIdParamsSchema),
  validateBody(updateUserStatusSchema),
  asyncHandler(adminController.updateUserStatus),
);
router.patch(
  "/users/:userId/role",
  validateParams(userIdParamsSchema),
  validateBody(updateUserRoleSchema),
  asyncHandler(adminController.updateUserRole),
);

router.get(
  "/posts",
  validateQuery(adminPostListQuerySchema),
  asyncHandler(adminController.listPosts),
);
router.get(
  "/posts/:postId",
  validateParams(postIdParamsSchema),
  asyncHandler(adminController.getPostDetail),
);
router.patch(
  "/posts/:postId/review",
  validateParams(postIdParamsSchema),
  validateBody(reviewPostSchema),
  asyncHandler(adminController.reviewPost),
);
router.patch(
  "/posts/:postId/pin",
  validateParams(postIdParamsSchema),
  validateBody(pinPostSchema),
  asyncHandler(adminController.pinPost),
);
router.delete(
  "/posts/:postId",
  validateParams(postIdParamsSchema),
  asyncHandler(adminController.deletePost),
);

router.get(
  "/comments",
  validateQuery(adminCommentListQuerySchema),
  asyncHandler(adminController.listComments),
);
router.patch(
  "/comments/:commentId/status",
  validateParams(commentIdParamsSchema),
  validateBody(updateCommentStatusSchema),
  asyncHandler(adminController.updateCommentStatus),
);

router.get(
  "/groups",
  validateQuery(adminGroupListQuerySchema),
  asyncHandler(adminController.listGroups),
);
router.get(
  "/groups/:groupId/members",
  validateParams(groupIdParamsSchema),
  validateQuery(adminGroupMembersQuerySchema),
  asyncHandler(adminController.listGroupMembers),
);
router.get(
  "/groups/:groupId",
  validateParams(groupIdParamsSchema),
  asyncHandler(adminController.getGroupDetail),
);
router.delete(
  "/groups/:groupId",
  validateParams(groupIdParamsSchema),
  asyncHandler(adminController.deleteGroup),
);

export default router;
