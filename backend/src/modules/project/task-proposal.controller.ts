import { Request, Response } from "express";
import * as taskProposalService from "@/modules/project/services/task-proposal.service";
import { AppError } from "@/shared/errors/app-error";

function requireUserId(req: Request) {
  const userId = req.user?.id;
  if (!userId) {
    throw new AppError(401, "Bạn chưa đăng nhập");
  }
  return userId;
}

export async function createTaskProposal(req: Request, res: Response) {
  const data = await taskProposalService.createTaskProposal(
    Number(req.params.id),
    requireUserId(req),
    req.validated,
  );
  res.status(201).json({ message: "Gửi đề xuất thành công", data });
}

export async function listTaskProposals(req: Request, res: Response) {
  const data = await taskProposalService.listTaskProposals(
    Number(req.params.id),
    requireUserId(req),
    req.validated,
  );
  res.status(200).json({ message: "Lấy danh sách đề xuất thành công", data });
}

export async function getTaskProposal(req: Request, res: Response) {
  const data = await taskProposalService.getTaskProposal(
    Number(req.params.id),
    Number(req.params.proposalId),
    requireUserId(req),
  );
  res.status(200).json({ message: "Lấy đề xuất thành công", data });
}

export async function updateTaskProposal(req: Request, res: Response) {
  const data = await taskProposalService.updateTaskProposal(
    Number(req.params.id),
    Number(req.params.proposalId),
    requireUserId(req),
    req.validated,
  );
  res.status(200).json({ message: "Cập nhật đề xuất thành công", data });
}

export async function withdrawTaskProposal(req: Request, res: Response) {
  await taskProposalService.withdrawTaskProposal(
    Number(req.params.id),
    Number(req.params.proposalId),
    requireUserId(req),
  );
  res.status(200).json({ message: "Rút đề xuất thành công" });
}

export async function approveTaskProposal(req: Request, res: Response) {
  const data = await taskProposalService.approveTaskProposal(
    Number(req.params.id),
    Number(req.params.proposalId),
    requireUserId(req),
    req.validated,
  );
  res.status(201).json({ message: "Duyệt đề xuất thành công", data });
}

export async function rejectTaskProposal(req: Request, res: Response) {
  await taskProposalService.rejectTaskProposal(
    Number(req.params.id),
    Number(req.params.proposalId),
    requireUserId(req),
    req.validated,
  );
  res.status(200).json({ message: "Từ chối đề xuất thành công" });
}
