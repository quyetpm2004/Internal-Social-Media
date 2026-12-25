import { useEffect, useEffectEvent, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import Modal from "@/components/shared/Modal";
import PaginationBar from "@/components/shared/Pagination";
import {
  SearchField,
  SearchFilter,
  searchButtonClass,
} from "@/components/shared/SearchFilter";
import { adminApi } from "@/features/admin/api/admin.api";
import type { AdminPost, Pagination } from "@/features/admin/types/admin.type";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/shared/Table";
import { useTranslation } from "react-i18next";

function getErrorMessage(error: unknown): string {
  if (error && typeof error === "object" && "message" in error) {
    return String((error as { message: string }).message);
  }
  return "Unexpected error";
}

function getPostStatusLabel(status: string, t: (key: string) => string) {
  if (status === "ACTIVE") return t("common.active");
  if (status === "PENDING_REVIEW") return t("common.pendingReview");
  if (status === "HIDDEN") return t("pages.admin.commentHidden");
  return t("common.locked");
}

export default function AdminPostsPage() {
  const { t } = useTranslation();
  const [posts, setPosts] = useState<AdminPost[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [pinningId, setPinningId] = useState<number | null>(null);

  const fetchPosts = async (targetPage = page) => {
    setLoading(true);
    try {
      const res = await adminApi.getPosts({ page: targetPage, search });
      setPosts(res.data.posts);
      setPagination(res.data.pagination);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  const loadPosts = useEffectEvent(() => {
    fetchPosts();
  });

  useEffect(() => {
    loadPosts();
  }, [page]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    fetchPosts(1);
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeleteId) return;
    setDeletingId(confirmDeleteId);
    try {
      await adminApi.deletePost(confirmDeleteId);
      toast.success(t("pages.admin.postDeleted"));
      setConfirmDeleteId(null);
      fetchPosts();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setDeletingId(null);
    }
  };

  const handleTogglePin = async (post: AdminPost) => {
    setPinningId(post.id);
    try {
      await adminApi.pinPost(post.id, !post.isPinned);
      toast.success(
        t(
          post.isPinned ? "pages.admin.postUnpinned" : "pages.admin.postPinned",
        ),
      );
      setPosts((prev) =>
        prev.map((item) =>
          item.id === post.id ? { ...item, isPinned: !post.isPinned } : item,
        ),
      );
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setPinningId(null);
    }
  };

  return (
    <div>
      <h1 className="mb-6 text-2xl font-semibold">
        {t("pages.admin.postsTitle")}
      </h1>

      <SearchFilter>
        <form onSubmit={handleSearch} className="flex min-w-0 flex-1 gap-2">
          <SearchField
            placeholder={t("pages.admin.searchPostsPlaceholder")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="max-w-sm"
          />
          <Button type="submit" className={searchButtonClass}>
            {t("common.search")}
          </Button>
        </form>
      </SearchFilter>

      {loading ? (
        <div className="flex justify-center py-12">
          <Spinner />
        </div>
      ) : (
        <>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("common.content")}</TableHead>
                <TableHead>{t("common.author")}</TableHead>
                <TableHead>{t("common.group")}</TableHead>
                <TableHead>{t("common.status")}</TableHead>
                <TableHead className="text-right">
                  {t("common.actions")}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {posts.map((post) => (
                <TableRow key={post.id}>
                  <TableCell className="max-w-xs truncate">
                    {post.content.replace(/<[^>]*>/g, "")}
                  </TableCell>
                  <TableCell>{post.user.fullName}</TableCell>
                  <TableCell>
                    {post.group?.groupName ?? t("pages.admin.newsFeed")}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={post.status === "ACTIVE" ? "active" : "inactive"}
                    >
                      {getPostStatusLabel(post.status, t)}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <Button size="sm" variant="outline" asChild>
                        <Link to={`/admin/posts/${post.id}`}>
                          {t("common.details")}
                        </Link>
                      </Button>
                      {!post.group && post.status === "ACTIVE" && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={pinningId === post.id}
                          onClick={() => handleTogglePin(post)}
                        >
                          {t(
                            post.isPinned
                              ? "pages.admin.unpinPost"
                              : "pages.admin.pinPost",
                          )}
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="locked"
                        disabled={deletingId === post.id}
                        onClick={() => setConfirmDeleteId(post.id)}
                      >
                        {t("common.delete")}
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          {pagination && (
            <PaginationBar pagination={pagination} onPageChange={setPage} />
          )}
        </>
      )}

      <Modal
        open={confirmDeleteId !== null}
        title={t("pages.admin.deletePostTitle")}
        description={t("pages.admin.deletePostDescription")}
        confirmText={t("common.delete")}
        loading={deletingId !== null}
        variant="danger"
        onClose={() => setConfirmDeleteId(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
