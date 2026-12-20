import { axiosClient } from "@/lib/axios";
import type { ApiResponse } from "@/types/api.type";
import type {
  CreateHolidayPayload,
  CreateHolidayResult,
  HolidayYear,
} from "@/features/holiday/types/holiday.type";

export const holidayApi = {
  list(year: number) {
    return axiosClient.get<ApiResponse<HolidayYear>>("/holidays", {
      params: { year },
    });
  },

  create(payload: CreateHolidayPayload) {
    return axiosClient.post<ApiResponse<CreateHolidayResult>>(
      "/holidays",
      payload,
    );
  },

  remove(id: number) {
    return axiosClient.delete<ApiResponse<null>>(`/holidays/${id}`);
  },
};
