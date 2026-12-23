"use client";

import type { TableBlock } from "@/types/slide-detail-blog";

/** Sửa nội dung từng ô của khối bảng (HTML nội dòng). Không thêm/xóa dòng cột. */
export function TableBlockItem({
  block,
  onChange,
}: {
  block: TableBlock;
  onChange: (block: TableBlock) => void;
}) {
  const setCell = (r: number, c: number, text: string) =>
    onChange({
      ...block,
      rows: block.rows.map((row, ri) =>
        ri === r ? row.map((cell, ci) => (ci === c ? { ...cell, text } : cell)) : row,
      ),
    });

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-sm">
        <tbody>
          {block.rows.map((row, r) => (
            <tr key={r}>
              {row.map((cell, c) => (
                <td
                  key={c}
                  className={`border border-border p-1 align-top ${cell.header ? "bg-surface-muted font-semibold" : ""}`}
                >
                  <textarea
                    className="w-full min-w-32 resize-y bg-transparent p-1 outline-none"
                    rows={2}
                    aria-label={`Dòng ${r + 1}, cột ${c + 1}`}
                    value={cell.text}
                    onChange={(e) => setCell(r, c, e.target.value)}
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
