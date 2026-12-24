"use client";

import React, { useState } from "react";
import { ContentPickerModal } from "@/components/shared/ContentPickerModal";
import { WidgetBlockRenderer } from "../renderer/renderers/WidgetBlockRenderer";
import { generateId } from "../model/block-factory";
import {
  WIDGET_COLORS,
  WIDGET_VARIANTS,
  type WidgetBlock,
  type WidgetColor,
  type WidgetItem,
} from "../model/document.types";

const COLORS: Record<WidgetColor, { label: string; hex: string }> = {
  red: { label: "Đỏ", hex: "#ca2a30" },
  orange: { label: "Cam", hex: "#b45309" },
  yellow: { label: "Vàng", hex: "#a16207" },
  green: { label: "Lục", hex: "#15803d" },
  teal: { label: "Ngọc", hex: "#0f766e" },
  blue: { label: "Xanh dương", hex: "#1d4ed8" },
  navy: { label: "Xanh đậm", hex: "#011a42" },
  purple: { label: "Tím", hex: "#6d28d9" },
  pink: { label: "Hồng", hex: "#be185d" },
  gray: { label: "Xám", hex: "#475569" },
  black: { label: "Đen", hex: "#111827" },
};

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

/** Các kiểu có chia cột; kiểu khác bố cục cố định. */
const COLUMN_VARIANTS: WidgetBlock["variant"][] = ["grid", "cover", "slide", "compact"];

const INPUT =
  "w-full rounded-md border border-border bg-surface px-3 py-1.5 text-sm text-text focus:border-primary focus:outline-none";
const SMALL_BUTTON =
  "rounded-md border border-border bg-surface px-2.5 py-1 text-xs font-medium text-text transition-colors hover:border-primary disabled:cursor-not-allowed disabled:opacity-40";

