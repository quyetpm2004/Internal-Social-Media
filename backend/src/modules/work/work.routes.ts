import { Router } from "express";
import * as workController from "@/modules/work/work.controller";
import {
  myTaskListQuerySchema,
  taskLookupQuerySchema,
} from "@/modules/work/work.schema";
import { asyncHandler } from "@/shared/middlewares/async-handler.middleware";
import { authMiddleware } from "@/shared/middlewares/auth.middleware";
import { requirePermission } from "@/shared/middlewares/role.middleware";
import { validateQuery } from "@/shared/middlewares/validate.middleware";

const router = Router();

router.use(authMiddleware);

router.get(
  "/my-tasks",
  validateQuery(myTaskListQuerySchema),
  asyncHandler(workController.listMyTasks),
);

router.get(
  "/tasks",
  requirePermission("department.dashboard.view"),
  validateQuery(taskLookupQuerySchema),
  asyncHandler(workController.lookupTasks),
);

export default router;
