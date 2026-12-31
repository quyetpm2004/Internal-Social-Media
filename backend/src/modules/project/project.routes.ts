import { authMiddleware } from "@/shared/middlewares/auth.middleware";
import { requirePermission } from "@/shared/middlewares/role.middleware";
import { Router } from "express";
import * as projectController from "@/modules/project/project.controller";
import * as taskProposalController from "@/modules/project/task-proposal.controller";
import * as workloadController from "@/modules/workload/workload.controller";
import { workloadWeekQuerySchema } from "@/modules/workload/workload.schema";
import { asyncHandler } from "@/shared/middlewares/async-handler.middleware";
import {
  validateBody,
  validateParams,
  validateQuery,
} from "@/shared/middlewares/validate.middleware";
import {
  addProjectMemberSchema,
  approvalRuleIdParamsSchema,
  createProjectApprovalRuleSchema,
  createProjectRoleCatalogSchema,
  createProjectSchema,
  createProjectTaskTypeSchema,
  createProjectWorkflowSchema,
  createProjectWorkflowStatusSchema,
  createProjectWorkflowTransitionSchema,
  createProjectTaskSchema,
  getProjectListSchema,
  saveTaskDependencySchema,
  taskDependencyParamsSchema,
  projectOverviewQuerySchema,
  projectScheduleQuerySchema,
  memberCandidateQuerySchema,
  projectIdParamsSchema,
  projectMemberListQuerySchema,
  projectMemberUserParamsSchema,
  projectRoleParamsSchema,
  projectTaskListQuerySchema,
  projectTaskParamsSchema,
  projectTaskTypeParamsSchema,
  reassignProjectManagerSchema,
  rejectProjectTaskSchema,
  reorderProjectWorkflowStatusesSchema,
  createProjectTaskCommentSchema,
  projectMilestoneParamsSchema,
  projectPhaseParamsSchema,
  saveProjectMilestoneSchema,
  saveProjectPhaseSchema,
  saveProjectTaskSchema,
  updateProjectTaskStatusSchema,
  statusIdParamsSchema,
  transitionIdParamsSchema,
  updateProjectApprovalRuleSchema,
  updateProjectMemberRolesSchema,
  updateProjectRoleCatalogSchema,
  updateProjectSchema,
  updateProjectTaskTypeSchema,
  updateProjectWorkflowSchema,
  updateProjectWorkflowStatusSchema,
  updateProjectWorkflowTransitionSchema,
  workflowIdParamsSchema,
} from "@/modules/project/project.schema";
import {
  approveTaskProposalSchema,
  rejectTaskProposalSchema,
  saveTaskProposalSchema,
  taskProposalListQuerySchema,
  taskProposalParamsSchema,
} from "@/modules/project/task-proposal.schema";
import { extractionUpload } from "@/modules/project/extraction/extraction-upload.middleware";
import * as taskExtractionController from "@/modules/project/extraction/task-extraction.controller";
import {
  createTaskExtractionSchema,
  submitTaskExtractionSchema,
  taskExtractionParamsSchema,
} from "@/modules/project/extraction/task-extraction.schema";

const router = Router();

router.use(authMiddleware);

router.get(
  "/template-options",
  asyncHandler(projectController.getTemplateOptions),
);

router.get(
  "/manager-candidates",
  requirePermission("project.create"),
  validateQuery(memberCandidateQuerySchema),
  asyncHandler(projectController.searchProjectManagerCandidates),
);

router.post(
  "/",
  requirePermission("project.create"),
  validateBody(createProjectSchema),
  asyncHandler(projectController.createProjectFromTemplate),
);

router.get(
  "/",
  validateQuery(getProjectListSchema),
  asyncHandler(projectController.getProjectList),
);

router.get(
  "/:id",
  validateParams(projectIdParamsSchema),
  asyncHandler(projectController.getProject),
);

router.get(
  "/:id/workload",
  validateParams(projectIdParamsSchema),
  validateQuery(workloadWeekQuerySchema),
  asyncHandler(workloadController.getProjectWorkload),
);

router.get(
  "/:id/overview",
  validateParams(projectIdParamsSchema),
  validateQuery(projectOverviewQuerySchema),
  asyncHandler(projectController.getProjectOverview),
);

