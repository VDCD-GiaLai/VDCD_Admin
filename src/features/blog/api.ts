import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { clientFetch, ApiError } from "@/lib/api-client";
import { articleKeys } from "@/features/articles/api";
import type { Article } from "@/types/article";
import type { PaginatedData } from "@/types/api";

/** Phải khớp BLOG_CATEGORY ở backend */
export const BLOG_CATEGORY = "Blog";

// ponytail: lấy tối đa 100 bài rồi lọc ở client; nhiều hơn thì lọc theo trạng thái ở backend
export function useBlogPosts(enabled = true) {
  const params = new URLSearchParams({ category: BLOG_CATEGORY, limit: "100" });
  return useQuery<PaginatedData<Article>>({
    queryKey: [...articleKeys.all, "blog"],
    queryFn: () => clientFetch<PaginatedData<Article>>(`/api/articles/all?${params}`),
    refetchInterval: 60_000,
    enabled,
  });
}

/** Từ chối (có lý do) hoặc khôi phục (null) */
export function useRejectPost() {
  const queryClient = useQueryClient();
  return useMutation<Article, ApiError, { id: string; reason: string | null }>({
    mutationFn: ({ id, reason }) =>
      clientFetch<Article>(`/api/articles/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ rejectedReason: reason }),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: articleKeys.all }),
  });
}

export function useGenerateDrafts() {
  const queryClient = useQueryClient();
  return useMutation<{ created: { id: string }[]; message: string }, ApiError>({
    mutationFn: () => clientFetch("/api/admin/articles/auto-draft", { method: "POST" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: articleKeys.all }),
  });
}

function toKeyBytes(base64Url: string) {
  const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
  return Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
}

/** Đăng ký nhận thông báo đẩy trên trình duyệt hiện tại */
export async function enablePush(): Promise<void> {
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
    throw new Error("Trình duyệt này không hỗ trợ thông báo đẩy");
  }
  if ((await Notification.requestPermission()) !== "granted") {
    throw new Error("Bạn chưa cho phép thông báo trong trình duyệt");
  }
  const { publicKey } = await clientFetch<{ publicKey: string | null }>(
    "/api/admin/articles/auto-draft/push-key",
  );
  if (!publicKey) throw new Error("Máy chủ chưa cấu hình khóa VAPID");

  await navigator.serviceWorker.register("/sw.js");
  const registration = await navigator.serviceWorker.ready;
  const subscription =
    (await registration.pushManager.getSubscription()) ??
    (await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: toKeyBytes(publicKey),
    }));
  await clientFetch("/api/admin/articles/auto-draft/subscribe", {
    method: "POST",
    body: JSON.stringify(subscription),
  });
}

export interface BlogStats {
  days: number;
  drafted: number;
  published: number;
  rejected: number;
  waiting: number;
  oldestWaitingDays: number;
  reasons: { reason: string; total: number }[];
  funnel: { views: number; clicks: number; contacts: number };
  sources: { name: string; drafted: number; published: number; rejected: number; views: number }[];
}

export function useBlogStats() {
  return useQuery<BlogStats>({
    queryKey: [...articleKeys.all, "blog-stats"],
    queryFn: () => clientFetch<BlogStats>("/api/admin/articles/auto-draft/stats"),
  });
}
