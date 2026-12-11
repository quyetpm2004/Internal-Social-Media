import { axiosClient } from "@/lib/axios";
import type { ApiResponse } from "@/types/api.type";
import type { PeriodKey } from "@/features/work/types/org-overview.type";
import type {
  OrgDashboard,
  OrgDetail,
} from "@/features/work/types/org-overview.type";

export const orgOverviewApi = {
  getDashboard(period: PeriodKey) {
    return axiosClient.get<ApiResponse<OrgDashboard>>(
      "/kpi/organization/dashboard",
      { params: { period } },
    );
  },

  getDetail(period: PeriodKey) {
    return axiosClient.get<ApiResponse<OrgDetail>>("/kpi/organization/detail", {
      params: { period },
    });
  },
};
