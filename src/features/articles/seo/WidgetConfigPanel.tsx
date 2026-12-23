"use client";

import { useState } from "react";
import { AppButton, Spinner, useToast } from "@/components/ui";
import { useSolutions } from "@/features/solutions/api";
import { WidgetBlockRenderer } from "@/shared/content-editor/renderer/renderers/WidgetBlockRenderer";
import { WIDGET_VARIANTS, type WidgetBlock } from "@/shared/content-editor/model/document.types";
import {
  DEFAULT_CONFIG,
  usePreviewSeoWidget,
  useSaveSeoWidget,
  useSeoWidgets,
  type SeoWidgetConfig,
  type SeoWidgetGroup,
} from "./api";

const VARIANT_LABELS: Record<WidgetBlock["variant"], string> = {
  list: "Danh sách",
  grid: "Lưới thẻ",
  spot: "Nổi bật",
  steps: "Lộ trình",
  cover: "Ảnh phủ chữ",
  slide: "Trượt ngang",
  compact: "Gọn",
  zigzag: "Xen kẽ",
};
const INPUT = "w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="text-xs font-semibold text-text-muted">{label}</span>
      {children}
    </label>
  );
}

function GroupForm({ group }: { group: SeoWidgetGroup }) {
  const { toast } = useToast();
  const { data: solutions } = useSolutions({ limit: 100 });
  const save = useSaveSeoWidget();
  const preview = usePreviewSeoWidget();
  const [config, setConfig] = useState<SeoWidgetConfig>(group.config ?? DEFAULT_CONFIG);
  const set = (patch: Partial<SeoWidgetConfig>) => setConfig((c) => ({ ...c, ...patch }));
  const number = (key: "columns" | "position" | "programCount" | "newsCount", max: number, min = 0) => (
    <input
      type="number"
      min={min}
      max={max}
      value={config[key]}
      onChange={(e) => set({ [key]: Math.min(max, Math.max(min, Math.round(+e.target.value || 0))) })}
      className={INPUT}
    />
  );
  const setPinned = (i: number, patch: Partial<SeoWidgetConfig["pinned"][number]>) =>
    set({ pinned: config.pinned.map((p, j) => (j === i ? { ...p, ...patch } : p)) });

  // Ô ảnh để trống thì không gửi, API chỉ nhận đường dẫn hợp lệ
  const payload = (): SeoWidgetConfig => ({
    ...config,
    pinned: config.pinned.map(({ imageUrl, ...p }) => (imageUrl ? { ...p, imageUrl } : p)),
  });

  const submit = () => {
    if (!window.confirm(`Áp dụng cấu hình này cho ${group.articles} bài nhóm "${group.tag}"?`)) return;
    save.mutate(
      { tag: group.tag, config: payload() },
      {
        onSuccess: () => toast({ title: "Đã lưu cấu hình widget", color: "success" }),
        onError: (err) => toast({ title: err.message, color: "danger" }),
      },
    );
  };

  return (
    <div className="space-y-4">
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={config.enabled}
          onChange={(e) => set({ enabled: e.target.checked })}
        />
        Hiện widget này trên {group.articles} bài của nhóm
      </label>

      <div className="grid gap-3 md:grid-cols-4">
        <Field label="Dòng nhỏ phía trên">
          <input value={config.kicker} onChange={(e) => set({ kicker: e.target.value })} className={INPUT} />
        </Field>
        <Field label="Tiêu đề">
          <input value={config.title} onChange={(e) => set({ title: e.target.value })} className={INPUT} />
        </Field>
        <Field label="Kiểu hiển thị">
          <select
            value={config.variant}
            onChange={(e) => set({ variant: e.target.value as WidgetBlock["variant"] })}
            className={INPUT}
          >
            {WIDGET_VARIANTS.map((v) => (
              <option key={v} value={v}>
                {VARIANT_LABELS[v]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Số cột">{number("columns", 5, 1)}</Field>
        <Field label="Vị trí (% đầu bài)">{number("position", 90, 5)}</Field>
        <Field label="Số chương trình, hoạt động">{number("programCount", 6)}</Field>
        <Field label="Số tin tức mới nhất">{number("newsCount", 9)}</Field>
        <label className="flex items-end gap-2 pb-2 text-sm">
          <input
            type="checkbox"
            checked={config.showImage}
            onChange={(e) => set({ showImage: e.target.checked })}
          />
          Hiện ảnh
        </label>
      </div>

      <div className="space-y-1">
        <span className="text-xs font-semibold text-text-muted">Giải pháp hiện trong widget (tối đa 6)</span>
        <div className="grid max-h-48 gap-1 overflow-auto rounded-lg border border-border p-3 md:grid-cols-2">
          {(solutions?.items ?? []).map((s) => (
            <label key={s.id} className="flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                className="mt-1"
                checked={config.solutionSlugs.includes(s.slug)}
                disabled={!config.solutionSlugs.includes(s.slug) && config.solutionSlugs.length >= 6}
                onChange={(e) =>
                  set({
                    solutionSlugs: e.target.checked
                      ? [...config.solutionSlugs, s.slug]
                      : config.solutionSlugs.filter((x) => x !== s.slug),
                  })
                }
              />
              {s.title}
            </label>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <span className="text-xs font-semibold text-text-muted">Mục ghim (đứng đầu widget)</span>
        {config.pinned.map((p, i) => (
          <div key={i} className="flex flex-wrap gap-2">
            <input aria-label="Tiêu đề mục ghim" placeholder="Tiêu đề" value={p.title} onChange={(e) => setPinned(i, { title: e.target.value })} className={`${INPUT} !w-64`} />
            <input aria-label="Link mục ghim" placeholder="/news/... hoặc https://..." value={p.url} onChange={(e) => setPinned(i, { url: e.target.value })} className={`${INPUT} !w-72`} />
            <input aria-label="Ảnh mục ghim" placeholder="Link ảnh (không bắt buộc)" value={p.imageUrl ?? ""} onChange={(e) => setPinned(i, { imageUrl: e.target.value })} className={`${INPUT} !w-72`} />
            <AppButton variant="ghost" onClick={() => set({ pinned: config.pinned.filter((_, j) => j !== i) })}>
              Bỏ
            </AppButton>
          </div>
        ))}
        <AppButton
          variant="ghost"
          disabled={config.pinned.length >= 6}
          onClick={() => set({ pinned: [...config.pinned, { title: "", url: "" }] })}
        >
          + Thêm mục ghim
        </AppButton>
      </div>

      <div className="flex gap-2">
        <AppButton
          variant="ghost"
          disabled={preview.isPending}
          onClick={() => preview.mutate(payload(), { onError: (err) => toast({ title: err.message, color: "danger" }) })}
        >
          Xem trước
        </AppButton>
        <AppButton onClick={submit} disabled={save.isPending}>
          Lưu cho cả nhóm
        </AppButton>
      </div>

      {preview.data &&
        (preview.data.length ? (
          <WidgetBlockRenderer
            block={{
              id: "preview",
              type: "widget",
              kicker: config.kicker,
              title: config.title,
              variant: config.variant,
              background: "white",
              tone: "light",
              accent: "red",
              radius: "soft",
              showImage: config.showImage,
              columns: config.columns,
              items: preview.data,
            }}
          />
        ) : (
          <p className="text-sm text-text-muted">Chưa có mục nào, widget sẽ không hiện.</p>
        ))}
    </div>
  );
}

export function WidgetConfigPanel({ initialTag }: { initialTag: string }) {
  const { data, isLoading, isError } = useSeoWidgets();
  const [tag, setTag] = useState(initialTag);
  if (isLoading) return <Spinner size="lg" />;
  if (isError || !data) return <p className="text-text-muted">Không tải được cấu hình widget.</p>;
  const group = data.find((g) => g.tag === tag) ?? data[0];
  if (!group) return <p className="text-text-muted">Chưa có nhóm SEO nào.</p>;

  return (
    <div className="space-y-4 rounded-xl border border-border bg-surface p-4">
      <Field label="Nhóm">
        <select value={group.tag} onChange={(e) => setTag(e.target.value)} className={`${INPUT} !w-72`}>
          {data.map((g) => (
            <option key={g.tag} value={g.tag}>
              {g.tag} ({g.articles} bài)
            </option>
          ))}
        </select>
      </Field>
      {/* key để đổi nhóm thì nạp lại cấu hình của nhóm đó */}
      <GroupForm key={group.tag} group={group} />
    </div>
  );
}
