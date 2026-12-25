"use client";

import { useLayoutEffect, useRef } from "react";
import type { TableBlock } from "@/types/slide-detail-blog";

// Giới hạn trùng với validator của backend
const MAX_ROWS = 100;
const MAX_COLS = 10;

const BUTTON =
  "rounded-md border border-border bg-surface px-2 py-1 text-xs font-medium text-text-muted hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-40";

/** Ô sửa trực tiếp: hiển thị HTML đã định dạng, ghi nhận ngay khi gõ */
function EditableCell({
  html,
  label,
  onFocus,
  onCommit,
}: {
  html: string;
  label: string;
  onFocus: () => void;
  onCommit: (html: string) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  // Chỉ ghi vào DOM khi nội dung đổi từ bên ngoài, để gõ không bị nhảy con trỏ
  useLayoutEffect(() => {
    if (ref.current && ref.current.innerHTML !== html) ref.current.innerHTML = html;
  }, [html]);
  return (
    <div
      ref={ref}
      contentEditable
      suppressContentEditableWarning
      role="textbox"
      aria-multiline="true"
      aria-label={label}
      className="min-h-10 min-w-32 p-1 outline-none"
      onFocus={onFocus}
      onInput={(e) => onCommit(e.currentTarget.innerHTML)}
      onPaste={(e) => {
        // Chỉ nhận chữ thuần để không kéo style Word vào ô
        e.preventDefault();
        document.execCommand("insertText", false, e.clipboardData.getData("text/plain"));
      }}
    />
  );
}

/** Sửa ô, thêm/xóa hàng cột và bật/tắt hàng tiêu đề của khối bảng (ô chứa HTML nội dòng). */
export function TableBlockItem({
  block,
  onChange,
  showControls = true,
}: {
  block: TableBlock;
  onChange: (block: TableBlock) => void;
  showControls?: boolean;
}) {
  // Ô được chọn gần nhất: thêm/xóa áp dụng tại đây, chưa chọn thì ở cuối bảng
  const active = useRef<{ r: number; c: number } | null>(null);
  const rowCount = block.rows.length;
  const colCount = Math.max(...block.rows.map((row) => row.length));
  const hasHeader = block.rows[0].every((cell) => cell.header);
  const rowAt = () => Math.min(active.current?.r ?? rowCount - 1, rowCount - 1);
  const colAt = () => Math.min(active.current?.c ?? colCount - 1, colCount - 1);

  const update = (rows: TableBlock["rows"]) => onChange({ ...block, rows });

  const setCell = (r: number, c: number, text: string) =>
    update(
      block.rows.map((row, ri) =>
        ri === r ? row.map((cell, ci) => (ci === c ? { ...cell, text } : cell)) : row,
      ),
    );

  const addRow = (after: number) => {
    const row = Array.from({ length: colCount }, () => ({ text: "", header: false }));
    update(block.rows.toSpliced(after + 1, 0, row));
  };

  const addColumn = (after: number) =>
    update(block.rows.map((row) => row.toSpliced(after + 1, 0, { text: "", header: row[0]?.header ?? false })));

  const removeColumn = (at: number) =>
    update(block.rows.map((row) => (row.length > 1 ? row.toSpliced(at, 1) : row)));

  const toggleHeader = () =>
    update(
      block.rows.map((row, r) =>
        r === 0 ? row.map((cell) => ({ ...cell, header: !hasHeader })) : row,
      ),
    );

  return (
    <div className="overflow-x-auto">
      {showControls && (
        <div className="mb-2 flex flex-wrap gap-1.5">
          <button type="button" className={BUTTON} disabled={rowCount >= MAX_ROWS} onClick={() => addRow(rowAt())}>
            + Hàng
          </button>
          <button type="button" className={BUTTON} disabled={colCount >= MAX_COLS} onClick={() => addColumn(colAt())}>
            + Cột
          </button>
          <button type="button" className={BUTTON} disabled={rowCount <= 1} onClick={() => update(block.rows.toSpliced(rowAt(), 1))}>
            Xóa hàng
          </button>
          <button type="button" className={BUTTON} disabled={colCount <= 1} onClick={() => removeColumn(colAt())}>
            Xóa cột
          </button>
          <button type="button" className={BUTTON} onClick={toggleHeader}>
            {hasHeader ? "Tắt hàng tiêu đề" : "Bật hàng tiêu đề"}
          </button>
        </div>
      )}
      <table className="w-full border-collapse text-sm">
        <tbody>
          {block.rows.map((row, r) => (
            <tr key={r}>
              {row.map((cell, c) => (
                <td
                  key={c}
                  className={`border border-border p-1 align-top ${cell.header ? "bg-surface-muted font-semibold" : ""}`}
                >
                  <EditableCell
                    html={cell.text}
                    label={`Dòng ${r + 1}, cột ${c + 1}`}
                    onFocus={() => {
                      active.current = { r, c };
                    }}
                    onCommit={(text) => setCell(r, c, text)}
                  />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