router.get(
  "/:id/schedule",
  validateParams(projectIdParamsSchema),
  validateQuery(projectScheduleQuerySchema),
  asyncHandler(projectController.getProjectSchedule),
);

router.patch(
  "/:id",
  validateParams(projectIdParamsSchema),
  validateBody(updateProjectSchema),
  asyncHandler(projectController.updateProject),
);

router.put(
  "/:id/manager",
  validateParams(projectIdParamsSchema),
  validateBody(reassignProjectManagerSchema),
  asyncHandler(projectController.reassignProjectManager),
);

router.get(
  "/:id/members/candidates",
  validateParams(projectIdParamsSchema),
  validateQuery(memberCandidateQuerySchema),
  asyncHandler(projectController.searchMemberCandidates),
);

router.get(
  "/:id/members",
  validateParams(projectIdParamsSchema),
  validateQuery(projectMemberListQuerySchema),
  asyncHandler(projectController.getProjectMembers),
);

router.post(
  "/:id/members",
  validateParams(projectIdParamsSchema),
  validateBody(addProjectMemberSchema),
  asyncHandler(projectController.addProjectMember),
);

router.patch(
  "/:id/members/:userId/roles",
  validateParams(projectMemberUserParamsSchema),
  validateBody(updateProjectMemberRolesSchema),
  asyncHandler(projectController.updateProjectMemberRoles),
);

router.delete(
  "/:id/members/:userId",
  validateParams(projectMemberUserParamsSchema),
  asyncHandler(projectController.removeProjectMember),
);

router.post(
  "/:id/roles",
  validateParams(projectIdParamsSchema),
  validateBody(createProjectRoleCatalogSchema),
  asyncHandler(projectController.createProjectRole),
);

router.patch(
  "/:id/roles/:roleId",
  validateParams(projectRoleParamsSchema),
  validateBody(updateProjectRoleCatalogSchema),
  asyncHandler(projectController.updateProjectRole),
);

router.delete(
  "/:id/roles/:roleId",
  validateParams(projectRoleParamsSchema),
  asyncHandler(projectController.deleteProjectRole),
);

router.post(
  "/:id/task-types",
  validateParams(projectIdParamsSchema),
  validateBody(createProjectTaskTypeSchema),
  asyncHandler(projectController.createProjectTaskType),
);

router.patch(
  "/:id/task-types/:taskTypeId",
  validateParams(projectTaskTypeParamsSchema),
  validateBody(updateProjectTaskTypeSchema),
  asyncHandler(projectController.updateProjectTaskType),
);

router.delete(
  "/:id/task-types/:taskTypeId",
  validateParams(projectTaskTypeParamsSchema),
  asyncHandler(projectController.deleteProjectTaskType),
);

router.get(
  "/:id/workflows",
  validateParams(projectIdParamsSchema),
  asyncHandler(projectController.getProjectWorkflows),
);

router.post(
  "/:id/workflows",
  validateParams(projectIdParamsSchema),
  validateBody(createProjectWorkflowSchema),
  asyncHandler(projectController.createProjectWorkflow),
);

router.patch(
  "/:id/workflows/:workflowId",
  validateParams(workflowIdParamsSchema),
  validateBody(updateProjectWorkflowSchema),
  asyncHandler(projectController.updateProjectWorkflow),
);

router.delete(
  "/:id/workflows/:workflowId",
  validateParams(workflowIdParamsSchema),
  asyncHandler(projectController.deleteProjectWorkflow),
);

router.post(
  "/:id/workflows/:workflowId/statuses",
  validateParams(workflowIdParamsSchema),
  validateBody(createProjectWorkflowStatusSchema),
  asyncHandler(projectController.createProjectWorkflowStatus),
);

router.patch(
  "/:id/workflows/:workflowId/statuses/reorder",
  validateParams(workflowIdParamsSchema),
  validateBody(reorderProjectWorkflowStatusesSchema),
  asyncHandler(projectController.reorderProjectWorkflowStatuses),
);

router.patch(
  "/:id/workflows/:workflowId/statuses/:statusId",
  validateParams(statusIdParamsSchema),
  validateBody(updateProjectWorkflowStatusSchema),
  asyncHandler(projectController.updateProjectWorkflowStatus),
);

router.delete(
  "/:id/workflows/:workflowId/statuses/:statusId",
  validateParams(statusIdParamsSchema),
  asyncHandler(projectController.deleteProjectWorkflowStatus),
);

