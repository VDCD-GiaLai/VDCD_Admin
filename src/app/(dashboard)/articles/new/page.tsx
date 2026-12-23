import { ArticleEditor } from "@/features/articles/editor/ArticleEditor";

/**
 * Create Article page — UC-ART-02.
 * Uses unified 4-tab Article Editor (Thông tin, Nội dung, Đọc bài, Trực quan).
 */
export default async function CreateArticlePage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; tags?: string }>;
}) {
  const { category, tags } = await searchParams;
  return <ArticleEditor mode="create" initial={{ category, tags }} />;
}
