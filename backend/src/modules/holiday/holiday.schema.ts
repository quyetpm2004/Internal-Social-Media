import { z } from "zod";
import { isCalendarDate } from "@/modules/project/task-common";

const MAX_RANGE_DAYS = 31;

const calendarDate = z
  .string()
  .trim()
  .refine(isCalendarDate, "Ngày không hợp lệ");

export const holidayYearQuerySchema = z.object({
  year: z.coerce.number().int().min(2000).max(2100).optional(),
});

export const createHolidaySchema = z
  .object({
    from: calendarDate,
    to: calendarDate.optional(),
    name: z.string().trim().min(1, "Vui lòng nhập tên ngày nghỉ").max(100),
  })
  .refine((value) => !value.to || value.to >= value.from, {
    message: "Ngày kết thúc phải sau ngày bắt đầu",
    path: ["to"],
  })
  .refine(
    (value) =>
      !value.to ||
      (Date.parse(value.to) - Date.parse(value.from)) / 86400000 <
        MAX_RANGE_DAYS,
    {
      message: `Mỗi lần chỉ thêm tối đa ${MAX_RANGE_DAYS} ngày`,
      path: ["to"],
    },
  );

export const holidayIdParamsSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export type HolidayYearQuery = z.infer<typeof holidayYearQuerySchema>;
export type CreateHolidayInput = z.infer<typeof createHolidaySchema>;
