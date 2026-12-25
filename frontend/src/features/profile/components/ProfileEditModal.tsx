import { useId, useState, type ChangeEvent, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import Modal from "@/components/shared/Modal";
import InfoField from "@/features/profile/components/InfoField";
import type {
  Department,
  Position,
  UserProfile,
} from "@/features/profile/types/profile.type";

type ProfileEditModalProps = {
  profile: UserProfile;
  departments: Department[];
  positions: Position[];
  saving: boolean;
  onClose: () => void;
  onSave: (draft: UserProfile) => void;
};

const sectionTitleClass = "text-sm font-bold text-slate-900 dark:text-white";

export default function ProfileEditModal({
  profile,
  departments,
  positions,
  saving,
  onClose,
  onSave,
}: ProfileEditModalProps) {
  const { t } = useTranslation();
  const formId = useId();
  const [draft, setDraft] = useState<UserProfile>(profile);
  const today = new Date().toLocaleDateString("en-CA");
  const departmentName =
    departments.find((d) => d.id === profile.departmentId)?.name ?? "—";
  const positionName =
    positions.find((p) => p.id === profile.positionId)?.name ?? "—";

  const handleChange = (
    e: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>,
  ) => {
    const { name, value } = e.target;
    setDraft((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    onSave(draft);
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={t("profile.editTitle")}
      size="xl"
      formId={formId}
      loading={saving}
      cancelText={t("profile.cancel")}
      confirmText={t("profile.save")}
    >
      <form id={formId} onSubmit={handleSubmit} className="space-y-6 pr-1">
        <section className="space-y-4">
          <h3 className={sectionTitleClass}>{t("profile.basicInfo")}</h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <InfoField
              label={t("profile.fullName")}
              name="fullName"
              value={draft.fullName}
              placeholder={t("profile.inputFullName")}
              onChange={handleChange}
            />
            <InfoField
              label={t("profile.gender")}
              name="gender"
              value={draft.gender}
              options={[
                { id: "Nam", name: "Nam" },
                { id: "Nữ", name: "Nữ" },
                { id: "Khác", name: "Khác" },
              ]}
              onChange={handleChange}
            />
            <InfoField
              label={t("profile.birthdate")}
              name="birthdate"
              value={draft.birthdate}
              date
              maxDate={today}
              onDateChange={(birthdate) =>
                setDraft((prev) => ({ ...prev, birthdate }))
              }
            />
            <InfoField
              label={t("profile.department")}
              value={departmentName}
              disabled
            />
            <InfoField
              label={t("profile.position")}
              value={positionName}
              disabled
            />
            <InfoField label={t("profile.role")} value={draft.role} disabled />
          </div>
          <p className="text-xs text-slate-500">
            {t("profile.organizationManagedHint")}
          </p>
        </section>

        <section className="space-y-4">
          <h3 className={sectionTitleClass}>{t("profile.contactInfo")}</h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <InfoField
              label={t("profile.email")}
              name="email"
              value={draft.email}
              disabled
            />
            <InfoField
              label={t("profile.phone")}
              name="phone"
              value={draft.phone}
              placeholder={t("profile.inputPhone")}
              onChange={handleChange}
            />
          </div>
          <p className="-mt-2 text-xs text-slate-500">
            {t("profile.emailLockedHint")}
          </p>
          <InfoField
            label={t("profile.address")}
            name="address"
            value={draft.address}
            placeholder={t("profile.inputAddress")}
            onChange={handleChange}
          />
        </section>

        <section className="space-y-2">
          <label
            htmlFor={`${formId}-bio`}
            className="block text-xs font-semibold tracking-wider text-slate-500 uppercase"
          >
            {t("profile.bio")}
          </label>
          <textarea
            id={`${formId}-bio`}
            name="bio"
            value={draft.bio || ""}
            onChange={handleChange}
            rows={5}
            placeholder={t("profile.bioPlaceholder")}
            className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500"
          />
        </section>
      </form>
    </Modal>
  );
}
