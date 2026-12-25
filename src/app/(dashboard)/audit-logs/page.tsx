"use client";

import { useState } from "react";
import { AppButton, Badge, useToast } from "@/components/ui";
import { DataTable, TablePagination } from "@/components/shared";
import type { ColumnDef } from "@/components/shared";
import { Modal, ModalBody, ModalContent, ModalFooter, ModalHeader } from "@/components/ui";
import { useAuditLogs, useRevertAuditLog, type AuditLog } from "@/features/audit-logs/api";
import { AuditDetailModal } from "@/features/audit-logs/components/AuditDetailModal";
import { ACTIONS, RESOURCES } from "@/features/audit-logs/labels";

export default function AuditLogsPage() {
  const { toast } = useToast();
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const { data, isLoading, error } = useAuditLogs(page, limit);
  const revert = useRevertAuditLog();
  const [detail, setDetail] = useState<AuditLog | null>(null);
  const [conflict, setConflict] = useState<{ log: AuditLog; message: string } | null>(null);

  const handleRevert = (log: AuditLog, force = false) => {
    revert.mutate(
      { log, force },
      {
        onSuccess: () => {
          setConflict(null);
          toast({ title: "Đã hoàn tác", description: log.label ?? "", color: "success" });
        },
        onError: (err) => {
          // Có người sửa sau thao tác này: hỏi lại trước khi ghi đè
          if (err.status === 409 && log.canUndo && !force) {
            setConflict({ log, message: err.message });
            return;
          }
          setConflict(null);
          toast({ title: "Không hoàn tác được", description: err.message, color: "danger" });
        },
      },
    );
  };

  const columns: ColumnDef<AuditLog>[] = [
    {
      key: "who",
      label: "NGƯỜI THỰC HIỆN",
      render: (log) => (
        <div>
          <p className="font-medium text-text">{log.userEmail}</p>
          <p className="text-xs text-text-muted">
            {new Date(log.createdAt).toLocaleString("vi-VN")}
          </p>
        </div>
      ),
    },
    {
      key: "action",
      label: "THAO TÁC",
      render: (log) => (
        <div className="space-y-1">
          <Badge color={ACTIONS[log.action].color} variant="soft">
            {ACTIONS[log.action].label}
          </Badge>
          <p className="text-xs text-text-muted">{RESOURCES[log.resource] ?? log.resource}</p>
        </div>
      ),
    },
    {
      key: "label",
      label: "NỘI DUNG",
      render: (log) => (
        <div>
          <p className="text-text">{log.label ?? log.resourceId ?? ""}</p>
          {log.summary && <p className="text-xs text-text-muted">Đã đổi: {log.summary}</p>}
          {log.changeCount > 1 && (
            <p className="text-xs text-text-muted">{log.changeCount} bản ghi bị ảnh hưởng</p>
          )}
        </div>
      ),
    },
    {
      key: "actions",
      label: "",
      align: "center",
      render: (log) => (
        <div className="flex flex-col items-center gap-1">
          <AppButton variant="ghost" size="sm" onClick={() => setDetail(log)}>
            Chi tiết
          </AppButton>
          {log.canUndo || log.canRestore ? (
            <AppButton
              variant="ghost"
              size="sm"
              isLoading={revert.isPending && revert.variables?.log.id === log.id}
              disabled={revert.isPending}
              onClick={() => handleRevert(log)}
            >
              Hoàn tác
            </AppButton>
          ) : log.restoredAt ? (
            <span className="text-sm text-text-muted">Đã hoàn tác</span>
          ) : null}
        </div>
      ),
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

      <AuditDetailModal log={detail} onClose={() => setDetail(null)} />

      <Modal isOpen={!!conflict} onClose={() => setConflict(null)}>
        <ModalContent>
          <ModalHeader>Ghi đè thay đổi mới hơn?</ModalHeader>
          <ModalBody>
            <p className="text-sm text-text">{conflict?.message}.</p>
          </ModalBody>
          <ModalFooter>
            <AppButton variant="ghost" onClick={() => setConflict(null)}>
              Huỷ
            </AppButton>
            <AppButton
              color="danger"
              isLoading={revert.isPending}
              onClick={() => conflict && handleRevert(conflict.log, true)}
            >
              Vẫn hoàn tác
            </AppButton>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </div>
  );
}
