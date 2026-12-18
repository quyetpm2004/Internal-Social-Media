import type { AppNotification } from "@/features/notification/types/notification.type";
import { type ReactNode } from "react";
import type { TFunction } from "i18next";
import { taskLookupPath } from "@/features/work/utils/task-lookup";

const getReactionLabel = (t: TFunction, type: string) =>
  t(`pages.notifications.reactions.${type.toLowerCase()}`, {
    defaultValue: t("pages.notifications.reactions.like"),
  });

const getGroupMemberRoleLabel = (t: TFunction, role: string) =>
  t(`pages.notifications.roles.${role.toLowerCase()}`, {
    defaultValue: t("pages.notifications.roles.member"),
  });

const numberOf = (value: unknown) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
};

const getTaskLink = (notification: AppNotification, role?: string) => {
  const taskId = numberOf(notification.metadata?.taskId);
  const projectId = numberOf(notification.metadata?.projectId);
  const departmentId = numberOf(notification.metadata?.departmentId);
  if (!taskId) return "/work/mine";
  if (projectId) return `/projects/${projectId}?tab=tasks&task=${taskId}`;
  if (role === "DIRECTOR" && departmentId) {
    return `/work/departments/${departmentId}/tasks?task=${taskId}`;
  }
  if (role === "MANAGER") return `/work/department/tasks?task=${taskId}`;
  return `/work/my-department/tasks?task=${taskId}`;
};

export const getNotificationLink = (
  notification: AppNotification,
  role?: string,
): string => {
  if (
    notification.type === "TASK_DUE_SOON" ||
    notification.type === "TASK_OVERDUE"
  ) {
    return getTaskLink(notification, role);
  }

  if (notification.type === "TASK_OVERDUE_DIGEST") {
    const departmentId = numberOf(notification.metadata?.departmentId);
    return taskLookupPath("overdue", {
      departmentId: departmentId ?? undefined,
    });
  }

  if (notification.type === "MESSAGE_MENTION") {
    const conversationId = notification.metadata?.conversationId;
    if (conversationId) {
      return `/messages/${conversationId}`;
    }
  }

  if (notification.postId) {
    if (notification.groupId) {
      return `/groups/${notification.groupId}/posts/${notification.postId}`;
    }
    return `/news-feed/${notification.postId}`;
  }
  if (notification.groupId) {
    return `/groups/${notification.groupId}`;
  }
  return "/news-feed";
};

