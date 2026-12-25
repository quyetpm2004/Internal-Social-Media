import MemberAvatarCard from "@/features/work/components/overview/MemberAvatarCard";
import type { ChatUser } from "@/features/chat/types/chat.type";

type ChatUserAvatarProps = {
  user: ChatUser;
  className?: string;
};

export default function ChatUserAvatar({ user, className }: ChatUserAvatarProps) {
  return (
    <MemberAvatarCard
      userId={user.id}
      name={user.fullName}
      avatarUrl={user.avatarUrl}
      email={user.email}
      departmentName={user.departmentName}
      position={user.positionName ?? undefined}
      tone={user.id}
      className={className}
    />
  );
}
