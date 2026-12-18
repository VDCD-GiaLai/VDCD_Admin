"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@heroui/react";
import { AppButton, FormInput, FormSwitch, Spinner, useToast } from "@/components/ui";
import { usePermission } from "@/hooks/usePermission";
import {
  useMegaMenuAdmin,
  useUpdateMegaMenuSolutions,
} from "@/features/mega-menu/api";
import { useSolutions } from "@/features/solutions/api";
import type { MegaMenuSolutionItem } from "@/types/mega-menu";

function toSlug(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function createEmptySolution(order: number): MegaMenuSolutionItem {
  const uid = `sol-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  return {
    id: uid,
    name: "",
    slug: uid,
    order,
    isActive: true,
    solutionId: null,
    sections: [],
    cta: { label: "Xem giải pháp", href: "/solution" },
  };
}

export default function MegaMenuSolutionsPage() {
  const { toast } = useToast();
  const canUpdate = usePermission("mega-menu:update");
  const { data, isLoading } = useMegaMenuAdmin();
  const { data: solutionsData } = useSolutions({ limit: 100 });
  const updateMutation = useUpdateMegaMenuSolutions();

  const [draftItems, setDraftItems] = useState<MegaMenuSolutionItem[] | null>(
    null,
  );
  const [draftDefaultId, setDraftDefaultId] = useState<
    string | null | undefined
  >(undefined);

  const items = useMemo(
    () =>
      draftItems ??
      [...(data?.solutions ?? [])].sort((a, b) => a.order - b.order),
    [draftItems, data?.solutions],
  );
  const defaultId =
    draftDefaultId !== undefined
      ? draftDefaultId
      : (data?.defaultSolutionId ?? data?.solutions[0]?.id ?? null);
  const isDirty = draftItems !== null || draftDefaultId !== undefined;

  const existingSolutions = solutionsData?.items ?? [];

  const updateItem = (
    index: number,
    patch: Partial<MegaMenuSolutionItem>,
  ) => {
    setDraftItems((prev) =>
      (prev ?? items).map((item, idx) =>
        idx === index ? { ...item, ...patch } : item,
      ),
    );
  };

  const handleAdd = () => {
    const next = createEmptySolution(items.length + 1);
    setDraftItems((prev) => [...(prev ?? items), next]);
    if (!defaultId) setDraftDefaultId(next.id);
  };

  const handlePickSolution = (solutionId: string) => {
    const sol = existingSolutions.find((s) => s.id === solutionId);
    if (!sol) return;
    const newItem: MegaMenuSolutionItem = {
      id: sol.slug || `sol-${Date.now()}`,
      name: sol.title,
      slug: sol.slug,
      order: items.length + 1,
      isActive: true,
      solutionId: sol.id,
      sections: [],
      cta: {
        label: `Xem giải pháp ${sol.title}`,
        href: `/solution/${sol.slug}`,
      },
    };
    setDraftItems((prev) => [...(prev ?? items), newItem]);
    if (!defaultId) setDraftDefaultId(newItem.id);
  };

  const handleRemove = (index: number) => {
    const removed = items[index];
    const next = items
      .filter((_, idx) => idx !== index)
      .map((item, idx) => ({ ...item, order: idx + 1 }));
    setDraftItems(next);
    if (removed && defaultId === removed.id) {
      setDraftDefaultId(next[0]?.id ?? null);
    }
  };

  const handleMove = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= items.length) return;
    setDraftItems((prev) => {
      const next = [...(prev ?? items)];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return next.map((item, idx) => ({ ...item, order: idx + 1 }));
    });
  };

  const handleSave = async () => {
    const cleaned = items
      .map((item, idx) => {
        const name = item.name.trim();
        const slug = item.slug.trim() || toSlug(name) || item.id;
        return {
          id: item.id,
          name,
          slug,
          order: idx + 1,
          isActive: item.isActive,
          solutionId: item.solutionId ?? null,
          cta: {
            label: item.cta?.label?.trim() || `Xem giải pháp ${name}`,
            href: item.cta?.href?.trim() || "/solution",
          },
        };
      })
      .filter((item) => item.name.length > 0);

    try {
      await updateMutation.mutateAsync({
        solutions: cleaned,
        defaultSolutionId: defaultId,
      });
      setDraftItems(null);
      setDraftDefaultId(undefined);
      toast({
        color: "success",
        title: "Đã lưu Danh mục 2 (Giải pháp)",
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
            Danh mục 2 — Quản lý cột Giải pháp
          </h1>
          <p className="mt-1 text-sm text-text-muted">
            Tuỳ chỉnh danh sách giải pháp ở cột giữa (GIẢI PHÁP) và nút CTA mặc
            định. Nội dung chi tiết cột 3 được chỉnh ở{" "}
            <Link
              href="/mega-menu/details"
              className="font-medium text-primary underline"
            >
              Danh mục 3
            </Link>
            .
          </p>
        </div>
        <div className="flex items-center gap-2">
          <AppButton
            variant="outline"
            onClick={handleAdd}
            disabled={!canUpdate}
          >
            + Thêm giải pháp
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

      {existingSolutions.length > 0 && (
        <Card className="border border-border bg-surface shadow-none">
          <CardContent className="flex flex-wrap items-center gap-3 p-4">
            <span className="text-sm font-medium text-text">
              Chọn nhanh từ Giải pháp có sẵn:
            </span>
            <select
              className="h-9 min-w-[260px] rounded-md border border-border bg-surface px-3 text-sm text-text focus:border-primary focus:outline-none"
              defaultValue=""
              disabled={!canUpdate}
              onChange={(e) => {
                if (e.target.value) {
                  handlePickSolution(e.target.value);
                  e.target.value = "";
                }
              }}
            >
              <option value="">-- Chọn giải pháp để thêm vào cột 2 --</option>
              {existingSolutions.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title} (/solution/{s.slug})
                </option>
              ))}
            </select>
          </CardContent>
        </Card>
      )}

      <Card className="border border-border bg-surface shadow-none">
        <CardHeader className="border-b border-border px-5 py-3.5">
          <CardTitle className="text-base font-semibold text-text">
            Danh sách cột Giải pháp ({items.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="divide-y divide-border p-0">
          {items.length === 0 ? (
            <div className="p-8 text-center text-sm text-text-muted">
              Chưa có giải pháp nào trong menu.
            </div>
          ) : (
            items.map((item, index) => {
              const isDefault = defaultId === item.id;
              return (
                <div key={item.id} className="space-y-3 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <span className="w-6 text-center text-xs font-semibold text-text-muted">
                        #{index + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleMove(index, -1)}
                        disabled={index === 0 || !canUpdate}
                        className="rounded border border-border px-2 py-1 text-xs hover:bg-surface-muted disabled:opacity-40 cursor-pointer"
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMove(index, 1)}
                        disabled={index === items.length - 1 || !canUpdate}
                        className="rounded border border-border px-2 py-1 text-xs hover:bg-surface-muted disabled:opacity-40 cursor-pointer"
                      >
                        ↓
                      </button>
                      <button
                        type="button"
                        onClick={() => setDraftDefaultId(item.id)}
                        disabled={!canUpdate}
                        className={`rounded-full px-2.5 py-0.5 text-xs font-medium border transition-colors cursor-pointer ${
                          isDefault
                            ? "border-primary bg-primary/10 text-primary"
                            : "border-border text-text-muted hover:text-text"
                        }`}
                      >
                        {isDefault ? "★ Mặc định khi mở" : "Đặt làm mặc định"}
                      </button>
                    </div>

                    <div className="flex items-center gap-4">
                      <FormSwitch
                        id={`switch-solution-${item.id}`}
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

                  <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
                    <FormInput
                      label="Tên giải pháp (Cột 2)"
                      value={item.name}
                      onChange={(e) =>
                        updateItem(index, { name: e.target.value })
                      }
                      placeholder="VD: UAV"
                      disabled={!canUpdate}
                    />
                    <FormInput
                      label="Slug"
                      value={item.slug}
                      onChange={(e) =>
                        updateItem(index, { slug: e.target.value })
                      }
                      placeholder="VD: uav"
                      disabled={!canUpdate}
                    />
                    <FormInput
                      label="Nhãn nút CTA (Cột 3)"
                      value={item.cta?.label ?? ""}
                      onChange={(e) =>
                        updateItem(index, {
                          cta: { ...item.cta, label: e.target.value },
                        })
                      }
                      placeholder="VD: Xem giải pháp UAV"
                      disabled={!canUpdate}
                    />
                    <FormInput
                      label="Link nút CTA"
                      value={item.cta?.href ?? ""}
                      onChange={(e) =>
                        updateItem(index, {
                          cta: { ...item.cta, href: e.target.value },
                        })
                      }
                      placeholder="VD: /solution/uav"
                      disabled={!canUpdate}
                    />
                  </div>
                </div>
              );
            })
          )}
        </CardContent>
      </Card>
    </div>
  );
}
