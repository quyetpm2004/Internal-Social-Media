import { Request, Response } from "express";
import * as workloadService from "@/modules/workload/workload.service";
import type { WorkloadWeekQuery } from "@/modules/workload/workload.schema";
import { AppError } from "@/shared/errors/app-error";

export async function getProjectWorkload(req: Request, res: Response) {
  const userId = req.user?.id;
  if (!userId) {
    throw new AppError(401, "Bạn chưa đăng nhập");
  }
  const data = await workloadService.getProjectMembersWorkload(
    Number(req.params.id),
    userId,
    (req.validated as WorkloadWeekQuery).weekStart,
  );
  res.status(200).json({ message: "Lấy workload thành công", data });
}

export async function getDepartmentWorkload(req: Request, res: Response) {
  const data = await workloadService.getDepartmentWorkload(
    req.user!,
    (req.validated as WorkloadWeekQuery).weekStart,
  );
  res.status(200).json({ message: "Lấy workload thành công", data });
}
