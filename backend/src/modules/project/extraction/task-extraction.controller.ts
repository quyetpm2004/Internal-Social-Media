import { Request, Response } from "express";
import * as extractionService from "@/modules/project/extraction/task-extraction.service";
import { AppError } from "@/shared/errors/app-error";

function requireUserId(req: Request) {
  const userId = req.user?.id;
  if (!userId) {
    throw new AppError(401, "Bạn chưa đăng nhập");
  }
  return userId;
}

export async function readExtractionFile(req: Request, res: Response) {
  const data = await extractionService.readExtractionFile(
    Number(req.params.id),
    requireUserId(req),
    req.file,
  );
  res.status(200).json({ message: "Đọc tệp thành công", data });
}

export async function createExtraction(req: Request, res: Response) {
  const data = await extractionService.createExtraction(
    Number(req.params.id),
    requireUserId(req),
    req.validated,
  );
  res.status(202).json({ message: "Đã nhận biên bản", data });
}

export async function getCurrentExtraction(req: Request, res: Response) {
  const data = await extractionService.getCurrentExtraction(
    Number(req.params.id),
    requireUserId(req),
  );
  res.status(200).json({ message: "Lấy lượt trích xuất thành công", data });
}

export async function submitExtraction(req: Request, res: Response) {
  const data = await extractionService.submitExtraction(
    Number(req.params.id),
    requireUserId(req),
    Number(req.params.extractionId),
    req.validated,
  );
  res.status(201).json({ message: "Gửi đề xuất thành công", data });
}

export async function discardExtraction(req: Request, res: Response) {
  await extractionService.discardExtraction(
    Number(req.params.id),
    requireUserId(req),
    Number(req.params.extractionId),
  );
  res.status(200).json({ message: "Đã hủy lượt trích xuất" });
}
