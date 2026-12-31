import { useEffect, useState } from "react";
import { projectApi } from "@/features/project/api/project.api";
import type {
  ProjectMemberItem,
  ProjectWorkflow,
  ProjectWorkflowRole,
  ProjectWorkflowTaskType,
} from "@/features/project/types/project.type";
import { toastApiError } from "@/features/project-template/utils/api-error";

type TaskContext = {
  projectId: number;
  workflows: ProjectWorkflow[];
  taskTypes: ProjectWorkflowTaskType[];
  roles: ProjectWorkflowRole[];
  members: ProjectMemberItem[];
  canManage: boolean;
  isMember: boolean;
  taskExtractionEnabled: boolean;
};

export function useProjectTaskContext(projectId: number) {
  const [context, setContext] = useState<TaskContext | null>(null);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const [workflowResponse, memberResponse] = await Promise.all([
          projectApi.getWorkflows(projectId),
          projectApi.getMembers(projectId, { limit: 50 }),
        ]);
        if (cancelled) return;
        const seen = new Set<number>();
        const members = memberResponse.data.members.filter((member) => {
          if (seen.has(member.userId)) return false;
          seen.add(member.userId);
          return true;
        });
        setContext({
          projectId,
          workflows: workflowResponse.data.workflows,
          taskTypes: workflowResponse.data.taskTypes ?? [],
          roles: workflowResponse.data.projectRoles,
          members,
          canManage: memberResponse.data.canManage,
          isMember: memberResponse.data.myRoles.length > 0,
          taskExtractionEnabled:
            workflowResponse.data.taskExtractionEnabled ?? false,
        });
      } catch (error) {
        if (!cancelled) toastApiError(error);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [projectId]);

  const ready = context !== null && context.projectId === projectId;
  return { context: ready ? context : null, loading: !ready };
}