router.post(
  "/:id/workflows/:workflowId/transitions",
  validateParams(workflowIdParamsSchema),
  validateBody(createProjectWorkflowTransitionSchema),
  asyncHandler(projectController.createProjectWorkflowTransition),
);

router.patch(
  "/:id/workflows/:workflowId/transitions/:transitionId",
  validateParams(transitionIdParamsSchema),
  validateBody(updateProjectWorkflowTransitionSchema),
  asyncHandler(projectController.updateProjectWorkflowTransition),
);

router.delete(
  "/:id/workflows/:workflowId/transitions/:transitionId",
  validateParams(transitionIdParamsSchema),
  asyncHandler(projectController.deleteProjectWorkflowTransition),
);

router.post(
  "/:id/workflows/:workflowId/transitions/:transitionId/approval-rules",
  validateParams(transitionIdParamsSchema),
  validateBody(createProjectApprovalRuleSchema),
  asyncHandler(projectController.createProjectApprovalRule),
);

router.patch(
  "/:id/workflows/:workflowId/transitions/:transitionId/approval-rules/:ruleId",
  validateParams(approvalRuleIdParamsSchema),
  validateBody(updateProjectApprovalRuleSchema),
  asyncHandler(projectController.updateProjectApprovalRule),
);

router.delete(
  "/:id/workflows/:workflowId/transitions/:transitionId/approval-rules/:ruleId",
  validateParams(approvalRuleIdParamsSchema),
  asyncHandler(projectController.deleteProjectApprovalRule),
);

router.get(
  "/:id/phases",
  validateParams(projectIdParamsSchema),
  asyncHandler(projectController.getProjectPhases),
);

router.get(
  "/:id/planning-tasks",
  validateParams(projectIdParamsSchema),
  asyncHandler(projectController.getPlanningTasks),
);

router.post(
  "/:id/phases",
  validateParams(projectIdParamsSchema),
  validateBody(saveProjectPhaseSchema),
  asyncHandler(projectController.createProjectPhase),
);

router.patch(
  "/:id/phases/:phaseId",
  validateParams(projectPhaseParamsSchema),
  validateBody(saveProjectPhaseSchema),
  asyncHandler(projectController.updateProjectPhase),
);

router.delete(
  "/:id/phases/:phaseId",
  validateParams(projectPhaseParamsSchema),
  asyncHandler(projectController.deleteProjectPhase),
);

router.get(
  "/:id/milestones",
  validateParams(projectIdParamsSchema),
  asyncHandler(projectController.getProjectMilestones),
);

router.post(
  "/:id/milestones",
  validateParams(projectIdParamsSchema),
  validateBody(saveProjectMilestoneSchema),
  asyncHandler(projectController.createProjectMilestone),
);

router.patch(
  "/:id/milestones/:milestoneId",
  validateParams(projectMilestoneParamsSchema),
  validateBody(saveProjectMilestoneSchema),
  asyncHandler(projectController.updateProjectMilestone),
);

router.delete(
  "/:id/milestones/:milestoneId",
  validateParams(projectMilestoneParamsSchema),
  asyncHandler(projectController.deleteProjectMilestone),
);

router.get(
  "/:id/tasks",
  validateParams(projectIdParamsSchema),
  validateQuery(projectTaskListQuerySchema),
  asyncHandler(projectController.getProjectTasks),
);

router.post(
  "/:id/tasks",
  validateParams(projectIdParamsSchema),
  validateBody(createProjectTaskSchema),
  asyncHandler(projectController.createProjectTask),
);

router.get(
  "/:id/tasks/:taskId",
  validateParams(projectTaskParamsSchema),
  asyncHandler(projectController.getProjectTask),
);

router.get(
  "/:id/tasks/:taskId/attachments",
  validateParams(projectTaskParamsSchema),
  asyncHandler(projectController.getProjectTaskAttachments),
);

router.get(
  "/:id/tasks/:taskId/comments",
  validateParams(projectTaskParamsSchema),
  asyncHandler(projectController.getProjectTaskComments),
);

router.post(
  "/:id/tasks/:taskId/comments",
  validateParams(projectTaskParamsSchema),
  validateBody(createProjectTaskCommentSchema),
  asyncHandler(projectController.createProjectTaskComment),
);

