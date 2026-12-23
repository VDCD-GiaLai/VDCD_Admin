"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { AppButton, useToast } from "@/components/ui";
import { articleKeys } from "../api";
import { importSeoFiles, type SeoImportResult } from "./api";
import { batches, readHtmlFiles, type HtmlFile } from "./zip";

const STATUS = { new: "Mới", exists: "Trùng, bỏ qua", error: "Lỗi" };
const INPUT = "rounded-lg border border-border bg-surface px-3 py-2 text-sm";

export function ImportPanel({ tags }: { tags: string[] }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [tag, setTag] = useState("");
  const [files, setFiles] = useState<HtmlFile[]>([]);
  const [results, setResults] = useState<SeoImportResult[] | null>(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  const fresh = results?.filter((r) => r.status === "new") ?? [];

  const fail = (err: unknown) =>
    toast({ title: err instanceof Error ? err.message : "Không xử lý được", color: "danger" });

  const pick = async (list: FileList | null) => {
    setResults(null);
    setDone(false);
    try {
      setFiles(await readHtmlFiles([...(list ?? [])]));
    } catch (err) {
      setFiles([]);
      fail(err);
    }
  };

  const send = async (dryRun: boolean) => {
    setBusy(true);
    try {
      const all: SeoImportResult[] = [];
      for (const batch of batches(files)) {
        all.push(...(await importSeoFiles(tag.trim(), batch, dryRun)));
      }
      setResults(all);
      setDone(!dryRun);
      if (!dryRun) {
        toast({ title: `Đã nhập ${all.filter((r) => r.status === "new").length} bài`, color: "success" });
      }
    } catch (err) {
      fail(err);
    } finally {
      // Lỗi giữa chừng thì các lô trước đã ghi; nhập lại sẽ bỏ qua bài trùng
      if (!dryRun) queryClient.invalidateQueries({ queryKey: articleKeys.all });
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4 rounded-xl border border-border bg-surface p-4">
      <p className="text-sm text-text-muted">
        Chọn file .zip hoặc nhiều file .html. Đường dẫn bài lấy theo tên file, bài trùng đường dẫn
        sẽ được bỏ qua. Bài mới được đăng ngay, ảnh bìa lấy luân phiên từ các bài cùng nhóm.
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <input
          aria-label="Nhóm SEO"
          list="seo-tags"
          placeholder="Nhóm, ví dụ: Đánh số nhà"
          value={tag}
          onChange={(e) => {
            setTag(e.target.value);
            setResults(null);
          }}
          className={INPUT}
        />
        <datalist id="seo-tags">
          {tags.map((t) => (
            <option key={t} value={t} />
          ))}
        </datalist>
        <input
          aria-label="File bài viết"
          type="file"
          accept=".zip,.html,.htm"
          multiple
          onChange={(e) => pick(e.target.files)}
          className="text-sm"
        />
        <span className="text-sm text-text-muted">{files.length} file HTML</span>
        <div className="ml-auto flex gap-2">
          <AppButton
            variant="ghost"
            disabled={busy || !tag.trim() || files.length === 0}
            onClick={() => send(true)}
          >
            {busy ? "Đang xử lý..." : "Kiểm tra"}
          </AppButton>
          <AppButton disabled={busy || done || fresh.length === 0} onClick={() => send(false)}>
            Nhập {fresh.length} bài mới
          </AppButton>
        </div>
      </div>

      {results && (
        <div className="max-h-96 overflow-auto rounded-lg border border-border">
          <table className="w-full text-sm">
            <tbody>
              {results.map((r) => (
                <tr key={r.name} className="border-b border-border">
                  <td className="px-3 py-1.5">
                    <div className="text-text">{r.title ?? r.name}</div>
                    <div className="text-xs text-text-muted">{r.message ?? r.slug}</div>
                  </td>
                  <td
                    className={`whitespace-nowrap px-3 py-1.5 ${r.status === "error" ? "text-danger" : "text-text-muted"}`}
                  >
                    {done && r.status === "new" ? "Đã nhập" : STATUS[r.status]}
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
