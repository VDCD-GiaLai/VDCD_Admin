import type { SlideDetailBlogContent } from "./slide-detail-blog";
import type { SidebarConfig } from "./sidebar-config";

/**
 * Article — content module linked to Project/Program/Solution.
 * Maps to DB `article` table + /articles API.
 */
export interface Article {
  id: string;
  /** Có giá trị nghĩa là bản nháp bị từ chối */
  rejectedReason?: string | null;
  title: string;
  subtitle?: string | null;
  slug: string;
  order?: number;
  excerpt?: string | null;
  content: SlideDetailBlogContent | string | null;
  thumbnail: string | null;
  thumbnailFileId: string | null;
  category: string | null;
  tags: string | null;
  project: { id: string; title: string } | null;
  program: { id: string; title: string } | null;
  solution: { id: string; title: string } | null;
  sidebarConfig?: SidebarConfig | null;
  metaTitle: string | null;
  metaDescription: string | null;
  isPublished: boolean;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

