"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@heroui/react";
import { AppButton, FormInput, Spinner, useToast } from "@/components/ui";
import { usePermission } from "@/hooks/usePermission";
import {
  useMegaMenuAdmin,
  useUpdateMegaMenuDetails,
} from "@/features/mega-menu/api";
import type {
  MegaMenuSolutionCta,
  MegaMenuSolutionSection,
} from "@/types/mega-menu";

export default function MegaMenuDetailsPage() {
  const { toast } = useToast();
  const canUpdate = usePermission("mega-menu:update");
  const { data, isLoading } = useMegaMenuAdmin();
  const updateMutation = useUpdateMegaMenuDetails();

  const solutions = useMemo(() => data?.solutions ?? [], [data?.solutions]);
  const [selectedIdState, setSelectedIdState] = useState<string>("");
  const [draftSections, setDraftSections] = useState<
    MegaMenuSolutionSection[] | null
  >(null);
  const [draftCta, setDraftCta] = useState<MegaMenuSolutionCta | null>(null);

  const selectedId =
    selectedIdState || (data?.defaultSolutionId ?? solutions[0]?.id ?? "");
  const currentSolution = solutions.find((s) => s.id === selectedId);

  const sections = useMemo<MegaMenuSolutionSection[]>(() => {
    if (draftSections !== null) return draftSections;
    if (!currentSolution) return [];
    return (currentSolution.sections ?? []).map((sec) => ({
      title: sec.title,
      items: (sec.items ?? []).map((it) =>
        typeof it === "string" ? { label: it, href: "" } : { ...it },
      ),
    }));
  }, [draftSections, currentSolution]);

  const cta = useMemo<MegaMenuSolutionCta>(() => {
    if (draftCta !== null) return draftCta;
    return {
      label:
        currentSolution?.cta?.label ??
        `Xem giải pháp ${currentSolution?.name ?? ""}`,
      href: currentSolution?.cta?.href ?? "/solution",
    };
  }, [draftCta, currentSolution]);

  const isDirty = draftSections !== null || draftCta !== null;

  const handleSelectSolution = (id: string) => {
    setDraftSections(null);
    setDraftCta(null);
    setSelectedIdState(id);
  };

  const handleAddSection = () => {
    setDraftSections((prev) => [
      ...(prev ?? sections),
      { title: "Nhóm mục mới", items: [{ label: "", href: "" }] },
    ]);
  };

  const handleRemoveSection = (secIdx: number) => {
    setDraftSections((prev) =>
      (prev ?? sections).filter((_, idx) => idx !== secIdx),
    );
  };

  const handleSectionTitleChange = (secIdx: number, title: string) => {
    setDraftSections((prev) =>
      (prev ?? sections).map((sec, idx) =>
        idx === secIdx ? { ...sec, title } : sec,
      ),
    );
  };

  const handleAddItem = (secIdx: number) => {
    setDraftSections((prev) =>
      (prev ?? sections).map((sec, idx) =>
        idx === secIdx
          ? { ...sec, items: [...sec.items, { label: "", href: "" }] }
          : sec,
      ),
    );
  };

  const handleItemChange = (
    secIdx: number,
    itemIdx: number,
    field: "label" | "href",
    value: string,
  ) => {
    setDraftSections((prev) =>
      (prev ?? sections).map((sec, idx) =>
        idx === secIdx
          ? {
              ...sec,
              items: sec.items.map((it, i) =>
                i === itemIdx ? { ...it, [field]: value } : it,
              ),
            }
          : sec,
      ),
    );
  };

  const handleRemoveItem = (secIdx: number, itemIdx: number) => {
    setDraftSections((prev) =>
      (prev ?? sections).map((sec, idx) =>
        idx === secIdx
          ? { ...sec, items: sec.items.filter((_, i) => i !== itemIdx) }
          : sec,
      ),
    );
  };

  const handleMoveItem = (
    secIdx: number,
    itemIdx: number,
    direction: -1 | 1,
  ) => {
    setDraftSections((prev) =>
      (prev ?? sections).map((sec, idx) => {
        if (idx !== secIdx) return sec;
        const target = itemIdx + direction;
        if (target < 0 || target >= sec.items.length) return sec;
        const nextItems = [...sec.items];
        const [moved] = nextItems.splice(itemIdx, 1);
        nextItems.splice(target, 0, moved);
        return { ...sec, items: nextItems };
      }),
    );
  };

  const handleSave = async () => {
    if (!selectedId) return;
    const cleanedSections = sections
      .map((sec) => ({
        title: sec.title.trim(),
        items: sec.items
          .map((it) => ({
            label: it.label.trim(),
            href: it.href?.trim() || undefined,
          }))
          .filter((it) => it.label.length > 0),
      }))
      .filter((sec) => sec.title.length > 0 || sec.items.length > 0);

    try {
      await updateMutation.mutateAsync({
        solutionId: selectedId,
        sections: cleanedSections,
        cta: {
          label:
            cta.label.trim() || `Xem giải pháp ${currentSolution?.name ?? ""}`,
          href: cta.href.trim() || "/solution",
        },
      });
      setDraftSections(null);
      setDraftCta(null);
      toast({
        color: "success",
        title: `Đã lưu chi tiết cho ${currentSolution?.name ?? "giải pháp"}`,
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
            Danh mục 3 — Quản lý cột nội dung chi tiết
          </h1>
          <p className="mt-1 text-sm text-text-muted">
            Chọn một giải pháp bên dưới để chỉnh danh sách mục con và nút CTA
            hiển thị ở cột bên phải.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <AppButton
            variant="outline"
            onClick={handleAddSection}
            disabled={!canUpdate || !currentSolution}
          >
            + Thêm nhóm mục
          </AppButton>
          <AppButton
            onClick={handleSave}
            disabled={
              !canUpdate || !isDirty || !selectedId || updateMutation.isPending
            }
            isLoading={updateMutation.isPending}
          >
            Lưu thay đổi
          </AppButton>
        </div>
      </div>

      {/* Solution selector pills */}
      {solutions.length === 0 ? (
        <Card className="border border-border bg-surface shadow-none">
          <CardContent className="p-6 text-sm text-text-muted">
            Chưa có giải pháp nào ở Danh mục 2. Vui lòng thêm giải pháp tại{" "}
            <Link
              href="/mega-menu/solutions"
              className="font-medium text-primary underline"
            >
              Danh mục 2
            </Link>{" "}
            trước.
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            {solutions.map((sol) => {
              const active = sol.id === selectedId;
              return (
                <button
                  key={sol.id}
                  type="button"
                  onClick={() => handleSelectSolution(sol.id)}
                  className={`rounded-lg border px-4 py-2 text-sm font-medium transition-colors cursor-pointer ${
                    active
                      ? "border-primary bg-primary text-primary-fg shadow-2xs"
                      : "border-border bg-surface text-text hover:bg-surface-muted"
                  }`}
                >
                  {sol.name}
                </button>
              );
            })}
          </div>

          {currentSolution && (
            <div className="space-y-4">
              {sections.map((section, secIdx) => (
                <Card
                  key={secIdx}
                  className="border border-border bg-surface shadow-none"
                >
                  <CardHeader className="flex flex-row items-center justify-between gap-3 border-b border-border px-5 py-3">
                    <div className="flex-1 max-w-md">
                      <FormInput
                        label="Tiêu đề nhóm (tùy chọn)"
                        value={section.title}
                        onChange={(e) =>
                          handleSectionTitleChange(secIdx, e.target.value)
                        }
                        placeholder="VD: Ứng dụng nổi bật"
                        disabled={!canUpdate}
                      />
                    </div>
                    <div className="flex items-center gap-2 pt-5">
                      <AppButton
                        size="sm"
                        variant="outline"
                        onClick={() => handleAddItem(secIdx)}
                        disabled={!canUpdate}
                      >
                        + Thêm dòng
                      </AppButton>
                      <button
                        type="button"
                        onClick={() => handleRemoveSection(secIdx)}
                        disabled={!canUpdate}
                        className="rounded-md px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-40 cursor-pointer"
                      >
                        Xoá nhóm
                      </button>
                    </div>
                  </CardHeader>
                  <CardContent className="divide-y divide-border p-0">
                    {section.items.length === 0 ? (
                      <div className="p-4 text-center text-sm text-text-muted">
                        Chưa có dòng nào trong nhóm này.
                      </div>
                    ) : (
                      section.items.map((item, itemIdx) => (
                        <div
                          key={itemIdx}
                          className="flex flex-col gap-3 p-4 md:flex-row md:items-center"
                        >
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                handleMoveItem(secIdx, itemIdx, -1)
                              }
                              disabled={itemIdx === 0 || !canUpdate}
                              className="rounded border border-border px-2 py-1 text-xs hover:bg-surface-muted disabled:opacity-40 cursor-pointer"
                            >
                              ↑
                            </button>
                            <button
                              type="button"
                              onClick={() => handleMoveItem(secIdx, itemIdx, 1)}
                              disabled={
                                itemIdx === section.items.length - 1 ||
                                !canUpdate
                              }
                              className="rounded border border-border px-2 py-1 text-xs hover:bg-surface-muted disabled:opacity-40 cursor-pointer"
                            >
                              ↓
                            </button>
                          </div>

                          <div className="grid flex-1 grid-cols-1 gap-3 md:grid-cols-2">
                            <FormInput
                              label="Tên mục con"
                              value={item.label}
                              onChange={(e) =>
                                handleItemChange(
                                  secIdx,
                                  itemIdx,
                                  "label",
                                  e.target.value,
                                )
                              }
                              placeholder="VD: Bay quét 3D, trắc địa số và thành lập bản đồ"
                              disabled={!canUpdate}
                            />
                            <FormInput
                              label="Link (bỏ trống nếu chỉ hiện chữ)"
                              value={item.href ?? ""}
                              onChange={(e) =>
                                handleItemChange(
                                  secIdx,
                                  itemIdx,
                                  "href",
                                  e.target.value,
                                )
                              }
                              placeholder="VD: /solution/uav"
                              disabled={!canUpdate}
                            />
                          </div>

                          <button
                            type="button"
                            onClick={() => handleRemoveItem(secIdx, itemIdx)}
                            disabled={!canUpdate}
                            className="self-end rounded-md px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-40 md:self-center md:mt-5 cursor-pointer"
                          >
                            Xoá
                          </button>
                        </div>
                      ))
                    )}
                  </CardContent>
                </Card>
              ))}

              {/* CTA box at bottom of Column 3 */}
              <Card className="border border-border bg-surface shadow-none">
                <CardHeader className="border-b border-border px-5 py-3">
                  <CardTitle className="text-sm font-semibold text-text">
                    Nút CTA cuối cột ({currentSolution.name})
                  </CardTitle>
                </CardHeader>
                <CardContent className="grid grid-cols-1 gap-4 p-5 md:grid-cols-2">
                  <FormInput
                    label="Chữ hiển thị trên nút"
                    value={cta.label}
                    onChange={(e) =>
                      setCtaOrDraft((prev) => ({
                        ...prev,
                        label: e.target.value,
                      }))
                    }
                    placeholder="VD: Xem giải pháp UAV"
                    disabled={!canUpdate}
                  />
                  <FormInput
                    label="Đường dẫn khi bấm nút"
                    value={cta.href}
                    onChange={(e) =>
                      setCtaOrDraft((prev) => ({
                        ...prev,
                        href: e.target.value,
                      }))
                    }
                    placeholder="VD: /solution/uav"
                    disabled={!canUpdate}
                  />
                </CardContent>
              </Card>
            </div>
          )}
        </>
      )}
    </div>
  );

  function setCtaOrDraft(
    updater: (prev: MegaMenuSolutionCta) => MegaMenuSolutionCta,
  ) {
    setDraftCta((prev) => updater(prev ?? cta));
  }
}
