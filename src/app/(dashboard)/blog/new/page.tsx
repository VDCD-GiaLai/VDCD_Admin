"use client";

import { ArticleEditor } from "@/features/articles/editor/ArticleEditor";

export default function CreateBlogPage() {
  return <ArticleEditor mode="create" initial={{ category: "Blog" }} />;
}
