import { Router } from "express";
import * as searchController from "@/modules/search/search.controller";
import {
  addSearchHistorySchema,
  historyIdParamsSchema,
  searchHistoryQuerySchema,
  searchQuerySchema,
} from "@/modules/search/search.schema";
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
  "/",
  validateQuery(searchQuerySchema),
  asyncHandler(searchController.search),
);
router.get(
  "/history",
  validateQuery(searchHistoryQuerySchema),
  asyncHandler(searchController.getSearchHistory),
);
router.post(
  "/history",
  validateBody(addSearchHistorySchema),
  asyncHandler(searchController.addSearchHistory),
);
router.delete(
  "/history",
  asyncHandler(searchController.clearSearchHistory),
);
router.delete(
  "/history/:historyId",
  validateParams(historyIdParamsSchema),
  asyncHandler(searchController.deleteSearchHistoryItem),
);

export default router;
