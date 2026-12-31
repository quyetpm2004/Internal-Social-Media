import type { NextFunction, Request, Response } from "express";
import multer from "multer";
import { AppError } from "@/shared/errors/app-error";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
}).single("file");

export function extractionUpload(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  upload(req, res, (error: unknown) => {
    if (error instanceof multer.MulterError) {
      const tooLarge = error.code === "LIMIT_FILE_SIZE";
      return next(
        new AppError(
          tooLarge ? 413 : 400,
          tooLarge ? "Tệp tối đa 5 MB" : "Tệp tải lên không hợp lệ",
        ),
      );
    }
    next(error);
  });
}
