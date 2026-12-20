import { Request, Response } from "express";
import * as holidayService from "@/modules/holiday/holiday.service";
import type {
  CreateHolidayInput,
  HolidayYearQuery,
} from "@/modules/holiday/holiday.schema";

export async function listHolidays(req: Request, res: Response) {
  const query = req.validated as HolidayYearQuery;
  const data = await holidayService.listHolidays(query.year);
  res.status(200).json({ message: "Lấy danh sách ngày nghỉ thành công", data });
}

export async function createHolidays(req: Request, res: Response) {
  const data = await holidayService.createHolidays(
    req.user!.id,
    req.validated as CreateHolidayInput,
  );
  res.status(201).json({ message: "Thêm ngày nghỉ thành công", data });
}

export async function deleteHoliday(req: Request, res: Response) {
  await holidayService.deleteHoliday(Number(req.params.id));
  res.status(200).json({ message: "Xóa ngày nghỉ thành công" });
}
