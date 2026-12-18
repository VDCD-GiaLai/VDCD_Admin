"use client";

import React, { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@heroui/react";
import { AppButton, FormInput, FormSwitch, Spinner, useToast } from "@/components/ui";
import { usePermission } from "@/hooks/usePermission";
import {
  useMegaMenuAdmin,
  useUpdateMegaMenuActivities,
} from "@/features/mega-menu/api";
import { usePrograms } from "@/features/programs/api";
import type { MegaMenuActivityItem } from "@/types/mega-menu";

function createEmptyActivity(order: number): MegaMenuActivityItem {
  return {
    id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    label: "",
    href: "/programs",
    order,
    isActive: true,
    programId: null,
  };
}

export default function MegaMenuActivitiesPage() {
  const { toast } = useToast();
  const canUpdate = usePermission("mega-menu:update");
  const { data, isLoading } = useMegaMenuAdmin();
  const { data: programsData } = usePrograms({ limit: 100 });
  const updateMutation = useUpdateMegaMenuActivities();

  const [items, setItems] = useState<MegaMenuActivityItem[]>([]);
  const [isDirty, setIsDirty] = useState(false);

  useEffect(() => {
    if (data?.activities && !isDirty) {
      setItems(
        [...data.activities].sort((a, b) => a.order - b.order),
      );
    }
  }, [data, isDirty]);

  const programs = programsData?.items ?? [];

  const updateItem = (
    index: number,
    patch: Partial<MegaMenuActivityItem>,
  ) => {
    setItems((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, ...patch } : item)),
    );
    setIsDirty(true);
  };

  const handleAdd = () => {
    setItems((prev) => [...prev, createEmptyActivity(prev.length + 1)]);
    setIsDirty(true);
  };

  const handlePickProgram = (programId: string) => {
    const program = programs.find((p) => p.id === programId);
    if (!program) return;
    setItems((prev) => [
      ...prev,
      {
        id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        label: program.title,
        href: `/programs/${program.slug}`,
        order: prev.length + 1,
        isActive: true,
        programId: program.id,
      },
    ]);
    setIsDirty(true);
  };

  const handleRemove = (index: number) => {
    setItems((prev) =>
      prev
        .filter((_, idx) => idx !== index)
        .map((item, idx) => ({ ...item, order: idx + 1 })),
    );
    setIsDirty(true);
  };

  const handleMove = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= items.length) return;
    setItems((prev) => {
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return next.map((item, idx) => ({ ...item, order: idx + 1 }));
    });
    setIsDirty(true);
  };

  const handleSave = async () => {
    const cleaned = items
      .map((item, idx) => ({
        ...item,
        label: item.label.trim(),
        href: item.href.trim() || "/programs",
        order: idx + 1,
      }))
      .filter((item) => item.label.length > 0);

    try {
      await updateMutation.mutateAsync({ activities: cleaned });
      setItems(cleaned);
      setIsDirty(false);
      toast({
        color: "success",
        title: "Đã lưu Danh mục 1 (Hoạt động)",
      });
    } catch (err) {
      toast({
        color: "danger",
        title: "Lưu thất bại",
        description: err instanceof Error ? err.message : "Vui lòng thử lại.",
      });
    }
  };

  if (isLoading) {
    return (
      <div className="flex min-h-[320px] items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-text">
            Danh mục 1 — Quản lý cột Hoạt động
          </h1>
          <p className="mt-1 text-sm text-text-muted">
            Tuỳ chỉnh danh sách mục hiển thị ở cột bên trái (HOẠT ĐỘNG) trong
            Mega Menu ngoài website.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <AppButton
            variant="outline"
            onClick={handleAdd}
            disabled={!canUpdate}
          >
            + Thêm dòng mới
          </AppButton>
          <AppButton
            onClick={handleSave}
            disabled={!canUpdate || !isDirty || updateMutation.isPending}
            isLoading={updateMutation.isPending}
          >
            Lưu thay đổi
          </AppButton>
        </div>
      </div>

      {/* Quick pick from existing Programs */}
      {programs.length > 0 && (
        <Card className="border border-border bg-surface shadow-none">
          <CardContent className="flex flex-wrap items-center gap-3 p-4">
            <span className="text-sm font-medium text-text">
              Chọn nhanh từ Hoạt động có sẵn:
            </span>
            <select
              className="h-9 min-w-[260px] rounded-md border border-border bg-surface px-3 text-sm text-text focus:border-primary focus:outline-none"
              defaultValue=""
              disabled={!canUpdate}
              onChange={(e) => {
                if (e.target.value) {
                  handlePickProgram(e.target.value);
                  e.target.value = "";
                }
              }}
            >
              <option value="">-- Chọn hoạt động để thêm vào cột 1 --</option>
              {programs.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title} (/programs/{p.slug})
                </option>
              ))}
            </select>
          </CardContent>
        </Card>
      )}

      <Card className="border border-border bg-surface shadow-none">
        <CardHeader className="border-b border-border px-5 py-3.5">
          <CardTitle className="text-base font-semibold text-text">
            Danh sách cột Hoạt động ({items.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="divide-y divide-border p-0">
          {items.length === 0 ? (
            <div className="p-8 text-center text-sm text-text-muted">
              Chưa có mục nào. Bấm &quot;+ Thêm dòng mới&quot; hoặc chọn từ Hoạt
              động có sẵn.
            </div>
          ) : (
            items.map((item, index) => (
              <div
                key={item.id}
                className="flex flex-col gap-3 p-4 md:flex-row md:items-center"
              >
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="w-6 text-center text-xs font-semibold text-text-muted">
                    #{index + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleMove(index, -1)}
                    disabled={index === 0 || !canUpdate}
                    className="rounded border border-border px-2 py-1 text-xs hover:bg-surface-muted disabled:opacity-40 cursor-pointer"
                    title="Lên"
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    onClick={() => handleMove(index, 1)}
                    disabled={index === items.length - 1 || !canUpdate}
                    className="rounded border border-border px-2 py-1 text-xs hover:bg-surface-muted disabled:opacity-40 cursor-pointer"
                    title="Xuống"
                  >
                    ↓
                  </button>
                </div>

                <div className="grid flex-1 grid-cols-1 gap-3 md:grid-cols-2">
                  <FormInput
                    label="Tên hiển thị"
                    value={item.label}
                    onChange={(e) =>
                      updateItem(index, { label: e.target.value })
                    }
                    placeholder="VD: Ươm tạo khởi nghiệp sáng tạo"
                    disabled={!canUpdate}
                  />
                  <FormInput
                    label="Đường dẫn (URL)"
                    value={item.href}
                    onChange={(e) =>
                      updateItem(index, { href: e.target.value })
                    }
                    placeholder="/programs hoặc /programs/uom-tao"
                    disabled={!canUpdate}
                  />
                </div>

                <div className="flex items-center justify-between gap-4 md:justify-end shrink-0 pt-2 md:pt-5">
                  <FormSwitch
                    label="Hiện"
                    checked={item.isActive}
                    onChange={(e) =>
                      updateItem(index, { isActive: e.target.checked })
                    }
                    disabled={!canUpdate}
                  />
                  <button
                    type="button"
                    onClick={() => handleRemove(index)}
                    disabled={!canUpdate}
                    className="rounded-md px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-40 cursor-pointer"
                  >
                    Xoá
                  </button>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
