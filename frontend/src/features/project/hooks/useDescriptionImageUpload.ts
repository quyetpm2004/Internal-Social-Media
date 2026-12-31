import { useTranslation } from "react-i18next";
import {
  TaskUploadError,
  uploadTaskFiles,
} from "@/features/project/utils/upload-task-file";
import { getApiErrorMessages } from "@/features/project-template/utils/api-error";

export function useDescriptionImageUpload() {
  const { t } = useTranslation();

  return async (file: File) => {
    try {
      const [uploaded] = await uploadTaskFiles([file], "description");
      if (!uploaded?.fileUrl || !uploaded.fileKey) {
        throw new TaskUploadError("failed");
      }
      return {
        src: uploaded.fileUrl,
        fileKey: uploaded.fileKey,
        alt: uploaded.fileName,
      };
    } catch (error) {
      const message =
        error instanceof TaskUploadError
          ? t(`pages.projects.tasks.upload.${error.code}`, { max: error.maxMb })
          : getApiErrorMessages(error)[0] ||
            t("pages.projects.tasks.upload.failed");
      throw new Error(message);
    }
  };
}
