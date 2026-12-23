"use client";

import { useMemo, useState } from "react";
import { Modal, ModalBody, ModalContent, ModalFooter, ModalHeader } from "@/components/ui/Modal";
import { MediaImg } from "@/components/shared/MediaImg";
import { useArticles } from "@/features/articles/api";
import { usePrograms } from "@/features/programs/api";
import { useProjects } from "@/features/projects/api";
import { useSlideDetailBlogs } from "@/features/slide-detail-blogs/api";
import { useSolutions } from "@/features/solutions/api";

export type ContentType = "programs" | "solutions" | "projects" | "articles" | "slides";

export interface PickedContent {
  /** `${type}:${id}` */
  key: string;
  type: ContentType;
  id: string;
  slug: string;
  title: string;
  summary: string;
  thumbnail: string;
  /** Đường dẫn trên website */
  url: string;
  isPublished: boolean;
  /** Lĩnh vực hoặc danh mục, dùng làm bộ lọc phụ */
  group: string;
}

/** Thứ tự và cách gom theo mục "Theo menu website" trên thanh bên. */
const TYPES: { type: ContentType; label: string; parent?: string; path: string }[] = [
  { type: "programs", label: "Hoạt động", parent: "Giải pháp", path: "/programs" },
  { type: "solutions", label: "Giải pháp", parent: "Giải pháp", path: "/solution" },
  { type: "projects", label: "Dự án", path: "/projects" },
  { type: "articles", label: "Tin tức", path: "/news" },
  { type: "slides", label: "Bài viết Slide", path: "/slides" },
];

export const fold = (text: string) =>
  text.normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/gi, "d").toLowerCase();

interface RawEntity {
  id: string;
  slug: string;
  title: string;
  isPublished: boolean;
  excerpt?: string | null;
  shortDescription?: string | null;
  thumbnail?: string | null;
  heroImageUrl?: string | null;
  category?: string | null;
  field?: { name: string } | null;
}

function useContent() {
  // shortcut: tải tối đa 100 bài mỗi loại rồi lọc tại trình duyệt; vượt 100 thì chuyển sang tìm phía server.
  const articles = useArticles({ limit: 100 });
  const solutions = useSolutions({ limit: 100 });
  const programs = usePrograms({ limit: 100 });
  const projects = useProjects({ limit: 100 });
  const slides = useSlideDetailBlogs({ limit: 100 });
  const queries = { articles, solutions, programs, projects, slides };

  const items: PickedContent[] = TYPES.flatMap(({ type, path }) =>
    ((queries[type].data?.items ?? []) as RawEntity[]).map((e) => ({
      key: `${type}:${e.id}`,
      type,
      id: e.id,
      slug: e.slug,
      title: e.title,
      summary: e.excerpt ?? e.shortDescription ?? "",
      thumbnail: e.thumbnail ?? e.heroImageUrl ?? "",
      url: `${path}/${e.slug}`,
      isPublished: e.isPublished,
      group: e.field?.name ?? e.category ?? "",
    })),
  );

  return { items, loading: Object.values(queries).some((q) => q.isLoading) };
}

export interface ContentPickerModalProps {
  onClose: () => void;
  onConfirm: (items: PickedContent[]) => void;
  /** Loại được phép chọn; mặc định tất cả */
  types?: ContentType[];
  multiple?: boolean;
  /** Các bài đang được chọn (theo key), chỉ dùng khi chọn nhiều */
  selectedKeys?: string[];
  maxSelected?: number;
  publishedOnly?: boolean;
  filter?: (item: PickedContent) => boolean;
  title?: string;
}

const chip = (active: boolean) =>
  `rounded-md border px-2.5 py-1 text-xs font-medium ${
    active ? "border-primary bg-primary/10 text-primary" : "border-border text-text-muted hover:border-primary/40"
  }`;

