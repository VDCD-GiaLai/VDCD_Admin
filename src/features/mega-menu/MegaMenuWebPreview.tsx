"use client";

import React, { useState } from "react";
import type { MegaMenuConfig } from "@/types/mega-menu";

export function MegaMenuWebPreview({
  config,
  onClose,
}: {
  config?: MegaMenuConfig;
  onClose?: () => void;
}) {
  const activeActivities = (config?.activities ?? [])
    .filter((a) => a.isActive !== false)
    .sort((a, b) => a.order - b.order);

  const activeSolutions = (config?.solutions ?? [])
    .filter((s) => s.isActive !== false)
    .sort((a, b) => a.order - b.order);

  const [hoveredId, setHoveredId] = useState<string>("");

  const resolvedId =
    (hoveredId && activeSolutions.some((s) => s.id === hoveredId)
      ? hoveredId
      : config?.defaultSolutionId &&
          activeSolutions.some((s) => s.id === config.defaultSolutionId)
        ? config.defaultSolutionId
        : activeSolutions[0]?.id) ?? "";

  const activeSolution = activeSolutions.find((s) => s.id === resolvedId);
  const childItems = (activeSolution?.sections ?? [])
    .flatMap((sec) => sec.items ?? [])
    .filter((it) => it.isActive !== false);

  return (
    <div className="rounded-xl border border-border bg-surface p-4 shadow-sm space-y-3">
      <div className="flex items-center justify-between border-b border-border pb-2.5">
        <span className="text-xs font-bold uppercase tracking-wider text-text-muted">
          Mô phỏng Mega Menu hiển thị ngoài trang chủ
        </span>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="text-xs font-medium text-text-muted hover:text-text cursor-pointer"
          >
            Đóng ✕
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 pt-1 text-xs md:grid-cols-3">
        {/* Column 1 */}
        <div className="space-y-1.5 md:border-r md:border-border md:pr-4">
          <div className="mb-2 font-bold uppercase text-text">HOẠT ĐỘNG</div>
          {activeActivities.length === 0 ? (
            <div className="text-text-muted italic">Chưa bật mục nào</div>
          ) : (
            activeActivities.map((act) => (
              <div
                key={act.id}
                className="py-1 font-medium uppercase text-text-muted hover:text-primary transition-colors"
              >
                {act.label}
              </div>
            ))
          )}
        </div>

        {/* Column 2 */}
        <div className="space-y-1 md:border-r md:border-border md:pr-4">
          <div className="mb-2 font-bold uppercase text-text">GIẢI PHÁP</div>
          {activeSolutions.length === 0 ? (
            <div className="text-text-muted italic">Chưa bật nhóm nào</div>
          ) : (
            activeSolutions.map((sol) => {
              const isSelected = sol.id === resolvedId;
              return (
                <button
                  key={sol.id}
                  type="button"
                  onMouseEnter={() => setHoveredId(sol.id)}
                  onClick={() => setHoveredId(sol.id)}
                  className={`block w-full rounded-md px-3 py-2 text-left font-semibold uppercase transition-colors cursor-pointer ${
                    isSelected
                      ? "bg-primary/10 text-primary"
                      : "text-text hover:bg-surface-muted"
                  }`}
                >
                  {sol.name}
                </button>
              );
            })
          )}
        </div>

        {/* Column 3 */}
        <div className="space-y-1.5">
          <div className="mb-2 font-bold uppercase text-text">
            {activeSolution ? activeSolution.name : "CHI TIẾT"}
          </div>
          {activeSolution ? (
            <>
              {childItems.length === 0 ? (
                <div className="text-text-muted italic">
                  Chưa có mục con nào ở Cột 3
                </div>
              ) : (
                childItems.map((it, idx) => (
                  <div
                    key={`${it.label}-${idx}`}
                    className="py-1 uppercase text-text-muted"
                  >
                    {it.label}
                  </div>
                ))
              )}
              <div className="pt-2 font-bold uppercase text-primary">
                {activeSolution.cta?.label ||
                  `Xem giải pháp ${activeSolution.name}`}{" "}
                →
              </div>
            </>
          ) : (
            <div className="text-text-muted italic">
              Chọn một giải pháp ở cột giữa
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
