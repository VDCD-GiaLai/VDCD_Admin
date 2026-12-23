"use client";

import Link from "next/link";
import { AppButton, useToast } from "@/components/ui";
import type { DocumentBlock } from "@/shared/content-editor/model/document.types";
import { useSaveSeoWidget, useSeoWidgets } from "./api";
import { groupWidgetPosition } from "./position";

/** Thanh đồng bộ vị trí widget nhóm, hiện phía trên trình soạn bài SEO */
export function SeoGroupBar({ tag, blocks }: { tag: string; blocks: DocumentBlock[] }) {
  const { toast } = useToast();
  const { data } = useSeoWidgets();
  const save = useSaveSeoWidget();
  const group = data?.find((g) => g.tag === tag);
  const position = groupWidgetPosition(blocks);
  if (!group?.config || position === null) return null;
  const config = group.config;

  const apply = () => {
    if (!window.confirm(`Đặt widget ở khoảng ${position}% đầu bài cho ${group.articles} bài nhóm "${tag}"?`)) return;
    save.mutate(
      { tag, config: { ...config, position } },
      {
        onSuccess: () => toast({ title: `Đã áp dụng vị trí ${position}% cho cả nhóm`, color: "success" }),
        onError: (err) => toast({ title: err.message, color: "danger" }),
      },
    );
  };

  return (
    <div className="mb-3 flex flex-wrap items-center gap-3 rounded-lg border border-border bg-surface-muted/50 p-3 text-sm">
      <span className="text-text">
        Widget nhóm <b>{tag}</b>: đang ở {position}% đầu bài, cả nhóm đang dùng {config.position}%.
      </span>
      <span className="text-text-muted">
        Kéo khối &quot;Widget liên kết&quot; rồi bấm áp dụng. Mỗi bài đặt trước mục lớn gần nhất.
      </span>
      <div className="ml-auto flex items-center gap-2">
        <Link href={`/seo-links?tab=widget&tag=${encodeURIComponent(tag)}`} className="text-primary underline">
          Sửa nội dung widget
        </Link>
        <AppButton onClick={apply} disabled={save.isPending}>
          Áp dụng vị trí cho cả nhóm
        </AppButton>
      </div>
    </div>
  );
}
