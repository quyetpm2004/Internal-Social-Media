import {
  useInfiniteQuery,
  useQuery,
  type InfiniteData,
  type QueryClient,
} from "@tanstack/react-query";
import { PostsApi } from "@/features/new-feed/api/post.api";
import { groupApi } from "@/features/group/apis/group.api";
import type {
  ApiPost,
  Post,
  PostCursorPage,
} from "@/features/new-feed/types/post.type";
import { mapApiPostToPostCard } from "@/utils/formatTimeAgo";

export type FeedSort = "latest" | "trending";

export type PostPage = {
  posts: Post[];
  pinnedPosts: Post[];
  nextCursor: string | null;
};

const PAGE_SIZE = 10;

export const postKeys = {
  all: ["posts"] as const,
  lists: () => [...postKeys.all, "list"] as const,
  feed: (sort: FeedSort) => [...postKeys.lists(), "feed", sort] as const,
  group: (groupId: string) => [...postKeys.lists(), "group", groupId] as const,
  saved: () => [...postKeys.lists(), "saved"] as const,
  user: (userId: number) => [...postKeys.lists(), "user", userId] as const,
  details: () => [...postKeys.all, "detail"] as const,
  detail: (postId: number) => [...postKeys.details(), postId] as const,
  groupDetail: (groupId: string, postId: number) =>
    [...postKeys.details(), "group", groupId, postId] as const,
};

const toPostPage = (
  data: PostCursorPage & { pinnedPosts?: ApiPost[] },
): PostPage => ({
  posts: data.posts.map(mapApiPostToPostCard),
  pinnedPosts: (data.pinnedPosts ?? []).map(mapApiPostToPostCard),
  nextCursor: data.hasMore ? data.nextCursor : null,
});

const infiniteOptions = {
  initialPageParam: undefined as string | undefined,
  getNextPageParam: (lastPage: PostPage) => lastPage.nextCursor ?? undefined,
};

export const flattenPosts = (data?: InfiniteData<PostPage>) => {
  const seen = new Set<number>();
  const posts: Post[] = [];

  for (const page of data?.pages ?? []) {
    for (const post of page.posts) {
      if (seen.has(post.id)) continue;
      seen.add(post.id);
      posts.push(post);
    }
  }

  return posts;
};

export const firstPagePinned = (data?: InfiniteData<PostPage>) =>
  data?.pages[0]?.pinnedPosts ?? [];

export const useFeedPostsQuery = (sort: FeedSort) =>
  useInfiniteQuery({
    queryKey: postKeys.feed(sort),
    queryFn: async ({ pageParam }) =>
      toPostPage((await PostsApi.getPostInNewFeed(pageParam, PAGE_SIZE, sort)).data),
    ...infiniteOptions,
  });

export const useGroupPostsQuery = (groupId: string | undefined) =>
  useInfiniteQuery({
    queryKey: postKeys.group(groupId ?? ""),
    queryFn: async ({ pageParam }) =>
      toPostPage((await groupApi.getPost(groupId!, pageParam, PAGE_SIZE)).data),
    enabled: Boolean(groupId),
    ...infiniteOptions,
  });

export const useSavedPostsQuery = () =>
  useInfiniteQuery({
    queryKey: postKeys.saved(),
    queryFn: async ({ pageParam }) =>
      toPostPage((await PostsApi.getSavedPosts(pageParam, PAGE_SIZE)).data),
    ...infiniteOptions,
  });

export const useUserPostsQuery = (userId: number) =>
  useInfiniteQuery({
    queryKey: postKeys.user(userId),
    queryFn: async ({ pageParam }) =>
      toPostPage(
        (await PostsApi.getUserPosts(userId, pageParam, PAGE_SIZE)).data,
      ),
    enabled: Number.isFinite(userId) && userId > 0,
    ...infiniteOptions,
  });

export const usePostDetailQuery = (postId: number | undefined) =>
  useQuery({
    queryKey: postKeys.detail(postId ?? 0),
    queryFn: async () =>
      mapApiPostToPostCard((await PostsApi.getPostById(String(postId))).data),
    enabled: Boolean(postId),
  });

export const useGroupPostDetailQuery = (
  groupId: string | undefined,
  postId: number | undefined,
) =>
  useQuery({
    queryKey: postKeys.groupDetail(groupId ?? "", postId ?? 0),
    queryFn: async () =>
      mapApiPostToPostCard(
        (await groupApi.getGroupPostDetail(groupId!, String(postId))).data,
      ),
    enabled: Boolean(groupId && postId),
  });

const patchPage = (
  page: PostPage,
  postId: number,
  update: (post: Post) => Post | null,
): PostPage => {
  const apply = (posts: Post[]) =>
    posts.flatMap((post) => {
      if (post.id !== postId) return [post];
      const next = update(post);
      return next ? [next] : [];
    });

  return {
    ...page,
    posts: apply(page.posts),
    pinnedPosts: apply(page.pinnedPosts),
  };
};

export const updatePostInCache = (
  queryClient: QueryClient,
  postId: number,
  update: (post: Post) => Post | null,
) => {
  queryClient.setQueriesData<InfiniteData<PostPage>>(
    { queryKey: postKeys.lists() },
    (data) =>
      data && {
        ...data,
        pages: data.pages.map((page) => patchPage(page, postId, update)),
      },
  );

  queryClient.setQueriesData<Post>(
    { queryKey: postKeys.details() },
    (post) => (post && post.id === postId ? (update(post) ?? post) : post),
  );
};

export const patchPostInCache = (
  queryClient: QueryClient,
  postId: number,
  patch: Partial<Post>,
) => updatePostInCache(queryClient, postId, (post) => ({ ...post, ...patch }));

export const removePostFromCache = (queryClient: QueryClient, postId: number) => {
  updatePostInCache(queryClient, postId, () => null);
  queryClient.removeQueries({ queryKey: postKeys.detail(postId) });
};

export const invalidatePostLists = (queryClient: QueryClient) =>
  queryClient.invalidateQueries({ queryKey: postKeys.lists() });
