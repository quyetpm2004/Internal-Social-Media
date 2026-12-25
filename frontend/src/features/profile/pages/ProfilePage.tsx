import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { profileApi } from "@/features/profile/api/profile.api";
import ProfileHeader from "@/features/profile/components/ProfileHeader";
import ProfileAboutCard from "@/features/profile/components/ProfileAboutCard";
import ProfileEditModal from "@/features/profile/components/ProfileEditModal";
import ProfilePostsTab from "@/features/profile/components/ProfilePostsTab";
import { ArrowLeft } from "lucide-react";
import type {
  Department,
  Position,
  UserProfile,
} from "@/features/profile/types/profile.type";
import { uploadApi } from "@/features/uploads/api/upload.api";
import { useNavigate, useParams } from "react-router-dom";
import NotFoundPage from "@/features/not-found/pages/NotFoundPage";
import { useAuthStore } from "@/features/auth/store/auth.store";
import { authApi } from "@/features/auth/api/auth.api";
import { useTranslation } from "react-i18next";
import { chatApi } from "@/features/chat/apis/chat.api";
import Modal from "@/components/shared/Modal";
import Field from "@/components/shared/Field";
import Input from "@/components/shared/Input";

export default function ProfilePage() {
  const { userId } = useParams();
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [profile, setProfile] = useState<UserProfile>({
    id: "",
    fullName: "",
    email: "",
    departmentId: "",
    positionId: "",
    role: "EMPLOYEE",
    phone: "",
    address: "",
    bio: "",
    avatarUrl: "",
    birthdate: "",
    gender: "Nam",
  });

  const [departments, setDepartments] = useState<Department[]>([]);
  const [positions, setPositions] = useState<Position[]>([]);
  const [securityLoading, setSecurityLoading] = useState(false);
  const [openChangePasswordModal, setOpenChangePasswordModal] = useState(false);
  const [changePasswordForm, setChangePasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmNewPassword: "",
  });

  const getErrorMessage = (error: unknown, fallback: string) => {
    if (typeof error === "object" && error !== null) {
      const maybeResponse = error as {
        response?: { data?: { message?: string } };
        message?: string;
      };
      return (
        maybeResponse.response?.data?.message ||
        maybeResponse.message ||
        fallback
      );
    }
    return fallback;
  };

  const fetchProfile = useCallback(async () => {
    if (!userId) {
      return;
    }

    try {
      const res = await profileApi.getProfile(userId);
      setProfile(res.data);
    } catch {
      toast.error(t("profile.loadFailed"));
    } finally {
      setLoadingProfile(false);
    }
  }, [t, userId]);

  useEffect(() => {
    const fetchDepartments = async () => {
      try {
        const res = await profileApi.getDepartments();
        setDepartments(res.data);
      } catch {
        toast.error(t("profile.departmentLoadFailed"));
      } finally {
        setLoadingProfile(false);
      }
    };

    const fetchPositions = async () => {
      try {
        const res = await profileApi.getPositions();
        setPositions(res.data);
      } catch {
        toast.error(t("profile.positionLoadFailed"));
      } finally {
        setLoadingProfile(false);
      }
    };

    fetchProfile();
    fetchDepartments();
    fetchPositions();
  }, [fetchProfile, t]);

  const onSubmit = async (draft: UserProfile) => {
    try {
      setUpdating(true);

      const profilePayload = {
        fullName: draft.fullName,
        phone: draft.phone,
        address: draft.address,
        bio: draft.bio,
        birthdate: draft.birthdate,
        gender: draft.gender,
      };

      const res = await profileApi.updateProfile(profilePayload);

      setProfile((prev) => ({
        ...prev,
        ...res.data,
        avatarUrl: prev.avatarUrl,
      }));

      setIsEditing(false);
      toast.success(t("profile.updateSuccess"));
    } catch {
      toast.error(t("profile.updateFailed"));
    } finally {
      setUpdating(false);
    }
  };

  const handleAvatarChange = async (file: File) => {
    try {
      setAvatarUploading(true);

      const presignRes = await uploadApi.presign([
        {
          purpose: "avatar",
          fileName: file.name,
          fileType: file.type,
          fileSize: file.size,
        },
      ]);

      const { uploadUrl, key } = presignRes.data.items[0];

      await fetch(uploadUrl, {
        method: "PUT",
        headers: {
          "Content-Type": file.type,
        },
        body: file,
      });

      await uploadApi.confirm([
        {
          purpose: "avatar",
          key,
        },
      ]);

      fetchProfile();

      toast.success(t("profile.avatarUpdateSuccess"));
    } catch (error: unknown) {
      console.error("Error uploading avatar:", error);
      toast.error(getErrorMessage(error, t("profile.genericError")));
    } finally {
      setAvatarUploading(false);
    }
  };

  const handleDeleteAvatar = async () => {
    try {
      setAvatarUploading(true);

      await profileApi.deleteAvatar();

      setProfile((prev) => ({
        ...prev,
        avatarUrl: "",
      }));

      toast.success(t("profile.avatarDeleteSuccess"));
    } catch (error: unknown) {
      toast.error(t("profile.avatarDeleteFailed"));
      toast.error(getErrorMessage(error, t("profile.genericError")));
    } finally {
      setAvatarUploading(false);
    }
  };

  const handleChangePasswordInput = (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const { name, value } = e.target;
    setChangePasswordForm((prev) => ({ ...prev, [name]: value }));
  };

  const submitChangePassword = async () => {
    try {
      setSecurityLoading(true);
      await authApi.changePassword(changePasswordForm);
      setChangePasswordForm({
        currentPassword: "",
        newPassword: "",
        confirmNewPassword: "",
      });
      setOpenChangePasswordModal(false);
      toast.success(t("profile.changePasswordSuccess"));
      await logout();
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, t("profile.changePasswordFailed")));
    } finally {
      setSecurityLoading(false);
    }
  };

  const handleSendMessage = async (userId: string) => {
    try {
      const res = await chatApi.createDirectConversation(+userId);
      const conversationId = res.data.id;
      navigate(`/messages/${conversationId}`);
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, t("profile.changePasswordFailed")));
    }
  };

  if (loadingProfile) {
    return <div>{t("profile.loading")}</div>;
  }

  if (!userId) {
    return <NotFoundPage />;
  }

  const isOwner = userId === String(user?.id);
  const positionName = positions.find((p) => p.id === profile.positionId)?.name;
  const departmentName = departments.find(
    (d) => d.id === profile.departmentId,
  )?.name;

  return (
    <div className="mx-auto max-w-6xl px-3 py-6 sm:px-5 md:py-8">
      <div className="md:hidden">
        <button
          onClick={() => navigate(-1)}
          className="text-sm text-slate-500 hover:text-slate-700 pb-4 dark:hover:text-slate-300 flex items-center gap-2 cursor-pointer"
        >
          <ArrowLeft size={16} />
          <span className="font-medium">{t("common.back")}</span>
        </button>
      </div>
      <ProfileHeader
        isOwner={isOwner}
        userId={userId}
        name={profile?.fullName}
        avatarUrl={profile?.avatarUrl}
        role={positionName ?? t("profile.defaultRole")}
        department={departmentName ?? t("profile.noDepartment")}
        avatarUploading={avatarUploading}
        onEdit={() => setIsEditing(true)}
        onAvatarChange={handleAvatarChange}
        onAvatarDelete={handleDeleteAvatar}
        onOpenChangePasswordModal={() => setOpenChangePasswordModal(true)}
        onSendMessage={handleSendMessage}
      />

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <aside className="lg:sticky lg:top-20">
          <ProfileAboutCard
            profile={profile}
            departmentName={departmentName}
            positionName={positionName}
            isOwner={isOwner}
            onEdit={() => setIsEditing(true)}
          />
        </aside>

        <div className="min-w-0 space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white px-5 py-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              {t("profile.posts")}
            </h2>
          </div>
          <ProfilePostsTab userId={Number(userId)} />
        </div>
      </div>

      {isEditing && (
        <ProfileEditModal
          profile={profile}
          departments={departments}
          positions={positions}
          saving={updating}
          onClose={() => setIsEditing(false)}
          onSave={onSubmit}
        />
      )}

      <Modal
        open={openChangePasswordModal}
        onClose={() => setOpenChangePasswordModal(false)}
        title={t("profile.changePasswordTitle")}
        cancelText={t("profile.cancel")}
        confirmText={t("profile.confirm")}
        onConfirm={submitChangePassword}
        loading={securityLoading}
      >
        <div className="space-y-3">
          <Field label={t("profile.currentPassword")}>
            <Input
              type="password"
              name="currentPassword"
              value={changePasswordForm.currentPassword}
              onChange={handleChangePasswordInput}
              placeholder={t("profile.currentPassword")}
            />
          </Field>
          <Field label={t("profile.newPassword")}>
            <Input
              type="password"
              name="newPassword"
              value={changePasswordForm.newPassword}
              onChange={handleChangePasswordInput}
              placeholder={t("profile.newPassword")}
            />
          </Field>
          <Field label={t("profile.confirmNewPassword")}>
            <Input
              type="password"
              name="confirmNewPassword"
              value={changePasswordForm.confirmNewPassword}
              onChange={handleChangePasswordInput}
              placeholder={t("profile.confirmNewPassword")}
            />
          </Field>
        </div>
      </Modal>
    </div>
  );
}
