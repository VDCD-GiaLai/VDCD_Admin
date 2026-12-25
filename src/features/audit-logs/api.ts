import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { clientFetch, type ApiError } from "@/lib/api-client";
import type { PaginatedData } from "@/types/api";

export interface AuditLog {
  id: string;
  userEmail: string;
  path: string;
  summary: string;
  changeCount: number;
  canUndo: boolean;
  action: "create" | "update" | "delete" | "undo";
  resource: string;
  resourceId: string | null;
  label: string | null;
  createdAt: string;
  restoredAt: string | null;
  canRestore: boolean;
}

export interface AuditChange {
  op: "insert" | "update" | "delete";
  table: string;
  title: string;
  fields: { field: string; label: string; before: string[]; after: string[] }[];
}

export const auditLogKeys = {
  all: ["audit-logs"] as const,
  list: (page: number, limit: number) => [...auditLogKeys.all, page, limit] as const,
};

export function useAuditLogs(page: number, limit: number) {
  return useQuery({
    queryKey: auditLogKeys.list(page, limit),
    queryFn: () =>
      clientFetch<PaginatedData<AuditLog>>(`/api/admin/audit-logs?page=${page}&limit=${limit}`),
    placeholderData: (prev) => prev,
    refetchOnMount: "always",
  });
}

export function useAuditLogDetail(id: string | null) {
  return useQuery({
    queryKey: [...auditLogKeys.all, "detail", id],
    queryFn: () =>
      clientFetch<AuditLog & { changes: AuditChange[] }>(`/api/admin/audit-logs/${id}`),
    enabled: !!id,
  });
}

/** Hoàn tác theo log thay đổi, hoặc khôi phục từ bản chụp với mục chưa có trigger */
export function useRevertAuditLog() {
  const queryClient = useQueryClient();

  return useMutation<{ message: string }, ApiError, { log: AuditLog; force?: boolean }>({
    mutationFn: ({ log, force }) =>
      clientFetch<{ message: string }>(
        `/api/admin/audit-logs/${log.id}/${log.canUndo ? "undo" : "restore"}`,
        { method: "POST", body: JSON.stringify(log.canUndo ? { force: !!force } : {}) },
      ),
    onSuccess: () => queryClient.invalidateQueries(),
  });
}
