import { axiosClient } from "@/lib/axios";
import type { ApiResponse } from "@/types/api.type";
import type {
  DepartmentMemberWorkload,
  ProjectMemberWorkload,
  WorkloadWeek,
} from "@/features/workload/types/workload.type";

export const workloadApi = {
  getProjectWorkload(projectId: number, weekStart?: string) {
    return axiosClient.get<ApiResponse<WorkloadWeek<ProjectMemberWorkload>>>(
      `/projects/${projectId}/workload`,
      { params: { weekStart } },
    );
  },

  getDepartmentWorkload(weekStart?: string) {
    return axiosClient.get<ApiResponse<WorkloadWeek<DepartmentMemberWorkload>>>(
      "/departments/me/workload",
      { params: { weekStart } },
    );
  },
};
