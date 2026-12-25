import type { Article } from "@/types/article";

/** Phải khớp AI_DRAFT_TAG ở backend */
const AI_DRAFT_TAG = "AI soạn";

export const BLOG_STATUS = {
  waiting: { label: "Chờ duyệt", className: "bg-warning/10 text-warning" },
  draft: { label: "Bản nháp", className: "bg-surface-muted text-text-muted" },
  published: { label: "Đã đăng", className: "bg-success/10 text-success" },
  rejected: { label: "Từ chối", className: "bg-danger/10 text-danger" },
} as const;

export type BlogStatus = keyof typeof BLOG_STATUS;

export const isAiPost = (article: Article) => !!article.tags?.includes(AI_DRAFT_TAG);

export function blogStatus(article: Article): BlogStatus {
  if (article.isPublished) return "published";
  if (article.rejectedReason) return "rejected";
  return isAiPost(article) ? "waiting" : "draft";
}
