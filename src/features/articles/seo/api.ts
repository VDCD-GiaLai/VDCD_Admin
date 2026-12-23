import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { clientFetch, ApiError } from "@/lib/api-client";
import type { WidgetBlock, WidgetItem } from "@/shared/content-editor/model/document.types";
import { articleKeys } from "../api";

export interface SeoWidgetConfig {
  enabled: boolean;
  kicker: string;
  title: string;
  variant: WidgetBlock["variant"];
  columns: number;
  showImage: boolean;
  position: number;
  solutionSlugs: string[];
  programCount: number;
  newsCount: number;
  pinned: { title: string; url: string; imageUrl?: string }[];
}

export interface SeoWidgetGroup {
  tag: string;
  articles: number;
  config: SeoWidgetConfig | null;
}

export interface SeoImportResult {
  name: string;
  slug?: string;
  title?: string;
  status: "new" | "exists" | "error";
  message?: string;
}

export const DEFAULT_CONFIG: SeoWidgetConfig = {
  enabled: true,
  kicker: "Khám phá thêm",
  title: "Giải pháp, hoạt động và tin tức",
  variant: "grid",
  columns: 3,
  showImage: true,
  position: 30,
  solutionSlugs: [],
  programCount: 2,
  newsCount: 3,
  pinned: [],
};

export function useSeoWidgets() {
  return useQuery<SeoWidgetGroup[]>({
    queryKey: [...articleKeys.all, "seo-widgets"],
    queryFn: () => clientFetch<SeoWidgetGroup[]>("/api/articles/seo-widgets"),
  });
}

export function useSaveSeoWidget() {
  const queryClient = useQueryClient();
  return useMutation<unknown, ApiError, { tag: string; config: SeoWidgetConfig }>({
    mutationFn: ({ tag, config }) =>
      clientFetch(`/api/articles/seo-widgets/${encodeURIComponent(tag)}`, {
        method: "PUT",
        body: JSON.stringify(config),
      }),
    // Bài SEO ghép widget lúc đọc nên mọi bản đệm bài viết đều cũ. Không nạp lại ngay:
    // trình soạn đang mở sẽ bị đặt lại form và mất phần chưa lưu.
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: articleKeys.all, refetchType: "none" });
      return queryClient.invalidateQueries({ queryKey: [...articleKeys.all, "seo-widgets"] });
    },
  });
}

export function usePreviewSeoWidget() {
  return useMutation<WidgetItem[], ApiError, SeoWidgetConfig>({
    mutationFn: (config) =>
      clientFetch<WidgetItem[]>("/api/articles/seo-widgets/preview", {
        method: "POST",
        body: JSON.stringify(config),
      }),
  });
}

export function importSeoFiles(
  tag: string,
  files: { name: string; html: string }[],
  dryRun: boolean,
) {
  return clientFetch<SeoImportResult[]>("/api/articles/seo-import", {
    method: "POST",
    body: JSON.stringify({ tag, files, dryRun }),
  });
}
