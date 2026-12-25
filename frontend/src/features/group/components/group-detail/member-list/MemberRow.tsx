import { Pencil, Trash2 } from "lucide-react";
import { getDateLocale } from "@/utils/date-locale";
import { TableCell, TableRow } from "@/components/shared/Table";
import { type Member } from "@/features/group/types/group.type";
import {
  canManageTargetMember,
  formatGroupMemberRole,
  getRoleBadgeClass,
  type GroupMemberRole,
} from "@/features/group/utils/group-member";
import { NavLink } from "react-router-dom";
import { useTranslation } from "react-i18next";
import MemberAvatarCard from "@/features/work/components/overview/MemberAvatarCard";

interface MemberRowProps {
  member: Member;
  actorRole: GroupMemberRole | null;
  currentUserId?: number;
  showActionsColumn: boolean;
  onEdit: (member: Member) => void;
  onRemove: () => void;
}

const RoleBadge = ({ role }: { role: string }) => {
  return (
    <span
      className={`px-2.5 py-1 text-[11px] font-bold rounded-lg uppercase ${getRoleBadgeClass(role)}`}
    >
      {formatGroupMemberRole(role)}
    </span>
  );
};

export const MemberRow = ({
  member,
  actorRole,
  currentUserId,
  showActionsColumn,
  onEdit,
  onRemove,
}: MemberRowProps) => {
  const { t } = useTranslation();
  const canManageThisMember = canManageTargetMember(
    actorRole,
    member.memberRole,
    member.id,
    currentUserId,
  );
  return (
    <TableRow>
      <TableCell>
        <div className="flex items-center gap-3">
          <MemberAvatarCard
            userId={Number(member.id)}
            name={member.fullName}
            avatarUrl={member.avatarUrl}
            email={member.email}
            tone={Number(member.id)}
            className="size-10 data-[size=sm]:size-10 **:data-[slot=avatar-fallback]:text-sm"
          />
          <NavLink to={`/profile/${member.id}`}>
            <div className="font-semibold text-sm text-on-surface">
              {member.fullName}
            </div>
          </NavLink>
        </div>
      </TableCell>

      <TableCell className="text-sm text-slate-500">
        {member.email}
      </TableCell>

      <TableCell>
        <RoleBadge role={member.memberRole} />
      </TableCell>

      <TableCell className="text-sm text-slate-500">
        {new Date(member.joinedAt).toLocaleDateString(getDateLocale(), {
          day: "2-digit",
          month: "2-digit",
          year: "numeric",
        })}
      </TableCell>

      {showActionsColumn && (
        <TableCell className="text-right">
          {canManageThisMember ? (
            <>
              <button
                type="button"
                onClick={() => onEdit(member)}
                title={t("pages.groups.editRole")}
                className="p-2 rounded-lg text-on-surface-variant hover:text-primary hover:bg-surface-container transition-colors"
              >
                <Pencil size={18} />
              </button>
              <button
                type="button"
                title={t("pages.chat.removeFromGroup")}
                onClick={onRemove}
                className="p-2 rounded-lg text-on-surface-variant hover:text-primary hover:bg-surface-container transition-colors"
              >
                <Trash2 size={18} />
              </button>
            </>
          ) : null}
        </TableCell>
      )}
    </TableRow>
  );
};
