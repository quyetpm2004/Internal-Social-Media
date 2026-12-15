import { Router } from "express";
import * as commentController from "@/modules/comment/comment.controller";
import {
  commentIdParamsSchema,
  commentListQuerySchema,
  pinCommentSchema,
  reactCommentSchema,
  replyCommentSchema,
  updateCommentSchema,
} from "@/modules/comment/comment.schema";
import { asyncHandler } from "@/shared/middlewares/async-handler.middleware";
import { authMiddleware } from "@/shared/middlewares/auth.middleware";
import { requirePermission } from "@/shared/middlewares/role.middleware";
import {
  validateBody,
  validateParams,
  validateQuery,
} from "@/shared/middlewares/validate.middleware";

const router = Router();

router.use(authMiddleware, requirePermission("social.use"));

router.get(
  "/:commentId/replies",
  validateParams(commentIdParamsSchema),
  validateQuery(commentListQuerySchema),
  asyncHandler(commentController.getCommentReplies),
);
router.post(
  "/:commentId/replies",
  validateParams(commentIdParamsSchema),
  validateBody(replyCommentSchema),
  asyncHandler(commentController.replyComment),
);
router.post(
  "/:commentId/reactions",
  validateParams(commentIdParamsSchema),
  validateBody(reactCommentSchema),
  asyncHandler(commentController.reactComment),
);
router.patch(
  "/:commentId/pin",
  validateParams(commentIdParamsSchema),
  validateBody(pinCommentSchema),
  asyncHandler(commentController.pinComment),
);
router.patch(
  "/:commentId",
  validateParams(commentIdParamsSchema),
  validateBody(updateCommentSchema),
  asyncHandler(commentController.updateComment),
);
router.delete(
  "/:commentId",
  validateParams(commentIdParamsSchema),
  asyncHandler(commentController.deleteComment),
);

export default router;
