import type { AxiosError } from "axios";

export const getApiErrorMessage = (error: unknown, fallback: string): string =>
  (error as AxiosError<{ message?: string }>)?.response?.data?.message ||
  fallback;

export const getErrorMessage = (error: unknown, fallback: string): string => {
  const responseMessage = getApiErrorMessage(error, "");
  if (responseMessage) return responseMessage;
  if (error instanceof Error && error.message) return error.message;
  return fallback;
};
