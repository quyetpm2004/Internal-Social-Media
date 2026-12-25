import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import type {
  ReactionSummary,
  ReactionType,
} from "@/features/new-feed/api/reaction.api";
import type { PostContentFormat } from "@/features/new-feed/utils/rich-text";
import type { GroupMemberRole } from "@/features/group/utils/group-member";
import type { PollSummary } from "@/types/poll.type";
import type { EventSummary } from "@/types/event.type";
import type { MentionUser } from "@/features/mention/utils/mention";

type SortType = "latest" | "trending";
type PostStatus = "ACTIVE" | "PENDING_REVIEW" | "HIDDEN" | "DELETED";

interface Author {
  id: number;
  name: string;
  fullName: string;
  avatar: string;
  avatarUrl: string | null;
  departmentName: string;
  positionName?: string;
}

interface Stats {
  likes: number;
  comments: number;
}

interface Post {
  id: number;
  isPinned?: boolean;
  author: Author;
  role: string;
  time: string;
  content: string;
  contentFormat?: PostContentFormat;
  attachments?: {
    fileUrl: string;
    fileName: string;
    attachmentType: string;
  }[];
  stats: Stats;
  currentReaction: ReactionType | null;
  reactionSummary?: ReactionSummary;
  isSaved?: boolean;
  poll?: PollSummary | null;
  event?: EventSummary | null;
}

interface SidebarItemProps {
  icon: LucideIcon;
  label: string;
  active?: boolean;
}

interface PostCardProps extends Post {
  onDeleted?: (postId: number) => void;
  onCopied?: (postId: number) => void;
  canPinPost?: boolean;
  /** groupId gửi lên API pin (null = bảng tin công khai / admin) */
  pinGroupId?: number | null;
  onPinned?: (
    postId: number,
    groupId: number | null,
    isPinned: boolean,
  ) => void | Promise<void>;
  allowAnonymousComment?: boolean;
  showComment?: boolean;
  mentionCandidates?: MentionUser[];
  excludeMentionUserId?: number;
}

interface RightSidebarWidgetProps {
  title: string;
  icon: LucideIcon;
  action?: ReactNode;
  children: ReactNode;
}

interface GroupItemProps {
  id: string;
  name: string;
  members: number;
  url?: string;
}

type ApiPost = {
  id: number;
  content: string;
  contentFormat?: PostContentFormat;
  isPinned: boolean;
  isAnonymous?: boolean;
  createdAt: string;
  status?: PostStatus;
  user?: {
    id: number;
    fullName: string;
    isAnonymous?: boolean;
    profile: {
      avatarUrl: string | null;
    } | null;
    department?: { name: string } | null;
    position?: { name: string } | null;
  };
  attachments?: Array<{
    id: number;
    fileUrl: string;
    fileName: string;
    attachmentType: string;
  }>;
  _count?: {
    comments: number;
    reactions: number;
  };
  reactions?: {
    reactionType: ReactionType;
  }[];
  reactionSummary?: ReactionSummary;
  role?: GroupMemberRole;
  isSaved?: boolean;
  poll?: PollSummary | null;
  event?: EventSummary | null;
};

type PostCursorPage = {
  limit: number;
  hasMore: boolean;
  nextCursor: string | null;
  posts: ApiPost[];
};

type GetPostsResponse = PostCursorPage & {
  sort: SortType;
  pinnedPosts: ApiPost[];
};

export type {
  Author,
  Stats,
  Post,
  ApiPost,
  GetPostsResponse,
  PostCursorPage,
  SidebarItemProps,
  PostCardProps,
  RightSidebarWidgetProps,
  GroupItemProps,
};
