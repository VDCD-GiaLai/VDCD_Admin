import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { clientFetch } from "@/lib/api-client";
import type { PaginatedData, ApiErrorResponse } from "@/types/api";

export interface AuditLog {
  id: string;
  userEmail: string;
  action: "create" | "update" | "delete";
  resource: string;
  resourceId: string | null;
  label: string | null;
  createdAt: string;
  restoredAt: string | null;
  canRestore: boolean;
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

export function useRestoreAuditLog() {
  const queryClient = useQueryClient();

  return useMutation<{ message: string }, ApiErrorResponse, string>({
    mutationFn: (id) =>
      clientFetch<{ message: string }>(`/api/admin/audit-logs/${id}/restore`, { method: "POST" }),
    onSuccess: () => queryClient.invalidateQueries(),
  });
}
