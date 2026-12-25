import type { ReactNode } from "react";
import {
  BriefcaseBusiness,
  Building2,
  Cake,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import type { UserProfile } from "@/features/profile/types/profile.type";
import { formatShortDate } from "@/utils/date-locale";

type ProfileAboutCardProps = {
  profile: UserProfile;
  departmentName?: string;
  positionName?: string;
  isOwner: boolean;
  onEdit: () => void;
};

type InfoRowProps = {
  icon: ReactNode;
  label: string;
  value?: ReactNode;
};

function InfoRow({ icon, label, value }: InfoRowProps) {
  if (!value) return null;

  return (
    <li className="flex items-start gap-3">
      <span className="mt-0.5 shrink-0 text-slate-400">{icon}</span>
      <div className="min-w-0">
        <p className="text-xs text-slate-500">{label}</p>
        <div className="break-words text-sm font-medium text-slate-800 dark:text-slate-200">
          {value}
        </div>
      </div>
    </li>
  );
}

const cardClass =
  "rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900";

export default function ProfileAboutCard({
  profile,
  departmentName,
  positionName,
  isOwner,
  onEdit,
}: ProfileAboutCardProps) {
  const { t } = useTranslation();
  const birthdate = profile.birthdate ? formatShortDate(profile.birthdate) : "";
  const hasContact = Boolean(profile.email || profile.phone || profile.address);

  return (
    <div className="space-y-4">
      <section className={cardClass}>
        <h2 className="mb-3 text-lg font-bold text-slate-900 dark:text-white">
          {t("profile.intro")}
        </h2>

        {profile.bio ? (
          <p className="whitespace-pre-line text-center text-sm leading-relaxed text-slate-700 dark:text-slate-300">
            {profile.bio}
          </p>
        ) : isOwner ? (
          <button
            type="button"
            onClick={onEdit}
            className="w-full cursor-pointer rounded-lg bg-slate-100 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            {t("profile.addBio")}
          </button>
        ) : (
          <p className="text-sm text-slate-500">{t("profile.noBio")}</p>
        )}

        <ul className="mt-5 space-y-4 border-t border-slate-100 pt-5 dark:border-slate-800">
          <InfoRow
            icon={<BriefcaseBusiness size={18} />}
            label={t("profile.position")}
            value={positionName}
          />
          <InfoRow
            icon={<Building2 size={18} />}
            label={t("profile.department")}
            value={departmentName}
          />
          <InfoRow
            icon={<ShieldCheck size={18} />}
            label={t("profile.role")}
            value={profile.role}
          />
          <InfoRow
            icon={<UserRound size={18} />}
            label={t("profile.gender")}
            value={profile.gender}
          />
          <InfoRow
            icon={<Cake size={18} />}
            label={t("profile.birthdate")}
            value={birthdate}
          />
        </ul>
      </section>

      {hasContact && (
        <section className={cardClass}>
          <h2 className="mb-4 text-lg font-bold text-slate-900 dark:text-white">
            {t("profile.contactInfo")}
          </h2>
          <ul className="space-y-4">
            <InfoRow
              icon={<Mail size={18} />}
              label={t("profile.email")}
              value={
                profile.email && (
                  <a
                    href={`mailto:${profile.email}`}
                    className="text-blue-700 hover:underline dark:text-blue-400"
                  >
                    {profile.email}
                  </a>
                )
              }
            />
            <InfoRow
              icon={<Phone size={18} />}
              label={t("profile.phone")}
              value={profile.phone}
            />
            <InfoRow
              icon={<MapPin size={18} />}
              label={t("profile.address")}
              value={profile.address}
            />
          </ul>
        </section>
      )}
    </div>
  );
}
