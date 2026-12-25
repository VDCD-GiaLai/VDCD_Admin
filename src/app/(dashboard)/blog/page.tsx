"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AppButton,
  FormInput,
  Modal,
  ModalBody,
  ModalContent,
  ModalFooter,
  ModalHeader,
  Spinner,
  useToast,
} from "@/components/ui";
import { TablePagination } from "@/components/shared";
import { usePermission } from "@/hooks/usePermission";
import { useDeleteArticle, usePublishArticle } from "@/features/articles/api";
import {
  enablePush,
  useBlogPosts,
  useGenerateDrafts,
  useRejectPost,
} from "@/features/blog/api";
import { BlogDashboard } from "@/features/blog/components/BlogDashboard";
import { BlogTable } from "@/features/blog/components/BlogTable";
import { BLOG_STATUS, blogStatus, type BlogStatus } from "@/features/blog/status";
import type { Article } from "@/types/article";

export default function BlogPage() {
  const { toast } = useToast();
  const canCreate = usePermission("articles:create");
  const canUpdate = usePermission("articles:update");
  const canDelete = usePermission("articles:delete");
  const router = useRouter();
  const [view, setView] = useState<"posts" | "stats">("posts");
  const [status, setStatus] = useState<BlogStatus | "all">("all");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [rejecting, setRejecting] = useState<Article | null>(null);
  const [reason, setReason] = useState("");
  const [deleting, setDeleting] = useState<Article | null>(null);

  const { data, isLoading, isError } = useBlogPosts();
  const generate = useGenerateDrafts();
  const publish = usePublishArticle();
  const reject = useRejectPost();
  const remove = useDeleteArticle();

  const all = data?.items ?? [];
  const filtered = status === "all" ? all : all.filter((a) => blogStatus(a) === status);
  const totalPages = Math.max(1, Math.ceil(filtered.length / limit));
  const current = Math.min(page, totalPages);
  const posts = filtered.slice((current - 1) * limit, current * limit);
  const tabs: [BlogStatus | "all", string][] = [
    ["all", "Tất cả"],
    ...(Object.keys(BLOG_STATUS) as BlogStatus[]).map(
      (key): [BlogStatus, string] => [key, BLOG_STATUS[key].label],
    ),
  ];

  const fail = (title: string, error: Error) =>
    toast({ title, description: error.message, color: "danger" });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-text">Blog</h1>
          <p className="text-sm text-text-muted">
            {generate.isPending
              ? "Đang đọc tin và soạn bài, có thể mất 1 đến 2 phút. Vui lòng giữ trang này."
              : "Bài blog có trang riêng, không nằm trong danh sách tin tức. Kiểm tra số liệu và nguồn của bài AI soạn trước khi đăng."}
          </p>
        </div>
        {canCreate && (
          <div className="flex gap-2">
            <AppButton variant="outline" onClick={() => router.push("/blog/new")}>
              Viết bài
            </AppButton>
            <AppButton
              variant="ghost"
              onClick={() =>
                enablePush()
                  .then(() => toast({ title: "Đã bật thông báo", color: "success" }))
                  .catch((error: Error) => fail("Chưa bật được thông báo", error))
              }
            >
              Bật thông báo
            </AppButton>
            <AppButton
              isLoading={generate.isPending}
              onClick={() =>
                generate.mutate(undefined, {
                  onSuccess: ({ created, message }) =>
                    toast({ title: message, color: created.length ? "success" : "warning" }),
                  onError: (error) => fail("Tạo nháp thất bại", error),
                })
              }
            >
              Tạo nháp bằng AI
            </AppButton>
          </div>
        )}
      </div>

      <div role="tablist" className="flex gap-4 border-b border-border">
        {(
          [
            ["posts", "Bài viết"],
            ["stats", "Tự động hóa"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={view === key}
            onClick={() => setView(key)}
            className={`-mb-px border-b-2 px-1 pb-2 text-sm ${
              view === key
                ? "border-primary font-semibold text-text"
                : "border-transparent text-text-muted"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {view === "stats" ? (
        <BlogDashboard />
      ) : (
        <>
        <div className="flex flex-wrap gap-2">
          {tabs.map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={status === key}
              onClick={() => {
                setStatus(key);
                setPage(1);
              }}
              className={`rounded-md border border-border px-3 py-1 text-sm ${
                status === key ? "bg-surface-muted font-semibold text-text" : "text-text-muted"
              }`}
            >
              {label}{" "}
              {key === "all" ? all.length : all.filter((a) => blogStatus(a) === key).length}
            </button>
          ))}
        </div>

        {isLoading ? (
          <div className="flex justify-center py-12">
            <Spinner size="lg" />
          </div>
        ) : isError ? (
          <p className="py-12 text-center text-sm text-danger">Không tải được danh sách</p>
        ) : posts.length === 0 ? (
          <p className="py-12 text-center text-sm text-text-muted">Không có bài nào</p>
        ) : (
          <>
            <BlogTable
              posts={posts}
              canUpdate={canUpdate}
              canDelete={canDelete}
              busy={publish.isPending}
              onPublish={(article, isPublished) =>
                publish.mutate(
                  { id: article.id, isPublished },
                  { onError: (error) => fail("Chưa đổi được trạng thái", error) },
                )
              }
              onReject={(article) => {
                setRejecting(article);
                setReason("");
              }}
              onRestore={(article) =>
                reject.mutate(
                  { id: article.id, reason: null },
                  { onError: (error) => fail("Chưa khôi phục được", error) },
                )
              }
              onDelete={setDeleting}
            />
            <TablePagination
              currentPage={current}
              totalPages={totalPages}
              onPageChange={setPage}
              limit={limit}
              onLimitChange={(value) => {
                setLimit(value);
                setPage(1);
              }}
              label="bài"
            />
          </>
        )}
        </>
      )}

      <Modal isOpen={!!rejecting} onClose={() => setRejecting(null)}>
        <ModalContent>
          <ModalHeader>Từ chối bài viết</ModalHeader>
          <ModalBody>
            <FormInput
              label="Lý do"
              maxLength={500}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Chọn bên dưới hoặc tự nhập"
            />
            <div className="mt-2 flex flex-wrap gap-2">
              {["Ít liên quan", "Thiếu số liệu", "Trùng chủ đề", "Văn phong chưa đạt"].map((text) => (
                <AppButton key={text} size="sm" variant="ghost" onClick={() => setReason(text)}>
                  {text}
                </AppButton>
              ))}
            </div>
          </ModalBody>
          <ModalFooter>
            <AppButton variant="ghost" onClick={() => setRejecting(null)}>
              Huỷ
            </AppButton>
            <AppButton
              disabled={!reason.trim()}
              isLoading={reject.isPending}
              onClick={() =>
                reject.mutate(
                  { id: rejecting!.id, reason: reason.trim() },
                  {
                    onSuccess: () => setRejecting(null),
                    onError: (error) => fail("Chưa từ chối được", error),
                  },
                )
              }
            >
              Từ chối
            </AppButton>
          </ModalFooter>
        </ModalContent>
      </Modal>

      <Modal isOpen={!!deleting} onClose={() => setDeleting(null)}>
        <ModalContent>
          <ModalHeader>Xóa bài viết</ModalHeader>
          <ModalBody>
            <p className="text-sm text-text">Xóa “{deleting?.title}”?</p>
          </ModalBody>
          <ModalFooter>
            <AppButton variant="ghost" onClick={() => setDeleting(null)}>
              Huỷ
            </AppButton>
            <AppButton
              isLoading={remove.isPending}
              onClick={() =>
                remove.mutate(deleting!.id, {
                  onSuccess: () => setDeleting(null),
                  onError: (error) => fail("Chưa xóa được", error),
                })
              }
            >
              Xóa
            </AppButton>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </div>
  );
}
