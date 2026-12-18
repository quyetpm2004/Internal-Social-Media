import { axiosClient } from "@/lib/axios";
import type { ApiResponse } from "@/types/api.type";
import type {
  MyTaskListResponse,
  MyTaskQuery,
  TaskLookupQuery,
  TaskLookupResponse,
} from "@/features/work/types/work.type";

export const workApi = {
  getMyTasks(params: MyTaskQuery) {
    return axiosClient.get<ApiResponse<MyTaskListResponse>>("/work/my-tasks", {
      params: {
        scope: params.scope,
        ...(params.q ? { q: params.q } : {}),
        ...(params.projectId ? { projectId: params.projectId } : {}),
        ...(params.role ? { role: params.role } : {}),
        ...(params.due ? { due: params.due } : {}),
      },
    });
  },

  lookupTasks(params: TaskLookupQuery) {
    return axiosClient.get<ApiResponse<TaskLookupResponse>>("/work/tasks", {
      params: {
        metric: params.metric,
        period: params.period,
        page: params.page,
        limit: params.limit,
        ...(params.q ? { q: params.q } : {}),
        ...(params.assignee ? { assignee: params.assignee } : {}),
        ...(params.from ? { from: params.from } : {}),
        ...(params.to ? { to: params.to } : {}),
        ...(params.departmentId ? { departmentId: params.departmentId } : {}),
      },
    });
  },
};
