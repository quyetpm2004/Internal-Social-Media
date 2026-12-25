import { useEffect, useRef, useState } from "react";
import { EllipsisVertical, Pencil, Pin, Trash2 } from "lucide-react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import MemberAvatarCard from "@/features/work/components/overview/MemberAvatarCard";
import type { Post } from "@/features/new-feed/types/post.type";

type PostHeaderProps = {
  author: Post["author"];
  role: string;
  time: string;
  isPinned: boolean;
  canPin: boolean;
  isOwner: boolean;
  onTogglePin: () => void;
  onEdit: () => void;
  onDelete: () => void;
};

export default function PostHeader({
  author,
  role,
  time,
  isPinned,
  canPin,
  isOwner,
  onTogglePin,
  onEdit,
  onDelete,
}: PostHeaderProps) {
  const { t } = useTranslation();
  const [showMenu, setShowMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const isAnonymous = author.id === 0;

  useEffect(() => {
    if (!showMenu) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) {
        setShowMenu(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setShowMenu(false);
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [showMenu]);

  return (
    <div className="flex items-center gap-3 mb-4">
      {isAnonymous ? (
        <div className="w-10 h-10 shrink-0 rounded-full overflow-hidden bg-slate-100">
          <img src={author.avatar} alt={author.name} />
        </div>
      ) : (
        <MemberAvatarCard
          userId={author.id}
          name={author.fullName}
          avatarUrl={author.avatarUrl}
          departmentName={author.departmentName}
          position={author.positionName}
          tone={author.id}
          className="size-10 shrink-0 data-[size=sm]:size-10 **:data-[slot=avatar-fallback]:text-sm"
        />
      )}

      <div className="min-w-0">
        {isAnonymous ? (
          <h3 className="text-sm font-bold">{author.name}</h3>
        ) : (
          <Link to={`/profile/${author.id}`}>
            <h3 className="text-sm font-bold">{author.name}</h3>
          </Link>
        )}
        <p className="text-[11px] text-slate-500">
          {role ? `${role} • ${time}` : time}
        </p>
      </div>

      <div ref={menuRef} className="relative ml-auto flex items-center">
        {canPin && (
          <button
            type="button"
            onClick={onTogglePin}
            className="p-2 rounded-lg text-slate-500 hover:text-blue-700 hover:bg-slate-50 dark:hover:bg-slate-800"
            title={isPinned ? t("pages.posts.unpin") : t("pages.posts.pin")}
          >
            <Pin
              size={18}
              className={isPinned ? "text-blue-700 fill-current" : undefined}
            />
          </button>
        )}
        {isOwner && (
          <button
            type="button"
            onClick={() => setShowMenu((prev) => !prev)}
            aria-haspopup="menu"
            aria-expanded={showMenu}
            className="p-2 rounded-lg"
          >
            <EllipsisVertical size={18} />
          </button>
        )}

        {showMenu && (
          <div
            role="menu"
            className="absolute right-0 top-full mt-1 w-40 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg shadow-lg z-30 overflow-hidden"
          >
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setShowMenu(false);
                onEdit();
              }}
              className="w-full flex items-center gap-2 px-3 py-2 text-sm hover:bg-slate-100 dark:hover:bg-slate-700"
            >
              <Pencil size={14} />
              {t("pages.posts.edit")}
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setShowMenu(false);
                onDelete();
              }}
              className="w-full flex items-center gap-2 px-3 py-2 text-sm text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20"
            >
              <Trash2 size={14} />
              {t("pages.posts.delete")}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