router.patch(
  "/:id/tasks/:taskId/status",
  validateParams(projectTaskParamsSchema),
  validateBody(updateProjectTaskStatusSchema),
  asyncHandler(projectController.updateProjectTaskStatus),
);

router.post(
  "/:id/tasks/:taskId/reject",
  validateParams(projectTaskParamsSchema),
  validateBody(rejectProjectTaskSchema),
  asyncHandler(projectController.rejectProjectTask),
);

router.get(
  "/:id/tasks/:taskId/dependencies",
  validateParams(projectTaskParamsSchema),
  asyncHandler(projectController.getTaskDependencies),
);

router.post(
  "/:id/tasks/:taskId/dependencies",
  validateParams(projectTaskParamsSchema),
  validateBody(saveTaskDependencySchema),
  asyncHandler(projectController.createTaskDependency),
);

router.patch(
  "/:id/tasks/:taskId/dependencies/:dependencyId",
  validateParams(taskDependencyParamsSchema),
  validateBody(saveTaskDependencySchema),
  asyncHandler(projectController.updateTaskDependency),
);

router.delete(
  "/:id/tasks/:taskId/dependencies/:dependencyId",
  validateParams(taskDependencyParamsSchema),
  asyncHandler(projectController.deleteTaskDependency),
);

router.patch(
  "/:id/tasks/:taskId",
  validateParams(projectTaskParamsSchema),
  validateBody(saveProjectTaskSchema),
  asyncHandler(projectController.updateProjectTask),
);

router.delete(
  "/:id/tasks/:taskId",
  validateParams(projectTaskParamsSchema),
  asyncHandler(projectController.deleteProjectTask),
);

router.get(
  "/:id/task-proposals",
  validateParams(projectIdParamsSchema),
  validateQuery(taskProposalListQuerySchema),
  asyncHandler(taskProposalController.listTaskProposals),
);

router.post(
  "/:id/task-proposals",
  validateParams(projectIdParamsSchema),
  validateBody(saveTaskProposalSchema),
  asyncHandler(taskProposalController.createTaskProposal),
);

router.get(
  "/:id/task-proposals/:proposalId",
  validateParams(taskProposalParamsSchema),
  asyncHandler(taskProposalController.getTaskProposal),
);

router.patch(
  "/:id/task-proposals/:proposalId",
  validateParams(taskProposalParamsSchema),
  validateBody(saveTaskProposalSchema),
  asyncHandler(taskProposalController.updateTaskProposal),
);

router.post(
  "/:id/task-proposals/:proposalId/approve",
  validateParams(taskProposalParamsSchema),
  validateBody(approveTaskProposalSchema),
  asyncHandler(taskProposalController.approveTaskProposal),
);

router.post(
  "/:id/task-proposals/:proposalId/reject",
  validateParams(taskProposalParamsSchema),
  validateBody(rejectTaskProposalSchema),
  asyncHandler(taskProposalController.rejectTaskProposal),
);

router.delete(
  "/:id/task-proposals/:proposalId",
  validateParams(taskProposalParamsSchema),
  asyncHandler(taskProposalController.withdrawTaskProposal),
);

router.post(
  "/:id/task-extractions/read-file",
  validateParams(projectIdParamsSchema),
  extractionUpload,
  asyncHandler(taskExtractionController.readExtractionFile),
);

router.post(
  "/:id/task-extractions",
  validateParams(projectIdParamsSchema),
  validateBody(createTaskExtractionSchema),
  asyncHandler(taskExtractionController.createExtraction),
);

router.get(
  "/:id/task-extractions/current",
  validateParams(projectIdParamsSchema),
  asyncHandler(taskExtractionController.getCurrentExtraction),
);

router.post(
  "/:id/task-extractions/:extractionId/submit",
  validateParams(taskExtractionParamsSchema),
  validateBody(submitTaskExtractionSchema),
  asyncHandler(taskExtractionController.submitExtraction),
);

router.delete(
  "/:id/task-extractions/:extractionId",
  validateParams(taskExtractionParamsSchema),
  asyncHandler(taskExtractionController.discardExtraction),
);

router.get(
  "/:id/tasks/:taskId/history",
  validateParams(projectTaskParamsSchema),
  asyncHandler(projectController.getProjectTaskHistory),
);

export default router;
