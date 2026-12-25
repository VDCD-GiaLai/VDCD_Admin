"use client";

import { AppButton, Modal, ModalBody, ModalContent, ModalFooter, ModalHeader } from "@/components/ui";
import { useAuditLogDetail, type AuditLog } from "../api";
import { ACTIONS, OPS, RESOURCES } from "../labels";

function Value({ title, lines, tone }: { title: string; lines: string[]; tone: string }) {
  return (
    <div className={`min-w-0 rounded-md border border-border p-3 ${tone}`}>
      <p className="mb-1 text-xs font-semibold text-text-muted">{title}</p>
      {lines.length ? (
        lines.map((line, i) => (
          <p key={i} className="break-words text-sm text-text">
            {line}
          </p>
        ))
      ) : (
        <p className="text-sm text-text-muted">(trống)</p>
      )}
    </div>
  );
}

export function AuditDetailModal({ log, onClose }: { log: AuditLog | null; onClose: () => void }) {
  const { data, isLoading, error } = useAuditLogDetail(log?.id ?? null);

  return (
    <Modal isOpen={!!log} onClose={onClose} size="lg">
      <ModalContent>
        <ModalHeader>Chi tiết thao tác</ModalHeader>
        <ModalBody>
          {log && (
            <div className="max-h-[60vh] space-y-4 overflow-y-auto">
              <p className="text-sm text-text">
                <span className="font-medium">{log.userEmail}</span>{" "}
                {ACTIONS[log.action].label.toLowerCase()} mục{" "}
                {RESOURCES[log.resource] ?? log.resource} lúc{" "}
                {new Date(log.createdAt).toLocaleString("vi-VN")}
              </p>
              {isLoading && <p className="text-sm text-text-muted">Đang tải...</p>}
              {error && <p className="text-sm text-danger">Không tải được chi tiết.</p>}
              {data?.changes.length === 0 && (
                <p className="text-sm text-text-muted">
                  Thao tác này không lưu dữ liệu trước và sau.
                </p>
              )}
              {data?.changes.map((change, i) => (
                <section key={i} className="space-y-2">
                  <h3 className="font-semibold text-text">
                    {OPS[change.op]}: {change.title}
                  </h3>
                  {change.fields.map((field) => (
                    <div key={field.field} className="space-y-1">
                      <p className="text-sm font-medium text-text">{field.label}</p>
                      <div className="grid grid-cols-2 gap-2">
                        <Value title="Trước" lines={field.before} tone="bg-danger/5" />
                        <Value title="Sau" lines={field.after} tone="bg-success/5" />
                      </div>
                    </div>
                  ))}
                </section>
              ))}
            </div>
          )}
        </ModalBody>
        <ModalFooter>
          <AppButton variant="ghost" onClick={onClose}>
            Đóng
          </AppButton>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}
