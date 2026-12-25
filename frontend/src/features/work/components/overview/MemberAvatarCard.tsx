import { useState } from "react";
import { HoverCard } from "radix-ui";
import {
  Briefcase,
  Building2,
  Loader2,
  Mail,
  MessageCircle,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/features/auth/store/auth.store";
import { chatApi } from "@/features/chat/apis/chat.api";
import { toastApiError } from "@/features/project-template/utils/api-error";
import { avatarTones } from "@/features/work/utils/avatar-tones";

type MemberAvatarCardProps = {
  userId: number;
  name: string;
  avatarUrl?: string | null;
  email?: string | null;
  departmentName?: string | null;
  position?: string;
  tone?: number;
  className?: string;
  hoverCard?: boolean;
};

function initials(name: string) {
  const parts = name.trim().split(/\s+/);
  const last = parts[parts.length - 1] ?? "";
  const first = parts[0]?.[0] ?? "";
  return `${first}${last[0] ?? ""}`.toUpperCase();
}

export default function MemberAvatarCard({
  userId,
  name,
  avatarUrl,
  email,
  departmentName,
  position,
  tone = 0,
  className,
  hoverCard = true,
}: MemberAvatarCardProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const currentUserId = useAuthStore((state) => state.user?.id);
  const [opening, setOpening] = useState(false);
  const toneClass = avatarTones[tone % avatarTones.length];

  const handleMessage = async () => {
    if (opening) return;
    setOpening(true);
    try {
      const response = await chatApi.createDirectConversation(userId);
      navigate(`/messages/${response.data.id}`);
    } catch (error: unknown) {
      toastApiError(error);
    } finally {
      setOpening(false);
    }
  };

  const avatar = (
    <Avatar size="sm" className={cn(hoverCard && "cursor-pointer", className)}>
      {avatarUrl && <AvatarImage src={avatarUrl} alt={name} />}
      <AvatarFallback
        className={cn("text-[9px] font-semibold text-white", toneClass)}
      >
        {initials(name)}
      </AvatarFallback>
    </Avatar>
  );

  if (!hoverCard) return avatar;

  return (
    <HoverCard.Root openDelay={150} closeDelay={100}>
      <HoverCard.Trigger asChild>{avatar}</HoverCard.Trigger>
      <HoverCard.Portal>
        <HoverCard.Content
          side="bottom"
          align="start"
          sideOffset={8}
          className="z-50 w-80 rounded-xl border border-slate-200 bg-white p-4 shadow-xl"
        >
          <div className="flex items-start gap-3">
            <Avatar className="size-16">
              {avatarUrl && <AvatarImage src={avatarUrl} alt={name} />}
              <AvatarFallback
                className={cn("text-lg font-semibold text-white", toneClass)}
              >
                {initials(name)}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 pt-1">
              <Link
                to={`/profile/${userId}`}
                className="text-base font-bold text-slate-900 hover:text-primary"
              >
                {name}
              </Link>
              <p className="mt-1.5 flex items-center gap-2 text-sm text-slate-600">
                <Briefcase className="size-4 shrink-0 text-slate-400" />
                {position ?? t("pages.orgDashboard.memberCard.position")}
              </p>
              {departmentName && (
                <p className="mt-1 flex items-center gap-2 text-sm text-slate-500">
                  <Building2 className="size-4 shrink-0 text-slate-400" />
                  {departmentName}
                </p>
              )}
              {email && (
                <p className="mt-1 flex items-center gap-2 text-sm text-slate-500">
                  <Mail className="size-4 shrink-0 text-slate-400" />
                  <span className="min-w-0 truncate">{email}</span>
                </p>
              )}
            </div>
          </div>
          {currentUserId !== userId && (
            <button
              type="button"
              onClick={handleMessage}
              disabled={opening}
              className="mt-4 flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-slate-100 py-2 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {opening ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <MessageCircle className="size-4" />
              )}
              {t("pages.orgDashboard.memberCard.message")}
            </button>
          )}
        </HoverCard.Content>
      </HoverCard.Portal>
    </HoverCard.Root>
  );
}