function Choices<T extends string | number | boolean>({
  label,
  value,
  options,
  onSelect,
  disabled,
}: {
  label: string;
  value: T;
  options: [T, string][];
  onSelect: (value: T) => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={label}>
      <span className="text-xs font-semibold text-text-muted">{label}</span>
      {options.map(([option, text]) => (
        <button
          key={String(option)}
          type="button"
          disabled={disabled}
          aria-pressed={option === value}
          onClick={() => onSelect(option)}
          className={`${SMALL_BUTTON} ${option === value ? "!border-primary !bg-primary/10 !text-primary" : ""}`}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

const swatchClass = (active: boolean) =>
  `h-6 w-6 rounded-full border border-border ${active ? "ring-2 ring-primary ring-offset-2" : ""}`;

function StyleBar({ block, set }: { block: WidgetBlock; set: (patch: Partial<WidgetBlock>) => void }) {
  const isPreset = (WIDGET_COLORS as readonly string[]).includes(block.background);
  const custom = block.background.startsWith("#");

  return (
    <div className="space-y-2.5 rounded-lg border border-border bg-surface-muted/50 p-3">
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Màu nền">
        <span className="text-xs font-semibold text-text-muted">Màu nền</span>
        <button
          type="button"
          title="Trắng viền"
          aria-label="Nền trắng viền"
          aria-pressed={block.background === "white"}
          onClick={() => set({ background: "white" })}
          className={`${swatchClass(block.background === "white")} bg-white`}
        />
        <button
          type="button"
          title="Trong suốt"
          aria-label="Nền trong suốt"
          aria-pressed={block.background === "none"}
          onClick={() => set({ background: "none" })}
          className={swatchClass(block.background === "none")}
          style={{ background: "repeating-conic-gradient(#cbd5e1 0 25%, #fff 0 50%) 0 0 / 10px 10px" }}
        />
        {WIDGET_COLORS.map((color) => (
          <button
            key={color}
            type="button"
            title={COLORS[color].label}
            aria-label={`Nền ${COLORS[color].label}`}
            aria-pressed={block.background === color}
            onClick={() => set({ background: color })}
            className={swatchClass(block.background === color)}
            style={{ background: COLORS[color].hex }}
          />
        ))}
        <label className="flex items-center gap-1.5 text-xs text-text-muted">
          Tự chọn
          <input
            type="color"
            value={custom ? block.background : "#fde68a"}
            onChange={(e) => set({ background: e.target.value })}
            className={`h-7 w-9 cursor-pointer rounded border bg-surface ${custom ? "border-primary" : "border-border"}`}
          />
        </label>
      </div>
      <Choices
        label="Độ đậm nền"
        value={block.tone}
        options={[["light", "Nhạt"], ["solid", "Đậm"]]}
        onSelect={(tone) => set({ tone })}
        disabled={!isPreset}
      />
      <Choices
        label="Kiểu"
        value={block.variant}
        options={WIDGET_VARIANTS.map((v) => [v, VARIANT_LABELS[v]])}
        onSelect={(variant) => set({ variant })}
      />
      <Choices
        label="Số cột"
        value={block.columns}
        options={[1, 2, 3, 4, 5].map((n) => [n, String(n)])}
        onSelect={(columns) => set({ columns })}
        disabled={!COLUMN_VARIANTS.includes(block.variant)}
      />
      <Choices
        label="Canh"
        value={block.align ?? "left"}
        options={[["left", "Trái"], ["center", "Giữa"]]}
        onSelect={(align) => set({ align })}
      />
      <Choices
        label="Màu chữ nhấn"
        value={block.accent}
        options={WIDGET_COLORS.map((c) => [c, COLORS[c].label])}
        onSelect={(accent) => set({ accent })}
      />
      <div className="flex flex-wrap gap-x-5 gap-y-2">
        <Choices
          label="Bo góc"
          value={block.radius}
          options={[["soft", "Mềm"], ["square", "Vuông"]]}
          onSelect={(radius) => set({ radius })}
        />
        <Choices
          label="Ảnh"
          value={block.showImage}
          options={[[true, "Hiện"], [false, "Ẩn"]]}
          onSelect={(showImage) => set({ showImage })}
        />
      </div>
    </div>
  );
}

export function WidgetBlockItem({
  block,
  onChange,
  showControls = true,
}: {
  block: WidgetBlock;
  onChange: (updated: WidgetBlock) => void;
  showControls?: boolean;
}) {
  const [picking, setPicking] = useState(false);
  const set = (patch: Partial<WidgetBlock>) => onChange({ ...block, ...patch });
  const setItem = (index: number, patch: Partial<WidgetItem>) =>
    set({ items: block.items.map((item, i) => (i === index ? { ...item, ...patch } : item)) });
  const move = (index: number, step: -1 | 1) => {
    const items = [...block.items];
    [items[index], items[index + step]] = [items[index + step], items[index]];
    set({ items });
  };
  // Block mới có sẵn một mục trống: chọn nội dung thì thay nó thay vì để lại mục rỗng.
  const keptItems = block.items.filter((i) => i.title || i.url || i.description || i.imageUrl);
  if (!showControls) return <WidgetBlockRenderer block={block} />;

  if (block.id === "seo-group") {
    return (
      <div className="space-y-2">
        <p className="text-xs text-text-muted">
          Widget dùng chung của nhóm SEO. Kéo để đổi vị trí; nội dung sửa ở Link SEO, mục Widget
          theo nhóm. Chỉnh trực tiếp ở đây sẽ không được giữ.
        </p>
        <WidgetBlockRenderer block={block} />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <StyleBar block={block} set={set} />
      <WidgetBlockRenderer block={block} />

      <div className="grid gap-2 sm:grid-cols-[1fr_2fr]">
        <input
          className={INPUT}
          aria-label="Dòng phụ trên tiêu đề"
          placeholder="Dòng phụ (ví dụ: Xem tiếp)"
          value={block.kicker ?? ""}
          onChange={(e) => set({ kicker: e.target.value })}
        />
        <input
          className={INPUT}
          aria-label="Tiêu đề khối"
          placeholder="Tiêu đề khối"
          value={block.title ?? ""}
          onChange={(e) => set({ title: e.target.value })}
        />
      </div>

      {block.items.map((item, index) => (
        <fieldset key={item.id} className="space-y-2 rounded-lg border border-border p-3">
          <legend className="px-1 text-xs font-semibold text-text-muted">Mục {index + 1}</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            <input className={INPUT} aria-label={`Tiêu đề mục ${index + 1}`} placeholder="Tiêu đề mục" value={item.title} onChange={(e) => setItem(index, { title: e.target.value })} />
            <input className={INPUT} aria-label={`Đường dẫn mục ${index + 1}`} placeholder="Đường dẫn: /news/... hoặc https://..." value={item.url} onChange={(e) => setItem(index, { url: e.target.value })} />
            <input className={INPUT} aria-label={`Mô tả mục ${index + 1}`} placeholder="Mô tả ngắn" value={item.description ?? ""} onChange={(e) => setItem(index, { description: e.target.value })} />
            <input className={INPUT} aria-label={`Ảnh mục ${index + 1}`} placeholder="Đường dẫn ảnh (https://...)" value={item.imageUrl ?? ""} onChange={(e) => setItem(index, { imageUrl: e.target.value })} />
          </div>
          <div className="flex justify-end gap-1.5">
            <button type="button" className={SMALL_BUTTON} disabled={index === 0} onClick={() => move(index, -1)}>Lên</button>
            <button type="button" className={SMALL_BUTTON} disabled={index === block.items.length - 1} onClick={() => move(index, 1)}>Xuống</button>
            <button type="button" className={SMALL_BUTTON} disabled={block.items.length === 1} onClick={() => set({ items: block.items.filter((_, i) => i !== index) })}>Xoá mục</button>
          </div>
        </fieldset>
      ))}

      <div className="flex flex-wrap gap-2">
        <button type="button" className={SMALL_BUTTON} disabled={block.items.length >= 20} onClick={() => set({ items: [...block.items, { id: generateId("wi"), title: "", url: "" }] })}>+ Thêm mục</button>
        <button type="button" className={SMALL_BUTTON} disabled={block.items.length >= 20} onClick={() => setPicking(true)}>Chọn từ nội dung có sẵn</button>
      </div>
      {picking && (
        <ContentPickerModal
          multiple
          // Chỉ bài đã xuất bản: link tới bản nháp sẽ ra 404 trên website.
          publishedOnly
          maxSelected={20 - keptItems.length}
          filter={(content) => !block.items.some((item) => item.url === content.url)}
          title="Thêm nội dung vào widget"
          onClose={() => setPicking(false)}
          onConfirm={(picked) =>
            picked.length > 0 &&
            set({
              items: [
                ...keptItems,
                ...picked.map((content) => ({
                  id: generateId("wi"),
                  title: content.title,
                  description: content.summary,
                  url: content.url,
                  imageUrl: content.thumbnail,
                })),
              ],
            })
          }
        />
      )}
    </div>
  );
}
