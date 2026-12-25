import { axiosClient } from "@/lib/axios";
import type {
  ApiPost,
  GetPostsResponse,
  PostCursorPage,
} from "@/features/new-feed/types/post.type";
import type { PostContentFormat } from "@/features/new-feed/utils/rich-text";
import type { ApiResponse } from "@/types/api.type";
import type { GroupApiResponse } from "@/features/group/types/group.type";
import type { PollInput, PollUpdateInput } from "@/types/poll.type";
import type { EventInput } from "@/types/event.type";

export const PostsApi = {
  getPostInNewFeed(
    cursor: string | undefined,
    limit: number,
    sort: "latest" | "trending",
  ) {
    return axiosClient.get<ApiResponse<GetPostsResponse>>("/posts/new-feed", {
      params: { cursor, limit, sort },
    });
  },

  getSavedPosts(cursor: string | undefined, limit: number) {
    return axiosClient.get<ApiResponse<PostCursorPage>>("/posts/saved", {
      params: { cursor, limit },
    });
  },

  getUserPosts(userId: number, cursor: string | undefined, limit: number) {
    return axiosClient.get<ApiResponse<PostCursorPage>>(
      `/posts/user/${userId}`,
      { params: { cursor, limit } },
    );
  },

  createPost(data: {
    content: string;
    contentFormat?: PostContentFormat;
    visibility: "PUBLIC" | "GROUP";
    groupId?: number;
    attachmentIds: number[];
    isAnonymous?: boolean;
    mentionedUserIds?: number[];
    mentionAll?: boolean;
    poll?: PollInput;
    event?: EventInput;
  }) {
    return axiosClient.post<ApiResponse<ApiPost>>("/posts", data);
  },

  deletePost(postId: number) {
    return axiosClient.delete(`/posts/${postId}`);
  },

  updatePost(
    postId: number,
    data: {
      content?: string;
      contentFormat?: PostContentFormat;
      mentionedUserIds?: number[];
      mentionAll?: boolean;
      poll?: PollUpdateInput;
      event?: EventInput;
    },
  ) {
    return axiosClient.patch<ApiResponse<ApiPost>>(`/posts/${postId}`, data);
  },

  getPostById(postId: string) {
    return axiosClient.get<ApiResponse<ApiPost>>(`/posts/${postId}`);
  },

  getMyGroups() {
    return axiosClient.get<ApiResponse<GroupApiResponse>>("/groups?scope=my");
  },

  pinPost(postId: number, groupId: number | null, isPinned: boolean) {
    return axiosClient.patch<ApiResponse<ApiPost>>(`/posts/${postId}/pin`, {
      isPinned,
      groupId,
    });
  },

  toggleSavePost(postId: number) {
    return axiosClient.post<ApiResponse<{ isSaved: boolean }>>(
      `/posts/${postId}/save`,
    );
  },
};
