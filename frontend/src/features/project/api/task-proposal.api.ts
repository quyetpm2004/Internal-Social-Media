import { axiosClient } from "@/lib/axios";
import type { ApiResponse } from "@/types/api.type";
import type { TaskDetail } from "@/features/project/types/task.type";
import type {
  ApproveTaskProposalPayload,
  SaveTaskProposalPayload,
  TaskProposal,
  TaskProposalStatus,
} from "@/features/project/types/task-proposal.type";

export const taskProposalApi = {
  list(projectId: number, status?: TaskProposalStatus) {
    return axiosClient.get<ApiResponse<TaskProposal[]>>(
      `/projects/${projectId}/task-proposals`,
      { params: { status } },
    );
  },

  get(projectId: number, proposalId: number) {
    return axiosClient.get<ApiResponse<TaskProposal>>(
      `/projects/${projectId}/task-proposals/${proposalId}`,
    );
  },

  create(projectId: number, payload: SaveTaskProposalPayload) {
    return axiosClient.post<ApiResponse<TaskProposal>>(
      `/projects/${projectId}/task-proposals`,
      payload,
    );
  },

  update(
    projectId: number,
    proposalId: number,
    payload: SaveTaskProposalPayload,
  ) {
    return axiosClient.patch<ApiResponse<TaskProposal>>(
      `/projects/${projectId}/task-proposals/${proposalId}`,
      payload,
    );
  },

  withdraw(projectId: number, proposalId: number) {
    return axiosClient.delete<ApiResponse<null>>(
      `/projects/${projectId}/task-proposals/${proposalId}`,
    );
  },

  approve(
    projectId: number,
    proposalId: number,
    payload: ApproveTaskProposalPayload,
  ) {
    return axiosClient.post<ApiResponse<TaskDetail>>(
      `/projects/${projectId}/task-proposals/${proposalId}/approve`,
      payload,
    );
  },

  reject(projectId: number, proposalId: number, reason: string) {
    return axiosClient.post<ApiResponse<null>>(
      `/projects/${projectId}/task-proposals/${proposalId}/reject`,
      { reason },
    );
  },
};