export const getNotificationMessage = (
  notification: AppNotification,
  t: TFunction,
): ReactNode => {
  const actorName =
    notification.actor?.fullName ?? t("pages.notifications.someone");
  const groupName = notification.group?.groupName;

  switch (notification.type) {
    case "POST_APPROVED":
      return groupName ? (
        <>
          {t("pages.notifications.postApprovedInGroup")}{" "}
          <strong>{groupName}</strong>
        </>
      ) : (
        <>{t("pages.notifications.postApproved")}</>
      );

    case "POST_REJECTED":
      return groupName ? (
        <>
          {t("pages.notifications.postRejectedInGroup")}{" "}
          <strong>{groupName}</strong>
        </>
      ) : (
        <>{t("pages.notifications.postRejected")}</>
      );

    case "POST_PINNED":
      return (
        <>
          <strong>{actorName}</strong> {t("pages.notifications.postPinned")}
        </>
      );

    case "POST_UNPINNED":
      return (
        <>
          <strong>{actorName}</strong> {t("pages.notifications.postUnpinned")}
        </>
      );

    case "POST_REACTION": {
      const reactionType = String(
        notification.metadata?.reactionType ?? "LIKE",
      );
      const label = getReactionLabel(t, reactionType);

      return (
        <>
          <strong>{actorName}</strong>{" "}
          {t("pages.notifications.postReactionPrefix")} <strong>{label}</strong>{" "}
          {t("pages.notifications.postReactionSuffix")}
        </>
      );
    }

    case "POST_COMMENT":
      return (
        <>
          <strong>{actorName}</strong> {t("pages.notifications.postComment")}
        </>
      );

    case "COMMENT_REPLY":
      return (
        <>
          <strong>{actorName}</strong> {t("pages.notifications.commentReply")}
        </>
      );

    case "COMMENT_REACTION": {
      const reactionType = String(
        notification.metadata?.reactionType ?? "LIKE",
      );
      const label = getReactionLabel(t, reactionType);
      return (
        <>
          <strong>{actorName}</strong>{" "}
          {t("pages.notifications.commentReactionPrefix")}{" "}
          <strong>{label}</strong>{" "}
          {t("pages.notifications.commentReactionSuffix")}
        </>
      );
    }

    case "POST_MENTION":
      return (
        <>
          <strong>{actorName}</strong> {t("pages.notifications.postMention")}
        </>
      );

    case "COMMENT_MENTION":
      return (
        <>
          <strong>{actorName}</strong> {t("pages.notifications.commentMention")}
        </>
      );

    case "MESSAGE_MENTION":
      return (
        <>
          <strong>{actorName}</strong> {t("pages.notifications.messageMention")}
        </>
      );

    case "GROUP_MEMBER_ADDED":
      return (
        <>
          <strong>{actorName}</strong>{" "}
          {t("pages.notifications.groupMemberAdded")}{" "}
          <strong>{groupName}</strong>
        </>
      );

    case "GROUP_MEMBER_ROLE_CHANGED": {
      const newRole = String(notification.metadata?.newRole ?? "MEMBER");

      return (
        <>
          <strong>{actorName}</strong>{" "}
          {t("pages.notifications.groupRoleChangedPrefix")}{" "}
          <strong>{groupName}</strong>{" "}
          {t("pages.notifications.groupRoleChangedSuffix")}{" "}
          <strong>{getGroupMemberRoleLabel(t, newRole)}</strong>
        </>
      );
    }

    case "GROUP_MEMBER_STATUS_CHANGED":
      return (
        <>
          <strong>{actorName}</strong>{" "}
          {t("pages.notifications.groupMemberAdded")}{" "}
          <strong>{groupName}</strong>
        </>
      );

    case "GROUP_MEMBER_KICKED":
      return (
        <>
          <strong>{actorName}</strong>{" "}
          {t("pages.notifications.groupMemberKicked")}{" "}
          <strong>{groupName}</strong>
        </>
      );

    case "GROUP_MEMBER_REJECTED":
      return (
        <>
          <strong>{actorName}</strong>{" "}
          {t("pages.notifications.groupMemberRejected")}{" "}
          <strong>{groupName}</strong>
        </>
      );

    case "TASK_DUE_SOON":
      return (
        <>
          {t("pages.notifications.taskDueSoonPrefix")}{" "}
          <strong>{String(notification.metadata?.taskTitle ?? "")}</strong>{" "}
          {t("pages.notifications.taskDueSoonSuffix")}
        </>
      );

    case "TASK_OVERDUE": {
      const title = String(notification.metadata?.taskTitle ?? "");
      const days = t("pages.notifications.taskOverdueDays", {
        count: Number(notification.metadata?.lateDays ?? 1),
      });
      const names = Array.isArray(notification.metadata?.assigneeNames)
        ? (notification.metadata.assigneeNames as unknown[]).map(String)
        : [];

      if (notification.metadata?.recipientRole === "REPORTER") {
        return (
          <>
            {t("pages.notifications.taskOverduePrefix")}{" "}
            <strong>{title}</strong>{" "}
            {names.length > 0 ? (
              <>
                {t("pages.notifications.taskOverdueReporterTo")}{" "}
                <strong>{names.join(", ")}</strong>{" "}
              </>
            ) : (
              <>{t("pages.notifications.taskOverdueReporterSelf")} </>
            )}
            {t("pages.notifications.taskOverdueLate")} <strong>{days}</strong>.
          </>
        );
      }

      return (
        <>
          {t("pages.notifications.taskOverduePrefix")} <strong>{title}</strong>{" "}
          {t("pages.notifications.taskOverdueMine")} <strong>{days}</strong>.{" "}
          {t("pages.notifications.taskOverdueSuffix")}
        </>
      );
    }

    case "TASK_OVERDUE_DIGEST": {
      const newCount = Number(notification.metadata?.newCount ?? 0);
      const total = Number(notification.metadata?.totalCount ?? 0);

      if (notification.metadata?.scope === "ORGANIZATION") {
        const breakdown = Array.isArray(notification.metadata?.statistic)
          ? (notification.metadata.statistic as unknown[])
              .map((item) => {
                const stat = (item ?? {}) as Record<string, unknown>;
                return `${String(stat.departmentName ?? "")} ${Number(stat.count ?? 0)}`;
              })
              .join(", ")
          : "";

        return (
          <>
            {t("pages.notifications.taskOrgDigestPrefix")}{" "}
            <strong>
              {t("pages.notifications.taskDigestCount", { count: newCount })}
            </strong>{" "}
            {t("pages.notifications.taskOrgDigestNew")}
            {breakdown && <> ({breakdown})</>}
            {" – "}
            {t("pages.notifications.taskOrgDigestTotal", { total })}
          </>
        );
      }

      return (
        <>
          {t("pages.notifications.taskDigestPrefix")}{" "}
          <strong>{String(notification.metadata?.departmentName ?? "")}</strong>{" "}
          {t("pages.notifications.taskDigestHas")}{" "}
          <strong>
            {t("pages.notifications.taskDigestCount", { count: newCount })}
          </strong>{" "}
          {t("pages.notifications.taskDigestSuffix", { total })}
        </>
      );
    }

    default:
      return <>{t("pages.notifications.newNotification")}</>;
  }
};
