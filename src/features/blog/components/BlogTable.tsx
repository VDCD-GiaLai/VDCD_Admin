"use client";

import Link from "next/link";
import { format } from "date-fns";
import { AppButton } from "@/components/ui";
import type { Article } from "@/types/article";
import { BLOG_STATUS, blogStatus, isAiPost } from "../status";

interface BlogTableProps {
  posts: Article[];
  canUpdate: boolean;
  canDelete: boolean;
  busy: boolean;
  onPublish: (article: Article, publish: boolean) => void;
  onReject: (article: Article) => void;
  onRestore: (article: Article) => void;
  onDelete: (article: Article) => void;
}

export function BlogTable({
  posts,
  canUpdate,
  canDelete,
  busy,
  onPublish,
  onReject,
  onRestore,
  onDelete,
}: BlogTableProps) {
  return (
    <div className="overflow-x-auto rounded-lg border border-border bg-surface shadow-sm">
      <table className="w-full min-w-[720px] text-left text-sm">
        <thead className="border-b border-border bg-surface-muted/50 text-xs text-text-muted">
          <tr>
            <th className="w-20 px-3 py-2.5">Ảnh</th>
            <th className="px-3 py-2.5">Tiêu đề</th>
            <th className="w-28 px-3 py-2.5">Nguồn gốc</th>
            <th className="w-32 px-3 py-2.5">Trạng thái</th>
            <th className="w-64 px-3 py-2.5 text-right">Thao tác</th>
          </tr>
        </thead>
        <tbody>
          {posts.map((article) => {
            const status = blogStatus(article);
            return (
              <tr
                key={article.id}
                className="border-b border-border last:border-b-0 hover:bg-surface-muted/50"
              >
                <td className="px-3 py-2.5">
                  <div className="h-12 w-16 overflow-hidden rounded-md border border-border bg-surface-muted">
                    {article.thumbnail && (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img src={article.thumbnail} alt="" className="h-full w-full object-cover" />
                    )}
                  </div>
                </td>
                <td className="px-3 py-2.5">
                  <p className="font-medium text-text">{article.title}</p>
                  <p className="mt-0.5 text-xs text-text-muted">
                    {format(new Date(article.createdAt), "dd/MM/yyyy")}
                    {status === "rejected" && ` · Lý do: ${article.rejectedReason}`}
                  </p>
                </td>
                <td className="px-3 py-2.5 text-text-muted">
                  {isAiPost(article) ? "AI" : "Thủ công"}
                </td>
                <td className="px-3 py-2.5">
                  <span className={`rounded px-2 py-0.5 text-xs font-medium ${BLOG_STATUS[status].className}`}>
                    {BLOG_STATUS[status].label}
                  </span>
                </td>
                <td className="px-3 py-2.5">
                  <div className="flex justify-end gap-1">
                    <Link
                      href={`/blog/${article.id}`}
                      className="whitespace-nowrap rounded-md px-2 py-1 text-xs font-medium text-primary hover:bg-primary/10"
                    >
                      Xem, sửa
                    </Link>
                    {canUpdate && (status === "waiting" || status === "draft") && (
                      <AppButton size="sm" disabled={busy} onClick={() => onPublish(article, true)}>
                        {status === "waiting" ? "Duyệt" : "Đăng"}
                      </AppButton>
                    )}
                    {canUpdate && status === "waiting" && (
                      <AppButton size="sm" variant="ghost" onClick={() => onReject(article)}>
                        Từ chối
                      </AppButton>
                    )}
                    {canUpdate && status === "published" && (
                      <AppButton size="sm" variant="ghost" disabled={busy} onClick={() => onPublish(article, false)}>
                        Gỡ
                      </AppButton>
                    )}
                    {canUpdate && status === "rejected" && (
                      <AppButton size="sm" variant="ghost" onClick={() => onRestore(article)}>
                        Khôi phục
                      </AppButton>
                    )}
                    {canDelete && status !== "published" && (
                      <AppButton size="sm" variant="ghost" onClick={() => onDelete(article)}>
                        Xóa
                      </AppButton>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
