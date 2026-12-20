import { Router } from "express";
import * as holidayController from "@/modules/holiday/holiday.controller";
import {
  createHolidaySchema,
  holidayIdParamsSchema,
  holidayYearQuerySchema,
} from "@/modules/holiday/holiday.schema";
import { asyncHandler } from "@/shared/middlewares/async-handler.middleware";
import { authMiddleware } from "@/shared/middlewares/auth.middleware";
import { requirePermission } from "@/shared/middlewares/role.middleware";
import {
  validateBody,
  validateParams,
  validateQuery,
} from "@/shared/middlewares/validate.middleware";

const router = Router();

router.use(authMiddleware, requirePermission("holiday.manage"));

router.get(
  "/",
  validateQuery(holidayYearQuerySchema),
  asyncHandler(holidayController.listHolidays),
);

router.post(
  "/",
  validateBody(createHolidaySchema),
  asyncHandler(holidayController.createHolidays),
);

router.delete(
  "/:id",
  validateParams(holidayIdParamsSchema),
  asyncHandler(holidayController.deleteHoliday),
);

export default router;
