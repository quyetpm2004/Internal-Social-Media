import { Request, Response } from "express";
import type {
  MyTaskListQuery,
  TaskLookupQuery,
} from "@/modules/work/work.schema";
import * as workService from "@/modules/work/work.service";
import * as lookupService from "@/modules/work/work-lookup.service";

export async function listMyTasks(req: Request, res: Response) {
  const query = req.validated as MyTaskListQuery;
  const result = await workService.listMyTasks(req.user!.id, query);

  res.status(200).json({
    message: "Lấy nhiệm vụ của tôi thành công",
    data: result,
  });
}

export async function lookupTasks(req: Request, res: Response) {
  const query = req.validated as TaskLookupQuery;
  const result = await lookupService.lookupTasks(req.user!, query);

  res.status(200).json({
    message: "Tra cứu công việc thành công",
    data: result,
  });
}
