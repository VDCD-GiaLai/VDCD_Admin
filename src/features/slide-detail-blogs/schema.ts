import { z } from "zod";
import { documentContentSchema } from "@/shared/content-editor/model/document.schema";

/** Bài viết Slide dùng chung định dạng khối với các loại nội dung khác. */
export { documentContentSchema as slideDetailBlogContentSchema };

// ─── Main Form Schema ────────────────────────────────────────

export const slideDetailBlogSchema = z.object({
  slideId: z.string().min(1, "Vui lòng chọn slide liên kết"),
  title: z
    .string()
    .min(1, "Tiêu đề không được để trống")
    .max(255, "Tiêu đề tối đa 255 ký tự"),
  subtitle: z.string().nullable().optional(),
  slug: z.string().optional(),
  excerpt: z.string().nullable().optional(),
  heroImageUrl: z.string().nullable().optional(),
  heroImageFileId: z.string().nullable().optional(),
  seoTitle: z
    .string()
    .max(255, "SEO Title tối đa 255 ký tự")
    .nullable()
    .optional(),
  metaDescription: z
    .string()
    .max(500, "Meta Description tối đa 500 ký tự")
    .nullable()
    .optional(),
  content: documentContentSchema,
  sidebarConfig: z.any().nullable().optional(),
  isPublished: z.boolean(),
});

export type SlideDetailBlogFormData = z.infer<typeof slideDetailBlogSchema>;
