import { getFileUrl } from "@/modules/file/file.service";

const AVATAR_URL_TTL_SECONDS = 24 * 60 * 60;

export const postAuthorSelect = {
  id: true,
  fullName: true,
  role: true,
  profile: { select: { avatarKey: true } },
  department: { select: { name: true } },
  position: { select: { name: true } },
} as const;

type AuthorProfile = {
  avatarKey?: string | null;
  avatarUrl?: string | null;
};

type AuthorLike = {
  profile?: AuthorProfile | null;
};

export const withAuthorAvatarUrl = async <U extends AuthorLike>(user: U) => {
  if (!user.profile) {
    return user;
  }

  const avatarKey = user.profile.avatarKey;
  const avatarUrl = avatarKey
    ? await getFileUrl(avatarKey, AVATAR_URL_TTL_SECONDS)
    : null;

  return { ...user, profile: { ...user.profile, avatarUrl } };
};
