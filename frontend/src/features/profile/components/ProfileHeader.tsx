import ConfirmModal from "@/components/common/ConfirmModal";
import { Camera, KeyRound, MessageCircle, Trash2 } from "lucide-react";
import React, { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import MemberAvatarCard from "@/features/work/components/overview/MemberAvatarCard";

interface HeaderProps {
  userId: string;
  isOwner: boolean;
  name: string;
  role: string | undefined;
  department: string | undefined;
  avatarUrl: string | null;
  avatarUploading?: boolean;
  onEdit: () => void;
  onAvatarChange: (file: File) => void;
  onAvatarDelete: () => void;
  onOpenChangePasswordModal: () => void;
  onSendMessage: (id: string) => void;
}

const ProfileHeader: React.FC<HeaderProps> = ({
  userId,
  isOwner,
  name,
  role,
  avatarUrl,
  department,
  avatarUploading,
  onEdit,
  onAvatarChange,
  onAvatarDelete,
  onOpenChangePasswordModal,
  onSendMessage,
}) => {
  const { t } = useTranslation();
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleSelectAvatar = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    onAvatarChange(file);

    e.target.value = "";
  };

  return (
    <div className="relative bg-white dark:bg-slate-900 rounded-xl overflow-hidden mb-8 shadow-sm border border-slate-200 dark:border-slate-800">
      <div className="h-48 w-full bg-linear-to-r from-blue-700 to-blue-500 opacity-90 relative">
        <img
          alt="cover"
          className="w-full h-full object-cover mix-blend-overlay"
          src="https://hoanghamobile.com/tin-tuc/wp-content/uploads/2023/07/anh-bia-dep-10.jpg"
        />
      </div>

      <div className="relative -mt-16 flex flex-col items-center gap-4 px-4 pb-6 sm:px-8 sm:pb-8 md:flex-row md:items-end md:gap-6">
        <div className="h-32 w-32 shrink-0 md:h-40 md:w-40 rounded-xl border-4 border-white dark:border-slate-900 bg-slate-200 shadow-xl overflow-hidden relative">
          <MemberAvatarCard
            userId={Number(userId)}
            name={name}
            avatarUrl={avatarUrl}
            tone={Number(userId)}
            hoverCard={false}
            className="size-full rounded-xl after:rounded-xl data-[size=sm]:size-full **:data-[slot=avatar-fallback]:rounded-xl **:data-[slot=avatar-fallback]:text-4xl **:data-[slot=avatar-image]:rounded-xl"
          />

          {isOwner && (
            <>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                hidden
                onChange={handleSelectAvatar}
              />

              <button
                type="button"
                disabled={avatarUploading}
                onClick={() => fileInputRef.current?.click()}
                className="absolute bottom-2 right-2 p-1.5 bg-white rounded-lg shadow-md text-blue-700 hover:bg-slate-50 cursor-pointer disabled:opacity-60"
              >
                <Camera size={20} />
              </button>

              <button
                type="button"
                disabled={avatarUploading || !avatarUrl}
                onClick={() => setShowDeleteConfirm(true)}
                className="absolute top-2 right-2 p-1.5 bg-white rounded-lg shadow-md text-red-700 hover:bg-slate-50 cursor-pointer disabled:opacity-60"
              >
                <Trash2 size={20} />
              </button>
            </>
          )}
        </div>

        <div className="min-w-0 flex-1 pb-2 text-center md:text-left">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            {name}
          </h1>
          <p className="text-blue-700 dark:text-blue-400 font-semibold flex flex-wrap items-center justify-center gap-x-2 md:justify-start">
            {role}
            <span className="h-1.5 w-1.5 bg-blue-700 rounded-full"></span>
            {department}
          </p>
        </div>

        {isOwner ? (
          <div className="flex flex-wrap items-center justify-center gap-3 pb-2">
            {isOwner && (
              <button
                type="button"
                onClick={onOpenChangePasswordModal}
                className="cursor-pointer px-6 rounded-xl mt-auto bg-blue-100/80 hover:bg-blue-100 text-blue-600 dark:bg-blue-950/30 dark:text-blue-400 py-2.5 text-sm font-semibold transition-colors flex items-center gap-2"
              >
                <KeyRound size={16} /> {t("profile.changePassword")}
              </button>
            )}
            <button
              type="button"
              onClick={onEdit}
              className="cursor-pointer px-6 py-2.5 rounded-xl bg-blue-700 text-white font-semibold text-sm shadow-lg hover:bg-blue-800 transition-all"
            >
              {t("profile.edit")}
            </button>
          </div>
        ) : (
          <div>
            <button
              type="button"
              onClick={() => {
                onSendMessage(userId);
              }}
              className="cursor-pointer flex items-center gap-2 px-6 py-2.5 rounded-xl bg-blue-700 text-white font-semibold text-sm shadow-lg hover:bg-blue-800 transition-all"
            >
              <MessageCircle size={20} />
              {t("profile.sendMessage")}
            </button>
          </div>
        )}
      </div>

      {showDeleteConfirm && (
        <ConfirmModal
          open={showDeleteConfirm}
          title="Xóa ảnh đại diện?"
          description="Bạn có chắc chắn muốn xóa ảnh đại diện hiện tại không?"
          confirmText="Xóa"
          cancelText="Hủy"
          loading={avatarUploading}
          variant="danger"
          onCancel={() => setShowDeleteConfirm(false)}
          onConfirm={() => {
            onAvatarDelete();
            setShowDeleteConfirm(false);
          }}
        />
      )}
    </div>
  );
};

export default ProfileHeader;
