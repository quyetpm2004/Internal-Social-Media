import { useEffect, useState } from "react";
import { ClipboardList, Eye, Users } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/features/auth/store/auth.store";
import { departmentMemberApi } from "@/features/department/api/department-member.api";
import { departmentTaskApi } from "@/features/department/api/department-task.api";
import DepartmentPageHeader from "@/features/department/components/DepartmentPageHeader";
import DepartmentTaskDetailView from "@/features/department/components/DepartmentTaskDetailView";
import type {
  DepartmentTaskDetail,
  DepartmentTaskItem,
  DepartmentTaskStatus,
} from "@/features/department/types/department-task.type";
import { toastApiError } from "@/features/project-template/utils/api-error";
import MemberAvatarCard from "@/features/work/components/overview/MemberAvatarCard";

type MyDepartmentPageProps = {
  view: "members" | "tasks";
};

// Employee chỉ nhận danh sách cơ bản (không có điểm KPI hay khối lượng việc của đồng nghiệp).
type BasicMember = {
  id: number;
  name: string;
  email: string;
  avatarUrl: string | null;
  position: { id: number; name: string } | null;
  isLeader: boolean;
};

function MembersTable({
  userId,
  departmentName,
  onDepartment,
  onTotal,
}: {
  userId: number | undefined;
  departmentName: string;
  onDepartment: (name: string) => void;
  onTotal: (total: number) => void;
}) {
  const { t } = useTranslation();
  const [members, setMembers] = useState<BasicMember[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    departmentMemberApi
      .list({ page: 1, limit: 50 } as Parameters<
        typeof departmentMemberApi.list
      >[0])
      .then((response) => {
        if (cancelled) return;
        setMembers(response.data.items as unknown as BasicMember[]);
        onDepartment(response.data.department.name);
        onTotal(response.data.pagination.total);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setMembers([]);
        toastApiError(error);
      });
    return () => {
      cancelled = true;
    };
  }, [onDepartment, onTotal]);

  return (
    <>
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3 font-medium">
                {t("myDepartment.columns.name")}
              </th>
              <th className="hidden px-4 py-3 font-medium sm:table-cell">
                {t("myDepartment.columns.email")}
              </th>
              <th className="px-4 py-3 font-medium">
                {t("myDepartment.columns.position")}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {members === null && (
              <tr>
                <td
                  colSpan={3}
                  className="px-4 py-8 text-center text-slate-400"
                >
                  {t("common.loading")}
                </td>
              </tr>
            )}
            {members?.map((member) => (
              <tr
                key={member.id}
                className={cn(member.id === userId && "bg-primary/5")}
              >
                <td className="px-4 py-3 font-medium text-slate-800">
                  <div className="flex items-center gap-2.5">
                    <MemberAvatarCard
                      userId={member.id}
                      name={member.name}
                      avatarUrl={member.avatarUrl}
                      email={member.email}
                      departmentName={departmentName}
                      position={member.position?.name}
                      tone={member.id}
                    />
                    <span>{member.name}</span>
                    {member.isLeader && (
                      <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700">
                        {t("director.positionManager")}
                      </span>
                    )}
                  </div>
                </td>
                <td className="hidden px-4 py-3 text-slate-500 sm:table-cell">
                  {member.email}
                </td>
                <td className="px-4 py-3 text-slate-600">
                  {member.position?.name ?? "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}

function TasksTable({
  userId,
  departmentName,
  onDepartment,
  onOpen,
}: {
  userId: number | undefined;
  departmentName: string;
  onDepartment: (name: string) => void;
  onOpen: (taskId: number) => void;
}) {
  const { t } = useTranslation();
  const [tasks, setTasks] = useState<DepartmentTaskItem[] | null>(null);
  const [statuses, setStatuses] = useState<DepartmentTaskStatus[]>([]);
  const [savingId, setSavingId] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([departmentTaskApi.list(), departmentTaskApi.getConfig()])
      .then(([list, config]) => {
        if (cancelled) return;
        setTasks(list.data.tasks);
        onDepartment(list.data.department.name);
        setStatuses(config.data.statuses);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setTasks([]);
        toastApiError(error);
      });
    return () => {
      cancelled = true;
    };
  }, [onDepartment]);

  const statusName = (id: number) =>
    statuses.find((status) => status.id === id)?.name ?? "";

  // Chỉ được đổi trạng thái việc được giao cho mình; backend cũng kiểm tra lại.
  const changeStatus = async (task: DepartmentTaskItem, value: string) => {
    const statusId = Number(value);
    if (!statusId || statusId === task.statusId) return;
    setSavingId(task.id);
    try {
      await departmentTaskApi.updateStatus(task.id, statusId);
      setTasks(
        (list) =>
          list?.map((item) =>
            item.id === task.id ? { ...item, statusId } : item,
          ) ?? list,
      );
      toast.success(t("myDepartment.statusUpdated"));
    } catch (error) {
      toastApiError(error);
    } finally {
      setSavingId(null);
    }
  };

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <table className="w-full text-sm">
        <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
          <tr>
            <th className="px-4 py-3 font-medium">
              {t("myDepartment.columns.task")}
            </th>
            <th className="hidden px-4 py-3 font-medium sm:table-cell">
              {t("myDepartment.columns.assignee")}
            </th>
            <th className="px-4 py-3 font-medium">
              {t("myDepartment.columns.status")}
            </th>
            <th className="hidden px-4 py-3 font-medium md:table-cell">
              {t("myDepartment.columns.due")}
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {tasks === null && (
            <tr>
              <td colSpan={4} className="px-4 py-8 text-center text-slate-400">
                {t("common.loading")}
              </td>
            </tr>
          )}
          {tasks?.map((task) => {
            const mine = task.assignee?.id === userId;
            return (
              <tr key={task.id} className={cn(mine && "bg-primary/5")}>
                <td className="px-4 py-3">
                  <span className="mr-2 text-xs text-slate-400">
                    {task.code}
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpen(task.id)}
                    className="cursor-pointer text-left font-medium text-slate-800 hover:text-primary"
                  >
                    {task.title}
                  </button>
                </td>
                <td className="hidden px-4 py-3 text-slate-600 sm:table-cell">
                  {task.assignee ? (
                    <div className="flex items-center gap-2.5">
                      <MemberAvatarCard
                        userId={task.assignee.id}
                        name={task.assignee.name}
                        avatarUrl={task.assignee.avatarUrl}
                        email={task.assignee.email}
                        departmentName={departmentName}
                        tone={task.assignee.id}
                      />
                      <span>{task.assignee.name}</span>
                    </div>
                  ) : (
                    "—"
                  )}
                </td>
                <td className="px-4 py-3">
                  {mine ? (
                    <select
                      value={task.statusId}
                      disabled={savingId === task.id}
                      onChange={(event) =>
                        void changeStatus(task, event.target.value)
                      }
                      className="h-8 cursor-pointer rounded-lg border border-slate-200 bg-white px-2 text-sm text-slate-800 outline-none focus:border-primary disabled:cursor-wait"
                    >
                      {statuses.map((status) => (
                        <option key={status.id} value={status.id}>
                          {status.name}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <span className="text-slate-700">
                      {statusName(task.statusId)}
                    </span>
                  )}
                  {mine && (
                    <span className="ml-2 text-[11px] text-primary">
                      {t("myDepartment.canUpdate")}
                    </span>
                  )}
                </td>
                <td className="hidden px-4 py-3 text-slate-500 md:table-cell">
                  {task.dueDate ?? "—"}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}

/** Employee: xem nhân sự và công việc phòng mình (chỉ đọc), tự đổi trạng thái việc được giao. */
export default function MyDepartmentPage({ view }: MyDepartmentPageProps) {
  const { t } = useTranslation();
  const userId = useAuthStore((state) => state.user?.id);
  const [searchParams, setSearchParams] = useSearchParams();
  const [detail, setDetail] = useState<DepartmentTaskDetail | null>(null);
  const [departmentName, setDepartmentName] = useState("");
  const [memberTotal, setMemberTotal] = useState(0);

  const rawTaskId = Number(searchParams.get("task"));
  const taskId =
    view === "tasks" && Number.isInteger(rawTaskId) && rawTaskId > 0
      ? rawTaskId
      : null;

  useEffect(() => {
    if (taskId === null || detail?.id === taskId) return;
    let cancelled = false;
    departmentTaskApi
      .get(taskId)
      .then((response) => {
        if (!cancelled) setDetail(response.data);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        toastApiError(error);
        setSearchParams({}, { replace: true });
      });
    return () => {
      cancelled = true;
    };
  }, [taskId, detail?.id, setSearchParams]);

  const closeDetail = () => setSearchParams({});

  if (taskId !== null) {
    return (
      <main className="space-y-4 px-4 py-5 sm:px-6 sm:py-6">
        <DepartmentTaskDetailView
          task={detail?.id === taskId ? detail : null}
          loading={detail?.id !== taskId}
          onBack={closeDetail}
          onEdit={() => undefined}
          onDeleted={closeDetail}
          onUpdated={setDetail}
        />
      </main>
    );
  }

  return (
    <main className="@container space-y-5 px-4 py-5 sm:px-6 sm:py-6">
      <DepartmentPageHeader
        icon={view === "members" ? Users : ClipboardList}
        title={t(
          view === "members"
            ? "myDepartment.membersTitle"
            : "myDepartment.tasksTitle",
        )}
        subtitle={
          view === "members"
            ? t("department.members.subtitle", { count: memberTotal })
            : t("myDepartment.tasksSubtitle")
        }
        departmentName={departmentName}
        actions={
          <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
            <Eye className="size-3.5" />
            {t("myDepartment.readOnly")}
          </span>
        }
      />

      {view === "members" ? (
        <MembersTable
          userId={userId}
          departmentName={departmentName}
          onDepartment={setDepartmentName}
          onTotal={setMemberTotal}
        />
      ) : (
        <TasksTable
          userId={userId}
          departmentName={departmentName}
          onDepartment={setDepartmentName}
          onOpen={(id) => setSearchParams({ task: String(id) })}
        />
      )}
    </main>
  );
}
