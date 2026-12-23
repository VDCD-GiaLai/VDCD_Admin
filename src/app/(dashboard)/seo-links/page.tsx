"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { AppButton, Spinner, useToast } from "@/components/ui";
import { useSeoLinks, type SeoLink } from "@/features/articles/api";

const SITE_URL = "https://www.doimoisangtaogialai.vn";

const linkOf = (a: SeoLink) => `${SITE_URL}/news/${a.slug}`;

/** Bỏ dấu để gõ "hue" vẫn ra "Huế" */
const fold = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/đ/gi, "d")
    .toLowerCase();

const csvCell = (s: string) => `"${s.replace(/"/g, '""')}"`;

export default function SeoLinksPage() {
  const { toast } = useToast();
  const { data, isLoading, isError } = useSeoLinks();
  const [group, setGroup] = useState("");
  const [query, setQuery] = useState("");

  const groups = useMemo(
    () => [...new Set((data ?? []).map((a) => a.tags ?? ""))].filter(Boolean),
    [data],
  );
  const rows = useMemo(
    () =>
      (data ?? []).filter(
        (a) =>
          (!group || a.tags === group) &&
          fold(`${a.title} ${a.slug}`).includes(fold(query.trim())),
      ),
    [data, group, query],
  );

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(rows.map(linkOf).join("\n"));
      toast({ title: `Đã sao chép ${rows.length} link`, color: "success" });
    } catch {
      toast({ title: "Trình duyệt chặn sao chép. Hãy dùng Xuất CSV.", color: "danger" });
    }
  };

  const exportCsv = () => {
    const lines = [
      ["Tiêu đề", "Link", "Nhóm"],
      ...rows.map((a) => [a.title, linkOf(a), a.tags ?? ""]),
    ].map((line) => line.map(csvCell).join(","));
    // BOM để Excel đọc đúng tiếng Việt
    const url = URL.createObjectURL(
      new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "link-seo.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-text">Link SEO</h1>
        <p className="text-sm text-text-muted">
          Bài danh mục SEO đã xuất bản. Không hiện trên menu và danh sách của website, chỉ vào
          bằng link hoặc từ Google.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <select
          aria-label="Lọc theo nhóm"
          value={group}
          onChange={(e) => setGroup(e.target.value)}
          className="rounded-lg border border-border bg-surface px-3 py-2 text-sm"
        >
          <option value="">Tất cả nhóm</option>
          {groups.map((g) => (
            <option key={g}>{g}</option>
          ))}
        </select>
        <input
          aria-label="Tìm theo tiêu đề hoặc tỉnh"
          placeholder="Tìm theo tiêu đề, tỉnh..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="min-w-64 rounded-lg border border-border bg-surface px-3 py-2 text-sm"
        />
        <span className="text-sm text-text-muted">{rows.length} link</span>
        <div className="ml-auto flex gap-2">
          <AppButton variant="ghost" onClick={copy} disabled={rows.length === 0}>
            Sao chép tất cả link
          </AppButton>
          <AppButton onClick={exportCsv} disabled={rows.length === 0}>
            Xuất CSV
          </AppButton>
        </div>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-20">
          <Spinner size="lg" />
        </div>
      ) : isError ? (
        <p className="py-10 text-center text-text-muted">
          Không tải được danh sách link. Tải lại trang để thử lại.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-surface">
          <table className="w-full text-sm">
            <thead className="border-b border-border text-left text-text-muted">
              <tr>
                <th className="px-3 py-2">Tiêu đề và link</th>
                <th className="px-3 py-2">Nhóm</th>
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody>
              {rows.map((a) => (
                <tr key={a.id} className="border-b border-border">
                  <td className="px-3 py-2">
                    <div className="text-text">{a.title}</div>
                    <a
                      href={linkOf(a)}
                      target="_blank"
                      rel="noreferrer"
                      className="break-all text-xs text-primary underline"
                    >
                      {linkOf(a)}
                    </a>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2">{a.tags}</td>
                  <td className="px-3 py-2 text-right">
                    <Link href={`/articles/${a.id}`} className="text-primary underline">
                      Sửa
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
