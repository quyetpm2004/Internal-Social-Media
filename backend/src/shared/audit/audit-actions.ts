export const AUDIT_ACTIONS = {
  AUTH_LOGIN: "auth.login",
  AUTH_LOGIN_FAILED: "auth.login_failed",
  AUTH_LOGOUT: "auth.logout",
  AUTH_PASSWORD_CHANGED: "auth.password_changed",
  AUTH_PASSWORD_RESET_REQUESTED: "auth.password_reset_requested",
  AUTH_PASSWORD_RESET: "auth.password_reset",

  TASK_CREATED: "task.created",
  TASK_UPDATED: "task.updated",
  TASK_STATUS_CHANGED: "task.status_changed",
  TASK_ASSIGNED: "task.assigned",
  TASK_DELETED: "task.deleted",
  TASK_COMMENTED: "task.commented",
  TASK_DEPENDENCY_ADDED: "task.dependency_added",
  TASK_DEPENDENCY_REMOVED: "task.dependency_removed",

  TASK_PROPOSAL_CREATED: "task_proposal.created",
  TASK_PROPOSAL_APPROVED: "task_proposal.approved",
  TASK_PROPOSAL_REJECTED: "task_proposal.rejected",

  ADMIN_USER_ROLE_CHANGED: "admin.user_role_changed",
  ADMIN_USER_STATUS_CHANGED: "admin.user_status_changed",

  PROJECT_MEMBER_ADDED: "project.member_added",
  PROJECT_MEMBER_REMOVED: "project.member_removed",
  PROJECT_MEMBER_ROLE_CHANGED: "project.member_role_changed",

  AUTH_REGISTERED: "auth.registered",
  AUTH_SESSION_REVOKED: "auth.session_revoked",

  TASK_DEPENDENCY_UPDATED: "task.dependency_updated",

  ADMIN_POST_REVIEWED: "admin.post_reviewed",
  ADMIN_POST_DELETED: "admin.post_deleted",
  ADMIN_COMMENT_MODERATED: "admin.comment_moderated",
  ADMIN_GROUP_DELETED: "admin.group_deleted",

  DEPARTMENT_MANAGER_APPOINTED: "department.manager_appointed",
  DEPARTMENT_MANAGER_DISMISSED: "department.manager_dismissed",
  DEPARTMENT_MEMBER_ADDED: "department.member_added",
  DEPARTMENT_MEMBER_UPDATED: "department.member_updated",
  DEPARTMENT_MEMBER_REMOVED: "department.member_removed",
  DEPARTMENT_MEMBER_TRANSFERRED: "department.member_transferred",

  PROJECT_CREATED: "project.created",
  PROJECT_UPDATED: "project.updated",
  PROJECT_MANAGER_REASSIGNED: "project.manager_reassigned",

  CONFIG_CREATED: "config.created",
  CONFIG_UPDATED: "config.updated",
  CONFIG_DELETED: "config.deleted",
} as const;

export type AuditAction = (typeof AUDIT_ACTIONS)[keyof typeof AUDIT_ACTIONS];