/** Chỉ mount khi cần chọn, nên không gọi API danh sách lúc đang đóng. */
export function ContentPickerModal({
  onClose,
  onConfirm,
  types,
  multiple = false,
  selectedKeys = [],
  maxSelected,
  publishedOnly = false,
  filter,
  title = "Chọn nội dung",
}: ContentPickerModalProps) {
  const { items, loading } = useContent();
  const [search, setSearch] = useState("");
  const [type, setType] = useState<ContentType | "all">("all");
  const [group, setGroup] = useState("");
  const [picked, setPicked] = useState<string[]>(selectedKeys);

  const allowedTypes = TYPES.filter((t) => !types || types.includes(t.type));
  const allowed = items.filter(
    (i) =>
      allowedTypes.some((t) => t.type === i.type) &&
      (!publishedOnly || i.isPublished) &&
      (!filter || filter(i)),
  );
  const inType = allowed.filter((i) => type === "all" || i.type === type);
  const groups = [...new Set(inType.map((i) => i.group).filter(Boolean))].sort();
  const needle = fold(search.trim());
  const shown = inType.filter(
    (i) => (!group || i.group === group) && (!needle || fold(i.title).includes(needle)),
  );
  const full = maxSelected !== undefined && picked.length >= maxSelected;

  const selectType = (next: ContentType | "all") => {
    setType(next);
    setGroup("");
  };
  const toggle = (item: PickedContent) => {
    if (!multiple) {
      onConfirm([item]);
      onClose();
      return;
    }
    setPicked((keys) =>
      keys.includes(item.key) ? keys.filter((k) => k !== item.key) : [...keys, item.key],
    );
  };
  const confirm = () => {
    // Giữ đúng thứ tự người dùng đã chọn.
    onConfirm(picked.flatMap((key) => items.find((i) => i.key === key) ?? []));
    onClose();
  };

  const typeButton = (value: ContentType | "all", label: string, indent = false) => (
    <button
      key={value}
      type="button"
      aria-pressed={type === value}
      onClick={() => selectType(value)}
      className={`flex w-full items-center justify-between gap-2 whitespace-nowrap rounded-md px-3 py-1.5 text-left text-sm ${
        type === value ? "bg-primary/10 font-semibold text-primary" : "text-text hover:bg-surface-muted"
      } ${indent ? "sm:pl-6" : ""}`}
    >
      <span>{label}</span>
      <span className="text-xs text-text-muted">
        {allowed.filter((i) => value === "all" || i.type === value).length}
      </span>
    </button>
  );

  return (
    <Modal isOpen onClose={onClose} size="xl" scrollBehavior="inside">
      <ModalContent className="max-h-[calc(100vh-2rem)]">
        <ModalHeader>{title}</ModalHeader>
        <ModalBody className="flex min-h-0 flex-col gap-3">
          <input
            type="search"
            autoFocus
            aria-label="Tìm theo tiêu đề"
            placeholder="Tìm theo tiêu đề..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-text focus:border-primary focus:outline-none"
          />
          <div className="flex h-[55vh] min-h-0 flex-col gap-3 sm:flex-row">
            {allowedTypes.length > 1 && (
              <nav aria-label="Phân loại theo menu website" className="flex shrink-0 gap-1 overflow-x-auto sm:w-48 sm:flex-col">
                {typeButton("all", "Tất cả")}
                {allowedTypes.map((t, index) => (
                  <div key={t.type} className="contents">
                    {t.parent && allowedTypes[index - 1]?.parent !== t.parent && (
                      <p className="hidden px-3 pt-2 text-[11px] font-semibold uppercase text-text-muted sm:block">
                        {t.parent}
                      </p>
                    )}
                    {typeButton(t.type, t.label, Boolean(t.parent))}
                  </div>
                ))}
              </nav>
            )}
            <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-2">
              {type !== "all" || allowedTypes.length === 1 ? (
                groups.length > 0 && (
                  <div className="flex flex-wrap gap-1.5" role="group" aria-label="Lọc theo lĩnh vực hoặc danh mục">
                    <button type="button" aria-pressed={!group} className={chip(!group)} onClick={() => setGroup("")}>
                      Tất cả
                    </button>
                    {groups.map((g) => (
                      <button key={g} type="button" aria-pressed={group === g} className={chip(group === g)} onClick={() => setGroup(g)}>
                        {g}
                      </button>
                    ))}
                  </div>
                )
              ) : null}
              <ul className="min-h-0 flex-1 space-y-1.5 overflow-y-auto pr-1">
                {shown.map((item) => {
                  const checked = picked.includes(item.key);
                  return (
                    <li key={item.key}>
                      <button
                        type="button"
                        aria-pressed={multiple ? checked : undefined}
                        disabled={multiple && !checked && full}
                        onClick={() => toggle(item)}
                        className={`flex w-full items-center gap-3 rounded-lg border p-2 text-left disabled:opacity-40 ${
                          checked ? "border-primary bg-primary/5" : "border-border hover:border-primary/40"
                        }`}
                      >
                        <span className="h-12 w-16 shrink-0 overflow-hidden rounded-md bg-surface-muted">
                          {item.thumbnail && <MediaImg src={item.thumbnail} alt="" className="h-full w-full object-cover" />}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-medium text-text">{item.title}</span>
                          <span className="block text-xs text-text-muted">
                            {[TYPES.find((t) => t.type === item.type)?.label, item.group].filter(Boolean).join(" · ")}
                            {!item.isPublished && <span className="ml-2 font-semibold text-warning">Bản nháp</span>}
                          </span>
                        </span>
                        {multiple && (
                          <span aria-hidden className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border text-xs ${checked ? "border-primary bg-primary text-white" : "border-border"}`}>
                            {checked ? "✓" : ""}
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
                {shown.length === 0 && (
                  <li className="py-8 text-center text-sm text-text-muted">
                    {loading ? "Đang tải danh sách..." : "Không tìm thấy nội dung phù hợp."}
                  </li>
                )}
              </ul>
            </div>
          </div>
        </ModalBody>
        {multiple && (
          <ModalFooter>
            <span className="mr-auto text-xs text-text-muted">
              Đã chọn {picked.length}
              {maxSelected !== undefined ? ` / ${maxSelected}` : ""}
            </span>
            <button type="button" onClick={onClose} className="rounded-md border border-border px-3 py-1.5 text-sm text-text">
              Huỷ
            </button>
            <button type="button" onClick={confirm} className="rounded-md bg-primary px-3 py-1.5 text-sm font-semibold text-white">
              Xác nhận
            </button>
          </ModalFooter>
        )}
      </ModalContent>
    </Modal>
  );
}

/** Ô chọn một bài: hiện bài đang chọn, bấm để mở modal. */
export function ContentPickerField({
  type,
  value,
  valueKey = "id",
  onChange,
  placeholder = "— Không liên kết —",
  filter,
  publishedOnly,
  clearable = true,
}: {
  type: ContentType;
  value: string;
  valueKey?: "id" | "slug" | "url";
  onChange: (value: string, item: PickedContent | null) => void;
  placeholder?: string;
  filter?: (item: PickedContent) => boolean;
  publishedOnly?: boolean;
  clearable?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const { items, loading } = useContent();
  const current = useMemo(
    () => (value ? items.find((i) => i.type === type && i[valueKey] === value) : undefined),
    [items, type, value, valueKey],
  );

  return (
    <div className="flex w-full items-center gap-2">
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex min-h-9 min-w-0 flex-1 items-center justify-between gap-2 rounded-md border border-border bg-surface px-3 py-1.5 text-left text-sm text-text hover:border-primary"
      >
        <span className={`truncate ${value ? "" : "text-text-muted"}`}>
          {value ? (current?.title ?? (loading ? "Đang tải..." : value)) : placeholder}
        </span>
        <span className="shrink-0 text-xs font-semibold text-primary">Chọn</span>
      </button>
      {clearable && value && (
        <button type="button" onClick={() => onChange("", null)} className="shrink-0 text-xs text-danger hover:underline">
          Bỏ chọn
        </button>
      )}
      {open && (
        <ContentPickerModal
          types={[type]}
          filter={filter}
          publishedOnly={publishedOnly}
          onClose={() => setOpen(false)}
          onConfirm={([item]) => onChange(item[valueKey], item)}
        />
      )}
    </div>
  );
}
