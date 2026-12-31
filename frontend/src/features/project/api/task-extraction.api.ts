import { axiosClient } from "@/lib/axios";
import type { ApiResponse } from "@/types/api.type";
import type { TaskExtraction } from "@/features/project/types/task-extraction.type";
import type { SaveTaskProposalPayload } from "@/features/project/types/task-proposal.type";

export const taskExtractionApi = {
  readFile(projectId: number, file: File) {
    const body = new FormData();
    body.append("file", file);
    return axiosClient.post<ApiResponse<{ text: string }>>(
      `/projects/${projectId}/task-extractions/read-file`,
      body,
    );
  },

  create(
    projectId: number,
    payload: { sourceText: string; meetingDate: string },
  ) {
    return axiosClient.post<ApiResponse<TaskExtraction>>(
      `/projects/${projectId}/task-extractions`,
      payload,
    );
  },

  getCurrent(projectId: number) {
    return axiosClient.get<ApiResponse<TaskExtraction | null>>(
      `/projects/${projectId}/task-extractions/current`,
    );
  },

  submit(
    projectId: number,
    extractionId: number,
    items: SaveTaskProposalPayload[],
  ) {
    return axiosClient.post<ApiResponse<{ count: number }>>(
      `/projects/${projectId}/task-extractions/${extractionId}/submit`,
      { items },
    );
  },

  discard(projectId: number, extractionId: number) {
    return axiosClient.delete<ApiResponse<null>>(
      `/projects/${projectId}/task-extractions/${extractionId}`,
    );
  },
};
