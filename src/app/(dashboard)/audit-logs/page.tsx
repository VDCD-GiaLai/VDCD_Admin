"use client";

import { useState } from "react";
import { AppButton, Badge, useToast } from "@/components/ui";
import { DataTable, TablePagination } from "@/components/shared";
import type { ColumnDef } from "@/components/shared";
import { useAuditLogs, useRestoreAuditLog, type AuditLog } from "@/features/audit-logs/api";

const ACTIONS = {
  create: { label: "Tạo", color: "success" },
  update: { label: "Sửa", color: "warning" },
  delete: { label: "Xoá", color: "danger" },
} as const;

const RESOURCES: Record<string, string> = {
  articles: "Tin tức",
  programs: "Hoạt động",
  solutions: "Giải pháp",
  projects: "Dự án",
  "project-images": "Ảnh dự án",
  slides: "Slide",
  "slide-detail-blogs": "Bài viết slide",
  partners: "Đối tác",
  "page-banners": "Page banner",
  provinces: "Tỉnh thành",
  "operation-fields": "Lĩnh vực",
  jobs: "Tuyển dụng",
  leads: "Ứng viên",
  contacts: "Liên hệ",
  users: "Tài khoản",
  upload: "Thư viện ảnh",
  organization: "Về chúng tôi",
  "mega-menu": "Mega menu",
  auth: "Hồ sơ cá nhân",
};

export default function AuditLogsPage() {
  const { toast } = useToast();
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const { data, isLoading, error } = useAuditLogs(page, limit);
  const restore = useRestoreAuditLog();

  const handleRestore = (log: AuditLog) => {
    restore.mutate(log.id, {
      onSuccess: () =>
        toast({ title: "Đã khôi phục", description: log.label ?? "", color: "success" }),
      onError: (err) =>
        toast({ title: "Không khôi phục được", description: String(err.message), color: "danger" }),
    });
  };

  const columns: ColumnDef<AuditLog>[] = [
    {
      key: "createdAt",
      label: "THỜI GIAN",
      render: (log) => (
        <span className="text-text-muted">{new Date(log.createdAt).toLocaleString("vi-VN")}</span>
      ),
    },
    {
      key: "userEmail",
      label: "NGƯỜI THỰC HIỆN",
      render: (log) => <span className="font-medium text-text">{log.userEmail}</span>,
    },
    {
      key: "action",
      label: "THAO TÁC",
      render: (log) => (
        <Badge color={ACTIONS[log.action].color} variant="soft">
          {ACTIONS[log.action].label}
        </Badge>
      ),
    },
    {
      key: "resource",
      label: "MỤC",
      render: (log) => (
        <span className="text-text">{RESOURCES[log.resource] ?? log.resource}</span>
      ),
    },
    {
      key: "label",
      label: "NỘI DUNG",
      render: (log) => <span className="text-text-muted">{log.label ?? log.resourceId ?? ""}</span>,
    },
    {
      key: "restore",
      label: "KHÔI PHỤC",
      align: "center",
      render: (log) =>
        log.canRestore ? (
          <AppButton
            variant="ghost"
            size="sm"
            isLoading={restore.isPending && restore.variables === log.id}
            disabled={restore.isPending}
            onClick={() => handleRestore(log)}
          >
            Khôi phục
          </AppButton>
        ) : log.restoredAt ? (
          <span className="text-sm text-text-muted">Đã khôi phục</span>
        ) : null,
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-text">Lịch sử thao tác</h1>
        <p className="text-sm text-text-muted">Ai đã tạo, sửa, xoá gì và vào lúc nào</p>
      </div>

      <DataTable
        columns={columns}
        data={data?.items ?? []}
        keyExtractor={(item) => item.id}
        isLoading={isLoading}
        emptyContent={error ? "Không tải được lịch sử." : "Chưa có thao tác nào."}
      />

      <TablePagination
        currentPage={page}
        totalPages={data?.totalPages || 1}
        onPageChange={setPage}
        limit={limit}
        onLimitChange={(newLimit) => {
          setLimit(newLimit);
          setPage(1);
        }}
        label="Lịch sử thao tác"
        disabled={isLoading}
      />
    </div>
  );
}
