import { Request, Response } from "express";
import type {
  MyTaskListQuery,
  OverdueTaskQuery,
} from "@/modules/work/work.schema";
import * as workService from "@/modules/work/work.service";
import * as overdueService from "@/modules/work/work-overdue.service";

export async function listMyTasks(req: Request, res: Response) {
  const query = req.validated as MyTaskListQuery;
  const result = await workService.listMyTasks(req.user!.id, query);

  res.status(200).json({
    message: "Lấy nhiệm vụ của tôi thành công",
    data: result,
  });
}

export async function listOverdueTasks(req: Request, res: Response) {
  const query = req.validated as OverdueTaskQuery;
  const result = await overdueService.listOverdueTasks(req.user!, query);

  res.status(200).json({
    message: "Lấy danh sách việc trễ hạn thành công",
    data: result,
  });
}
