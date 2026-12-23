import type { DocumentBlock } from "@/shared/content-editor/model/document.types";

export const SEO_GROUP_BLOCK = "seo-group";

// Cùng cách đo với backend (article/seo-widget.ts)
const size = (block: DocumentBlock) => JSON.stringify(block).replace(/<[^>]+>/g, "").length;

/** % độ dài bài nằm phía trên widget nhóm; null khi bài không có widget nhóm */
export function groupWidgetPosition(blocks: DocumentBlock[]): number | null {
  const at = blocks.findIndex((b) => b.id === SEO_GROUP_BLOCK);
  if (at < 0) return null;
  const own = (b: DocumentBlock) => !b.id.startsWith("seo-group") && b.id !== "seo-related";
  const sum = (list: DocumentBlock[]) => list.filter(own).reduce((n, b) => n + size(b), 0);
  const total = sum(blocks);
  const percent = total ? Math.round((sum(blocks.slice(0, at)) / total) * 100) : 0;
  return Math.min(90, Math.max(5, percent));
}
