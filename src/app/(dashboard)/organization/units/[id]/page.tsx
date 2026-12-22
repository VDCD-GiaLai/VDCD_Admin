"use client";

import { useParams, useRouter } from "next/navigation";
import { Spinner, AppButton } from "@/components/ui";
import { useSolution } from "@/features/solutions/api";
import { SolutionEditor } from "@/features/solutions/editor/SolutionEditor";

const BACK_HREF = "/organization?tab=ecosystem";

/** Soạn bài chi tiết của một đơn vị thành viên (dùng chung trình soạn thảo với Giải pháp). */
export default function EditUnitArticlePage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { data: solution, isLoading } = useSolution(id);

  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  if (!solution) {
    return (
      <div className="space-y-4 py-16 text-center">
        <p className="text-sm text-text-muted">
          Không tìm thấy bài viết của đơn vị.
        </p>
        <AppButton variant="ghost" onClick={() => router.push(BACK_HREF)}>
          Quay lại danh sách
        </AppButton>
      </div>
    );
  }

  return (
    <SolutionEditor
      mode="edit"
      solution={solution}
      exitHref={BACK_HREF}
      heading={`Sửa bài đơn vị: ${solution.title}`}
    />
  );
}
