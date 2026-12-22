"use client";

import { Suspense, useState, useMemo, useCallback } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useOrganization } from "@/features/organization/api";
import { getUnitSlugs } from "@/features/organization/member-units";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  horizontalListSortingStrategy,
  useSortable,
  arrayMove,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  AppButton,
  Spinner,
  DropdownSelect,
  FormInput,
  FormSwitch,
  Modal,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  useToast,
} from "@/components/ui";
import { PublishToggle } from "@/components/shared";
import {
  useSolutions,
  useDeleteSolution,
  usePublishSolution,
  useReorderSolutions,
  solutionKeys,
} from "@/features/solutions/api";
import {
  useMegaMenuAdmin,
  useUpdateFullMegaMenu,
  useUpdateMegaMenuDetails,
} from "@/features/mega-menu/api";
import { MegaMenuWebPreview } from "@/features/mega-menu/MegaMenuWebPreview";
import { useOperationFields } from "@/features/operation-fields/api";
import { usePermission } from "@/hooks/usePermission";
import { useQueryClient } from "@tanstack/react-query";
import type { Solution } from "@/types/solution";
import type {
  MegaMenuSectionItem,
  MegaMenuSolutionItem,
} from "@/types/mega-menu";

function toSlug(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function flattenGroupItems(group?: MegaMenuSolutionItem): MegaMenuSectionItem[] {
  if (!group) return [];
  return (group.sections ?? []).flatMap((sec) =>
    (sec.items ?? []).map((it) =>
      typeof it === "string"
        ? { label: it, isActive: true }
        : {
            label: it.label,
            ...(it.href ? { href: it.href } : {}),
            isActive: it.isActive !== false,
            ...(it.solutionId ? { solutionId: it.solutionId } : {}),
          },
    ),
  );
}

function sanitizeSectionItems(
  items: MegaMenuSectionItem[],
): MegaMenuSectionItem[] {
  return items.map((it) => ({
    label: it.label,
    ...(it.href ? { href: it.href } : {}),
    isActive: it.isActive !== false,
    ...(it.solutionId ? { solutionId: it.solutionId } : {}),
  }));
}

function findArticleByHrefOrId(
  allSolutions: Solution[],
  href?: string,
  solutionId?: string | null,
): Solution | undefined {
  if (solutionId) {
    const byId = allSolutions.find((s) => s.id === solutionId);
    if (byId) return byId;
  }
  if (!href) return undefined;
  const clean = href.replace(/\/+$/, "");
  return allSolutions.find((s) => `/solution/${s.slug}` === clean);
}

// ─── Draggable Horizontal Group Tab (Option B Top Bar) ───────

function SortableGroupTab({
  group,
  isSelected,
  isDefault,
  childCount,
  isDragDisabled,
  onSelect,
}: {
  group: MegaMenuSolutionItem;
  isSelected: boolean;
  isDefault: boolean;
  childCount: number;
  isDragDisabled: boolean;
  onSelect: () => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: group.id,
    disabled: isDragDisabled,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.6 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`inline-flex shrink-0 items-center rounded-lg border text-xs font-semibold transition-colors ${
        isSelected
          ? "border-primary bg-primary text-primary-fg shadow-2xs"
          : "border-border bg-surface text-text hover:bg-surface-muted"
      }`}
    >
      {!isDragDisabled && (
        <span
          {...attributes}
          {...listeners}
          title="Kéo thả sang trái/phải để đổi thứ tự nhóm Cột 2"
          className={`cursor-grab pl-2.5 pr-1 py-2 select-none active:cursor-grabbing ${
            isSelected ? "text-primary-fg/75" : "text-text-muted"
          }`}
        >
          ≡
        </span>
      )}
      <button
        type="button"
        onClick={onSelect}
        className={`inline-flex items-center gap-1.5 py-2 pr-3 cursor-pointer ${
          isDragDisabled ? "pl-3" : "pl-1"
        }`}
      >
        <span>{group.name}</span>
        {isDefault && (
          <span title="Mặc định khi mở Mega Menu" className="text-[11px]">
            ★
          </span>
        )}
        {group.isActive === false && (
          <span
            className={`rounded px-1 py-0.2 text-[10px] font-normal ${
              isSelected
                ? "bg-white/20 text-white"
                : "bg-surface-muted text-text-muted"
            }`}
          >
            Ẩn
          </span>
        )}
        <span
          className={`text-[11px] font-normal ${
            isSelected ? "text-primary-fg/80" : "text-text-muted"
          }`}
        >
          ({childCount})
        </span>
      </button>
    </div>
  );
}

// ─── Sortable Child Row inside a Group (Hoạt động-style!) ────

function SortableGroupChildRow({
  rowId,
  item,
  index,
  linkedArticle,
  canUpdateMenu,
  canDeleteArticle,
  isPublishing,
  onPublish,
  onSaveLabel,
  onSaveHref,
  onToggleCol3,
  onUnassign,
  onDeleteArticle,
  onEditArticle,
}: {
  rowId: string;
  item: MegaMenuSectionItem;
  index: number;
  linkedArticle?: Solution;
  canUpdateMenu: boolean;
  canDeleteArticle: boolean;
  isPublishing: boolean;
  onPublish: (id: string, isPublished: boolean) => void;
  onSaveLabel: (index: number, label: string) => void;
  onSaveHref: (index: number, href: string) => void;
  onToggleCol3: (index: number, show: boolean) => void;
  onUnassign: (index: number) => void;
  onDeleteArticle: (article: Solution) => void;
  onEditArticle: (articleId: string) => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: rowId,
    disabled: !canUpdateMenu,
  });

  const [draftLabel, setDraftLabel] = useState<string | null>(null);
  const [draftHref, setDraftHref] = useState<string | null>(null);

  const currentLabel = draftLabel ?? item.label;
  const currentHref = draftHref ?? item.href ?? "";
  const isShownInCol3 = item.isActive !== false;

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    zIndex: isDragging ? 10 : "auto",
  };

  const commitLabel = () => {
    if (draftLabel === null) return;
    const trimmed =
      draftLabel.trim() || linkedArticle?.title || item.label;
    setDraftLabel(null);
    if (trimmed !== item.label) {
      onSaveLabel(index, trimmed);
    }
  };

  const commitHref = () => {
    if (draftHref === null) return;
    const trimmed = draftHref.trim();
    setDraftHref(null);
    if (trimmed !== (item.href ?? "")) {
      onSaveHref(index, trimmed);
    }
  };

  return (
    <tr
      ref={setNodeRef}
      style={style}
      className={`border-b border-border bg-surface transition-colors hover:bg-surface-muted/50 ${
        isDragging ? "bg-surface-muted shadow-md" : ""
      }`}
    >
      {/* Drag handle */}
      <td className="w-10 px-3 py-2.5 text-center">
        {!canUpdateMenu ? (
          <span className="inline-block cursor-not-allowed text-text-muted/30">
            ≡
          </span>
        ) : (
          <button
            type="button"
            className="inline-flex cursor-grab items-center justify-center rounded p-1 text-text-muted transition-colors hover:bg-surface-muted hover:text-text active:cursor-grabbing"
            title="Kéo thả để sắp xếp thứ tự trên Cột 3 Mega Menu"
            aria-label="Kéo thả sắp xếp"
            {...attributes}
            {...listeners}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 20 20"
              fill="currentColor"
              className="h-4 w-4"
            >
              <path
                fillRule="evenodd"
                d="M2 4.75A.75.75 0 012.75 4h14.5a.75.75 0 010 1.5H2.75A.75.75 0 012 4.75zm0 10.5a.75.75 0 01.75-.75h14.5a.75.75 0 010 1.5H2.75a.75.75 0 01-.75-.75zM2 10a.75.75 0 01.75-.75h14.5a.75.75 0 010 1.5H2.75A.75.75 0 012 10z"
                clipRule="evenodd"
              />
            </svg>
          </button>
        )}
      </td>

      {/* STT */}
      <td className="w-12 px-2 py-2.5 text-center">
        <span className="inline-flex items-center justify-center rounded bg-surface-muted px-2 py-0.5 font-mono text-xs font-semibold text-text-muted">
          #{index + 1}
        </span>
      </td>

      {/* Thumbnail */}
      <td className="w-16 px-2.5 py-2.5">
        <div className="h-10 w-14 overflow-hidden rounded-md border border-border bg-surface-muted">
          {linkedArticle?.thumbnail ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={linkedArticle.thumbnail}
              alt={linkedArticle.title}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-xs text-text-muted/50">
              {linkedArticle ? "—" : "Link"}
            </div>
          )}
        </div>
      </td>

      {/* Bài viết Giải pháp */}
      <td className="px-3 py-2.5">
        {linkedArticle ? (
          <div>
            <button
              type="button"
              onClick={() => onEditArticle(linkedArticle.id)}
              className="text-left font-medium text-text hover:text-primary hover:underline transition-colors cursor-pointer"
            >
              {linkedArticle.title}
            </button>
            <p className="mt-0.5 line-clamp-1 text-xs text-text-muted">
              /solution/{linkedArticle.slug}
            </p>
          </div>
        ) : (
          <div className="space-y-1">
            <span className="text-xs font-medium text-text-muted">
              Mục liên kết / chữ tuỳ chỉnh
            </span>
            <input
              type="text"
              value={currentHref}
              disabled={!canUpdateMenu}
              onChange={(e) => setDraftHref(e.target.value)}
              onBlur={commitHref}
              onKeyDown={(e) => {
                if (e.key === "Enter") e.currentTarget.blur();
              }}
              placeholder="Bỏ trống nếu chỉ hiện chữ, hoặc nhập /solution/..."
              className="w-full rounded border border-border bg-surface px-2 py-1 text-xs text-text focus:border-primary focus:outline-none"
            />
          </div>
        )}
      </td>

      {/* Tên ngắn trên Cột 3 Menu */}
      <td className="min-w-[220px] px-3 py-2.5">
        <input
          type="text"
          value={currentLabel}
          disabled={!canUpdateMenu}
          onChange={(e) => setDraftLabel(e.target.value)}
          onBlur={commitLabel}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
          }}
          placeholder={linkedArticle?.title ?? "Tên trên Cột 3..."}
          title="Nhấn Enter hoặc click ra ngoài để lưu tên hiển thị trên Cột 3 Mega Menu"
          className="w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-xs text-text focus:border-primary focus:outline-none disabled:opacity-50"
        />
      </td>

      {/* Xuất bản bài */}
      <td className="w-28 px-2.5 py-2.5 text-center">
        {linkedArticle ? (
          <PublishToggle
            isPublished={linkedArticle.isPublished}
            onToggle={(val) => onPublish(linkedArticle.id, val)}
            isLoading={isPublishing}
          />
        ) : (
          <span className="text-xs text-text-muted">—</span>
        )}
      </td>

      {/* Hiện Cột 3 Menu */}
      <td className="w-32 px-2.5 py-2.5 text-center">
        <div className="inline-flex justify-center">
          <FormSwitch
            id={`switch-col3-${rowId}`}
            checked={isShownInCol3}
            disabled={!canUpdateMenu}
            onChange={(e) => onToggleCol3(index, e.target.checked)}
          />
        </div>
      </td>

      {/* Thao tác */}
      <td className="w-28 px-2.5 py-2.5 text-center">
        <div className="flex items-center justify-center gap-1">
          {linkedArticle ? (
            <>
              <button
                type="button"
                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-primary transition-colors hover:bg-primary/10 cursor-pointer"
                aria-label="Sửa bài viết"
                title="Sửa bài viết Giải pháp"
                onClick={() => onEditArticle(linkedArticle.id)}
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 20 20"
                  fill="currentColor"
                  className="h-4 w-4"
                >
                  <path d="M2.695 14.763l-1.262 3.154a.5.5 0 00.65.65l3.155-1.262a4 4 0 001.343-.885L17.5 5.5a2.121 2.121 0 00-3-3L3.58 13.42a4 4 0 00-.885 1.343z" />
                </svg>
              </button>

              {canUpdateMenu && (
                <button
                  type="button"
                  onClick={() => onUnassign(index)}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-md text-text-muted transition-colors hover:bg-surface-muted hover:text-text cursor-pointer"
                  title="Bỏ khỏi nhóm này (đưa về Chưa gắn nhóm, không xoá bài viết)"
                  aria-label="Bỏ khỏi nhóm"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 20 20"
                    fill="currentColor"
                    className="h-4 w-4"
                  >
                    <path
                      fillRule="evenodd"
                      d="M7.793 2.232a.75.75 0 01-.025 1.06L3.622 7.25h10.003a5.375 5.375 0 010 10.75H10.75a.75.75 0 010-1.5h2.875a3.875 3.875 0 000-7.75H3.622l4.146 3.957a.75.75 0 01-1.036 1.085l-5.5-5.25a.75.75 0 010-1.085l5.5-5.25a.75.75 0 011.06.025z"
                      clipRule="evenodd"
                    />
                  </svg>
                </button>
              )}

              {canDeleteArticle && (
                <button
                  type="button"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-md text-danger transition-colors hover:bg-danger/10 cursor-pointer"
                  aria-label="Xoá bài viết"
                  title="Xoá vĩnh viễn bài viết này"
                  onClick={() => onDeleteArticle(linkedArticle)}
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 20 20"
                    fill="currentColor"
                    className="h-4 w-4"
                  >
                    <path
                      fillRule="evenodd"
                      d="M8.75 1A2.75 2.75 0 006 3.75v.443c-.795.077-1.584.176-2.365.298a.75.75 0 10.23 1.482l.149-.022.841 10.518A2.75 2.75 0 007.596 19h4.807a2.75 2.75 0 002.742-2.53l.841-10.52.149.023a.75.75 0 00.23-1.482A41.03 41.03 0 0014 4.193V3.75A2.75 2.75 0 0011.25 1h-2.5zM10 4c.84 0 1.673.025 2.5.075V3.75c0-.69-.56-1.25-1.25-1.25h-2.5c-.69 0-1.25.56-1.25 1.25v.325C8.327 4.025 9.16 4 10 4zM8.58 7.72a.75.75 0 00-1.5.06l.3 7.5a.75.75 0 101.5-.06l-.3-7.5zm4.34.06a.75.75 0 10-1.5-.06l-.3 7.5a.75.75 0 101.5.06l.3-7.5z"
                      clipRule="evenodd"
                    />
                  </svg>
                </button>
              )}
            </>
          ) : (
            canUpdateMenu && (
              <button
                type="button"
                onClick={() => onUnassign(index)}
                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-danger transition-colors hover:bg-danger/10 cursor-pointer"
                aria-label="Xoá dòng tuỳ chỉnh"
                title="Xoá dòng liên kết / chữ tuỳ chỉnh này"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 20 20"
                  fill="currentColor"
                  className="h-4 w-4"
                >
                  <path
                    fillRule="evenodd"
                    d="M8.75 1A2.75 2.75 0 006 3.75v.443c-.795.077-1.584.176-2.365.298a.75.75 0 10.23 1.482l.149-.022.841 10.518A2.75 2.75 0 007.596 19h4.807a2.75 2.75 0 002.742-2.53l.841-10.52.149.023a.75.75 0 00.23-1.482A41.03 41.03 0 0014 4.193V3.75A2.75 2.75 0 0011.25 1h-2.5zM10 4c.84 0 1.673.025 2.5.075V3.75c0-.69-.56-1.25-1.25-1.25h-2.5c-.69 0-1.25.56-1.25 1.25v.325C8.327 4.025 9.16 4 10 4zM8.58 7.72a.75.75 0 00-1.5.06l.3 7.5a.75.75 0 101.5-.06l-.3-7.5zm4.34.06a.75.75 0 10-1.5-.06l-.3 7.5a.75.75 0 101.5.06l.3-7.5z"
                    clipRule="evenodd"
                  />
                </svg>
              </button>
            )
          )}
        </div>
      </td>
    </tr>
  );
}

// ─── Sortable Row for "Chưa gắn nhóm" & "Tất cả" Folders ─────

function SortablePoolArticleRow({
  solution,
  index,
  isDragDisabled,
  groupBadges,
  groups,
  canUpdateMenu,
  onQuickAssignGroup,
  onPublish,
  isPublishing,
  onDelete,
  canDelete,
  router,
}: {
  solution: Solution;
  index: number;
  isDragDisabled: boolean;
  groupBadges: { groupId: string; groupName: string; role: string }[];
  groups: MegaMenuSolutionItem[];
  canUpdateMenu: boolean;
  onQuickAssignGroup: (solution: Solution, groupId: string) => void;
  onPublish: (id: string, isPublished: boolean) => void;
  isPublishing: boolean;
  onDelete: () => void;
  canDelete: boolean;
  router: ReturnType<typeof useRouter>;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: solution.id,
    disabled: isDragDisabled,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    zIndex: isDragging ? 10 : "auto",
  };

  const displayOrder = solution.order ?? index + 1;

  return (
    <tr
      ref={setNodeRef}
      style={style}
      className={`border-b border-border bg-surface transition-colors hover:bg-surface-muted/50 ${
        isDragging ? "bg-surface-muted shadow-md" : ""
      }`}
    >
      <td className="w-10 px-3 py-2.5 text-center">
        {isDragDisabled ? (
          <span className="inline-block cursor-not-allowed text-text-muted/30">
            ≡
          </span>
        ) : (
          <button
            type="button"
            className="inline-flex cursor-grab items-center justify-center rounded p-1 text-text-muted hover:bg-surface-muted hover:text-text active:cursor-grabbing"
            aria-label="Kéo thả sắp xếp"
            {...attributes}
            {...listeners}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 20 20"
              fill="currentColor"
              className="h-4 w-4"
            >
              <path
                fillRule="evenodd"
                d="M2 4.75A.75.75 0 012.75 4h14.5a.75.75 0 010 1.5H2.75A.75.75 0 012 4.75zm0 10.5a.75.75 0 01.75-.75h14.5a.75.75 0 010 1.5H2.75a.75.75 0 01-.75-.75zM2 10a.75.75 0 01.75-.75h14.5a.75.75 0 010 1.5H2.75A.75.75 0 012 10z"
                clipRule="evenodd"
              />
            </svg>
          </button>
        )}
      </td>

      <td className="w-12 px-2 py-2.5 text-center">
        <span className="inline-flex items-center justify-center rounded bg-surface-muted px-2 py-0.5 font-mono text-xs font-semibold text-text-muted">
          #{displayOrder}
        </span>
      </td>

      <td className="w-16 px-2.5 py-2.5">
        <div className="h-10 w-14 overflow-hidden rounded-md border border-border bg-surface-muted">
          {solution.thumbnail ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={solution.thumbnail}
              alt={solution.title}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-xs text-text-muted">
              —
            </div>
          )}
        </div>
      </td>

      <td className="px-3 py-2.5">
        <div>
          <button
            type="button"
            onClick={() => router.push(`/solutions/${solution.id}`)}
            className="text-left font-medium text-text hover:text-primary hover:underline cursor-pointer"
          >
            {solution.title}
          </button>
          <p className="mt-0.5 line-clamp-1 text-xs text-text-muted">
            /solution/{solution.slug}
          </p>
        </div>
      </td>

      {/* Chuyển / Gắn vào nhóm Cột 2 */}
      <td className="min-w-[220px] px-3 py-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {groupBadges.map((b, i) => (
            <span
              key={`${b.groupId}-${i}`}
              className="inline-flex items-center gap-1 rounded bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary"
            >
              {b.groupName}
              <span className="font-normal text-text-muted">({b.role})</span>
            </span>
          ))}
          {canUpdateMenu && groups.length > 0 && (
            <select
              defaultValue=""
              onChange={(e) => {
                if (e.target.value) {
                  onQuickAssignGroup(solution, e.target.value);
                  e.target.value = "";
                }
              }}
              className="h-8 rounded-md border border-border bg-surface px-2 text-xs text-text focus:border-primary focus:outline-none"
            >
              <option value="">
                {groupBadges.length === 0
                  ? "-- Chọn nhóm để đưa vào --"
                  : "+ Gắn thêm nhóm..."}
              </option>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  Nhóm {g.name} (Cột 3)
                </option>
              ))}
            </select>
          )}
        </div>
      </td>

      <td className="w-28 px-2.5 py-2.5 text-center">
        <PublishToggle
          isPublished={solution.isPublished}
          onToggle={(val) => onPublish(solution.id, val)}
          isLoading={isPublishing}
        />
      </td>

      <td className="w-32 px-2.5 py-2.5 text-center text-xs text-text-muted">
        {groupBadges.length > 0
          ? groupBadges.map((b) => b.role).join(", ")
          : "Chưa gắn Menu"}
      </td>

      <td className="w-24 px-2.5 py-2.5 text-center">
        <div className="flex items-center justify-center gap-1">
          <button
            type="button"
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-primary transition-colors hover:bg-primary/10 cursor-pointer"
            aria-label="Sửa"
            onClick={() => router.push(`/solutions/${solution.id}`)}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 20 20"
              fill="currentColor"
              className="h-4 w-4"
            >
              <path d="M2.695 14.763l-1.262 3.154a.5.5 0 00.65.65l3.155-1.262a4 4 0 001.343-.885L17.5 5.5a2.121 2.121 0 00-3-3L3.58 13.42a4 4 0 00-.885 1.343z" />
            </svg>
          </button>
          {canDelete && (
            <button
              type="button"
              className="inline-flex h-7 w-7 items-center justify-center rounded-md text-danger transition-colors hover:bg-danger/10 cursor-pointer"
              aria-label="Xoá"
              onClick={onDelete}
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 20 20"
                fill="currentColor"
                className="h-4 w-4"
              >
                <path
                  fillRule="evenodd"
                  d="M8.75 1A2.75 2.75 0 006 3.75v.443c-.795.077-1.584.176-2.365.298a.75.75 0 10.23 1.482l.149-.022.841 10.518A2.75 2.75 0 007.596 19h4.807a2.75 2.75 0 002.742-2.53l.841-10.52.149.023a.75.75 0 00.23-1.482A41.03 41.03 0 0014 4.193V3.75A2.75 2.75 0 0011.25 1h-2.5zM10 4c.84 0 1.673.025 2.5.075V3.75c0-.69-.56-1.25-1.25-1.25h-2.5c-.69 0-1.25.56-1.25 1.25v.325C8.327 4.025 9.16 4 10 4zM8.58 7.72a.75.75 0 00-1.5.06l.3 7.5a.75.75 0 101.5-.06l-.3-7.5zm4.34.06a.75.75 0 10-1.5-.06l-.3 7.5a.75.75 0 101.5.06l.3-7.5z"
                  clipRule="evenodd"
                />
              </svg>
            </button>
          )}
        </div>
      </td>
    </tr>
  );
}

// ─── Main Inner Page (Option B) ──────────────────────────────

function SolutionsPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialGroupParam = searchParams.get("group") ?? "";

  const { toast } = useToast();
  const queryClient = useQueryClient();

  const canCreate = usePermission("solutions:create");
  const canDelete = usePermission("solutions:delete");
  const canUpdate = usePermission("solutions:update");
  const canUpdateMenu = usePermission("mega-menu:update");

  const [showPreview, setShowPreview] = useState(false);
  // activeFolder = groupId | "__unassigned__" | "__all__"
  const [activeFolderState, setActiveFolderState] = useState<string | null>(
    null,
  );

  // Filters when viewing "__all__" or "__unassigned__"
  const [filterFieldId, setFilterFieldId] = useState<string>("");
  const [filterPublished, setFilterPublished] = useState<"" | "true" | "false">(
    "",
  );
  const [searchQuery, setSearchQuery] = useState<string>("");

  // Modal state for creating / editing a Column 2 Group
  const [groupModalMode, setGroupModalMode] = useState<
    "closed" | "create" | "edit"
  >("closed");
  const [modalGroupName, setModalGroupName] = useState("");
  const [modalGroupSlug, setModalGroupSlug] = useState("");
  const [modalOverviewSolutionId, setModalOverviewSolutionId] = useState("");
  const [modalCtaLabel, setModalCtaLabel] = useState("");
  const [modalCtaHref, setModalCtaHref] = useState("");

  const { data: allSolutionsData, isLoading } = useSolutions({ limit: 100 });
  const { data: megaMenuData, isLoading: isMenuLoading } = useMegaMenuAdmin();
  const updateFullMenuMutation = useUpdateFullMegaMenu();
  const updateDetailsMutation = useUpdateMegaMenuDetails();
  const { data: operationFields } = useOperationFields();
  const deleteMutation = useDeleteSolution();
  const publishMutation = usePublishSolution();
  const reorderMutation = useReorderSolutions();

  const [deleteTarget, setDeleteTarget] = useState<Solution | null>(null);
  const [localPoolOrder, setLocalPoolOrder] = useState<Solution[] | null>(null);

  const allSolutions = useMemo(
    () => allSolutionsData?.items ?? [],
    [allSolutionsData?.items],
  );

  // Bài của đơn vị thành viên được quản lý ở "Về chúng tôi"
  const { data: organization } = useOrganization();
  const listedSolutions = useMemo(() => {
    const unitSlugs = getUnitSlugs(organization?.ecosystemMembers);
    return allSolutions.filter((s) => !unitSlugs.has(s.slug));
  }, [allSolutions, organization?.ecosystemMembers]);

  const groups = useMemo(
    () =>
      [...(megaMenuData?.solutions ?? [])].sort((a, b) => a.order - b.order),
    [megaMenuData?.solutions],
  );

  const defaultSolutionId =
    megaMenuData?.defaultSolutionId ?? groups[0]?.id ?? null;

  const activeFolder = useMemo(() => {
    const requested = activeFolderState ?? (initialGroupParam || null);
    if (requested === "__unassigned__" || requested === "__all__") {
      return requested;
    }
    if (requested && groups.some((g) => g.id === requested)) {
      return requested;
    }
    return defaultSolutionId ?? groups[0]?.id ?? "__all__";
  }, [activeFolderState, defaultSolutionId, groups, initialGroupParam]);

  const currentGroup = groups.find((g) => g.id === activeFolder);
  const currentChildItems = useMemo(
    () => flattenGroupItems(currentGroup),
    [currentGroup],
  );

  const currentOverviewArticle = useMemo(
    () =>
      currentGroup
        ? findArticleByHrefOrId(
            allSolutions,
            currentGroup.cta?.href,
            currentGroup.solutionId,
          )
        : undefined,
    [allSolutions, currentGroup],
  );

  // Map each solution ID -> which Mega Menu groups reference it
  const membershipsBySolutionId = useMemo(() => {
    const map = new Map<
      string,
      { groupId: string; groupName: string; role: string }[]
    >();
    const addBadge = (
      solId: string,
      groupId: string,
      groupName: string,
      role: string,
    ) => {
      const list = map.get(solId) ?? [];
      list.push({ groupId, groupName, role });
      map.set(solId, list);
    };

    groups.forEach((g) => {
      const overview = findArticleByHrefOrId(
        allSolutions,
        g.cta?.href,
        g.solutionId,
      );
      if (overview) {
        addBadge(overview.id, g.id, g.name, "Bài tổng quan");
      }
      flattenGroupItems(g).forEach((it) => {
        const child = findArticleByHrefOrId(
          allSolutions,
          it.href,
          it.solutionId,
        );
        if (child) {
          addBadge(
            child.id,
            g.id,
            g.name,
            it.isActive === false ? "Đang ẩn Cột 3" : "Mục con Cột 3",
          );
        }
      });
    });

    return map;
  }, [allSolutions, groups]);

  const unassignedSolutions = useMemo(
    () =>
      listedSolutions.filter((s) => !membershipsBySolutionId.has(s.id)),
    [listedSolutions, membershipsBySolutionId],
  );

  // Articles available to pick into currentGroup
  const pickableForCurrentGroup = useMemo(() => {
    if (!currentGroup) return [];
    const existingHrefs = new Set(
      currentChildItems.map((it) => (it.href ?? "").replace(/\/+$/, "")),
    );
    const existingIds = new Set(
      currentChildItems
        .map((it) => it.solutionId)
        .filter((x): x is string => Boolean(x)),
    );
    return allSolutions.filter(
      (s) =>
        s.id !== currentOverviewArticle?.id &&
        !existingIds.has(s.id) &&
        !existingHrefs.has(`/solution/${s.slug}`),
    );
  }, [allSolutions, currentChildItems, currentGroup, currentOverviewArticle?.id]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  // ── Column 2 Group Handlers ─────────────────────────────────

  const saveGroupsList = useCallback(
    (
      nextGroups: MegaMenuSolutionItem[],
      nextDefaultId: string | null = defaultSolutionId,
      successMsg = "Đã lưu cấu hình nhóm Giải pháp",
    ) => {
      const normalized = nextGroups.map((g, idx) => ({
        ...g,
        order: idx + 1,
        sections: (g.sections ?? []).map((sec) => ({
          title: sec.title ?? "",
          items: sanitizeSectionItems(sec.items ?? []),
        })),
      }));
      updateFullMenuMutation.mutate(
        {
          solutions: normalized,
          defaultSolutionId: nextDefaultId,
        },
        {
          onSuccess: () => {
            toast({ title: successMsg, color: "success" });
          },
          onError: (err) => {
            toast({
              title: "Lưu thất bại",
              description: err.message,
              color: "danger",
            });
          },
        },
      );
    },
    [defaultSolutionId, toast, updateFullMenuMutation],
  );

  const handleGroupTabDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event;
      if (!over || active.id === over.id) return;
      const oldIdx = groups.findIndex((g) => g.id === active.id);
      const newIdx = groups.findIndex((g) => g.id === over.id);
      if (oldIdx === -1 || newIdx === -1) return;
      const reordered = arrayMove(groups, oldIdx, newIdx);
      saveGroupsList(
        reordered,
        defaultSolutionId,
        "Đã cập nhật thứ tự nhóm Cột 2",
      );
    },
    [defaultSolutionId, groups, saveGroupsList],
  );

  const handleToggleGroupActive = (
    group: MegaMenuSolutionItem,
    active: boolean,
  ) => {
    const next = groups.map((g) =>
      g.id === group.id ? { ...g, isActive: active } : g,
    );
    saveGroupsList(
      next,
      defaultSolutionId,
      active
        ? `Đã hiện nhóm ${group.name} trên Cột 2`
        : `Đã ẩn nhóm ${group.name} khỏi Cột 2`,
    );
  };

  const handleSetDefaultGroup = (groupId: string) => {
    saveGroupsList(groups, groupId, "Đã đặt nhóm mặc định khi mở Mega Menu");
  };

  const openCreateGroupModal = () => {
    setModalGroupName("");
    setModalGroupSlug("");
    setModalOverviewSolutionId("");
    setModalCtaLabel("");
    setModalCtaHref("/solution");
    setGroupModalMode("create");
  };

  const openEditGroupModal = (group: MegaMenuSolutionItem) => {
    const linked = findArticleByHrefOrId(
      allSolutions,
      group.cta?.href,
      group.solutionId,
    );
    setModalGroupName(group.name);
    setModalGroupSlug(group.slug);
    setModalOverviewSolutionId(linked?.id ?? "");
    setModalCtaLabel(group.cta?.label ?? `Xem giải pháp ${group.name}`);
    setModalCtaHref(group.cta?.href ?? `/solution/${group.slug}`);
    setGroupModalMode("edit");
  };

  const handleSelectOverviewInModal = (solId: string) => {
    setModalOverviewSolutionId(solId);
    const found = allSolutions.find((s) => s.id === solId);
    if (found) {
      if (!modalGroupName.trim()) {
        setModalGroupName(found.title);
      }
      setModalGroupSlug(found.slug);
      setModalCtaHref(`/solution/${found.slug}`);
      if (!modalCtaLabel.trim()) {
        setModalCtaLabel(
          `Xem giải pháp ${modalGroupName.trim() || found.title}`,
        );
      }
    }
  };

  const handleSubmitGroupModal = () => {
    const name = modalGroupName.trim();
    if (!name) return;
    const slug = modalGroupSlug.trim() || toSlug(name) || `group-${Date.now()}`;
    const ctaLabel = modalCtaLabel.trim() || `Xem giải pháp ${name}`;
    const ctaHref = modalCtaHref.trim() || `/solution/${slug}`;

    if (groupModalMode === "create") {
      const id = groups.some((g) => g.id === slug)
        ? `${slug}-${Date.now().toString(36).slice(-4)}`
        : slug;
      const newGroup: MegaMenuSolutionItem = {
        id,
        name,
        slug,
        order: groups.length + 1,
        isActive: true,
        solutionId: modalOverviewSolutionId || null,
        sections: [{ title: "", items: [] }],
        cta: { label: ctaLabel, href: ctaHref },
      };
      const next = [...groups, newGroup];
      saveGroupsList(
        next,
        defaultSolutionId ?? id,
        `Đã thêm nhóm giải pháp "${name}"`,
      );
      setActiveFolderState(id);
    } else if (groupModalMode === "edit" && currentGroup) {
      const next = groups.map((g) =>
        g.id === currentGroup.id
          ? {
              ...g,
              name,
              slug,
              solutionId: modalOverviewSolutionId || null,
              cta: { label: ctaLabel, href: ctaHref },
            }
          : g,
      );
      saveGroupsList(next, defaultSolutionId, `Đã cập nhật nhóm "${name}"`);
    }

    setGroupModalMode("closed");
  };

  const handleDeleteCurrentGroup = () => {
    if (!currentGroup) return;
    const next = groups.filter((g) => g.id !== currentGroup.id);
    const nextDefault =
      defaultSolutionId === currentGroup.id
        ? (next[0]?.id ?? null)
        : defaultSolutionId;
    saveGroupsList(next, nextDefault, `Đã xoá nhóm "${currentGroup.name}"`);
    setActiveFolderState(next[0]?.id ?? "__all__");
    setGroupModalMode("closed");
  };

  // ── Column 3 Child Items Handlers ───────────────────────────

  const saveGroupChildren = useCallback(
    (
      group: MegaMenuSolutionItem,
      nextItems: MegaMenuSectionItem[],
      nextCta = group.cta,
      msg = "Đã cập nhật danh sách Cột 3",
    ) => {
      const sectionTitle = group.sections?.[0]?.title ?? "";
      const cleanedItems = sanitizeSectionItems(nextItems);
      updateDetailsMutation.mutate(
        {
          solutionId: group.id,
          sections: [{ title: sectionTitle, items: cleanedItems }],
          cta: nextCta,
        },
        {
          onSuccess: () => {
            toast({ title: msg, color: "success" });
          },
          onError: (err) => {
            toast({
              title: "Cập nhật thất bại",
              description: err.message,
              color: "danger",
            });
          },
        },
      );
    },
    [toast, updateDetailsMutation],
  );

  const handleChildDragEnd = useCallback(
    (event: DragEndEvent) => {
      if (!currentGroup) return;
      const { active, over } = event;
      if (!over || active.id === over.id) return;

      const rowIds = currentChildItems.map((_, i) => `child-${i}`);
      const oldIdx = rowIds.indexOf(String(active.id));
      const newIdx = rowIds.indexOf(String(over.id));
      if (oldIdx === -1 || newIdx === -1) return;

      const reordered = arrayMove(currentChildItems, oldIdx, newIdx);
      saveGroupChildren(
        currentGroup,
        reordered,
        currentGroup.cta,
        `Đã cập nhật thứ tự Cột 3 của ${currentGroup.name}`,
      );
    },
    [currentChildItems, currentGroup, saveGroupChildren],
  );

  const handleAttachExistingArticle = useCallback(
    (solutionId: string, targetGroup?: MegaMenuSolutionItem) => {
      const grp = targetGroup ?? currentGroup;
      const sol = allSolutions.find((s) => s.id === solutionId);
      if (!grp || !sol) return;
      const items = flattenGroupItems(grp);
      const href = `/solution/${sol.slug}`;
      if (
        items.some((it) => it.solutionId === sol.id || it.href === href)
      ) {
        toast({
          title: "Bài viết này đã có trong nhóm",
          color: "warning",
        });
        return;
      }
      saveGroupChildren(
        grp,
        [
          ...items,
          { label: sol.title, href, isActive: true, solutionId: sol.id },
        ],
        grp.cta,
        `Đã đưa "${sol.title}" vào nhóm ${grp.name}`,
      );
    },
    [allSolutions, currentGroup, saveGroupChildren, toast],
  );

  const handleAddCustomChild = () => {
    if (!currentGroup) return;
    saveGroupChildren(
      currentGroup,
      [
        ...currentChildItems,
        { label: "Mục liên kết mới", href: "", isActive: true },
      ],
      currentGroup.cta,
      "Đã thêm dòng mới vào Cột 3",
    );
  };

  const handleSaveChildLabel = (index: number, label: string) => {
    if (!currentGroup) return;
    const next = currentChildItems.map((it, idx) =>
      idx === index ? { ...it, label } : it,
    );
    saveGroupChildren(
      currentGroup,
      next,
      currentGroup.cta,
      "Đã lưu tên ngắn trên Cột 3 Menu",
    );
  };

  const handleSaveChildHref = (index: number, href: string) => {
    if (!currentGroup) return;
    const next = currentChildItems.map((it, idx) =>
      idx === index ? { ...it, href: href || undefined } : it,
    );
    saveGroupChildren(currentGroup, next);
  };

  const handleToggleChildCol3 = (index: number, show: boolean) => {
    if (!currentGroup) return;
    const next = currentChildItems.map((it, idx) =>
      idx === index ? { ...it, isActive: show } : it,
    );
    saveGroupChildren(
      currentGroup,
      next,
      currentGroup.cta,
      show ? "Đã bật hiển thị trên Cột 3" : "Đã ẩn khỏi Cột 3",
    );
  };

  const handleUnassignChild = (index: number) => {
    if (!currentGroup) return;
    const next = currentChildItems.filter((_, idx) => idx !== index);
    saveGroupChildren(
      currentGroup,
      next,
      currentGroup.cta,
      `Đã bỏ mục khỏi nhóm ${currentGroup.name}`,
    );
  };

  const handleChangeOverviewArticle = (solId: string) => {
    if (!currentGroup) return;
    const sol = allSolutions.find((s) => s.id === solId);
    if (!sol) return;
    const nextGroups = groups.map((g) =>
      g.id === currentGroup.id
        ? {
            ...g,
            solutionId: sol.id,
            cta: {
              label: g.cta?.label || `Xem giải pháp ${g.name}`,
              href: `/solution/${sol.slug}`,
            },
          }
        : g,
    );
    saveGroupsList(
      nextGroups,
      defaultSolutionId,
      `Đã gắn bài tổng quan cho nhóm ${currentGroup.name}`,
    );
  };

  // ── Pool ("Chưa gắn nhóm" & "Tất cả") Filtering & Reorder ────

  const poolBaseList =
    activeFolder === "__unassigned__" ? unassignedSolutions : listedSolutions;

  const isPoolFiltered = Boolean(
    filterFieldId || filterPublished !== "" || searchQuery.trim(),
  );

  const displayedPoolSolutions = useMemo(() => {
    const base = localPoolOrder ?? poolBaseList;
    const q = searchQuery.trim().toLowerCase();
    return base.filter((s) => {
      if (filterFieldId && s.field?.id !== filterFieldId) return false;
      if (filterPublished === "true" && !s.isPublished) return false;
      if (filterPublished === "false" && s.isPublished) return false;
      if (
        q &&
        !s.title.toLowerCase().includes(q) &&
        !s.slug.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [
    filterFieldId,
    filterPublished,
    localPoolOrder,
    poolBaseList,
    searchQuery,
  ]);

  const handlePoolDragEnd = useCallback(
    (event: DragEndEvent) => {
      if (activeFolder !== "__all__" || isPoolFiltered) return;
      const { active, over } = event;
      if (!over || active.id === over.id) return;

      const items = [...displayedPoolSolutions];
      const oldIdx = items.findIndex((s) => s.id === active.id);
      const newIdx = items.findIndex((s) => s.id === over.id);
      if (oldIdx === -1 || newIdx === -1) return;

      const reordered = arrayMove(items, oldIdx, newIdx);
      setLocalPoolOrder(reordered);

      const payload = reordered.map((s, i) => ({
        id: s.id,
        // Bài đơn vị thành viên đứng trước, không đánh số đè lên
        order: allSolutions.length - listedSolutions.length + i + 1,
      }));

      reorderMutation.mutate(payload, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: solutionKeys.all });
          setLocalPoolOrder(null);
          toast({ title: "Đã cập nhật vị trí bài viết", color: "success" });
        },
        onError: (error) => {
          setLocalPoolOrder(null);
          toast({
            title: "Sắp xếp thất bại",
            description: error.message,
            color: "danger",
          });
        },
      });
    },
    [
      allSolutions.length,
      listedSolutions.length,
      activeFolder,
      displayedPoolSolutions,
      isPoolFiltered,
      queryClient,
      reorderMutation,
      toast,
    ],
  );

  const handlePublish = useCallback(
    (id: string, isPublished: boolean) => {
      publishMutation.mutate(
        { id, isPublished },
        {
          onSuccess: () => {
            toast({
              title: isPublished ? "Đã xuất bản" : "Đã chuyển về bản nháp",
              color: "success",
            });
          },
          onError: (error) => {
            toast({
              title: "Thao tác thất bại",
              description: error.message,
              color: "danger",
            });
          },
        },
      );
    },
    [publishMutation, toast],
  );

  const handleDelete = useCallback(() => {
    if (!deleteTarget) return;
    const deletedId = deleteTarget.id;
    const deletedSlug = deleteTarget.slug;
    deleteMutation.mutate(deletedId, {
      onSuccess: () => {
        // Also clean up references to deleted article from any Mega Menu groups
        if (canUpdateMenu && groups.length > 0) {
          const cleanedGroups = groups.map((g) => ({
            ...g,
            solutionId: g.solutionId === deletedId ? null : g.solutionId,
            sections: [
              {
                title: g.sections?.[0]?.title ?? "",
                items: flattenGroupItems(g).filter(
                  (it) =>
                    it.solutionId !== deletedId &&
                    it.href !== `/solution/${deletedSlug}`,
                ),
              },
            ],
          }));
          updateFullMenuMutation.mutate({
            solutions: cleanedGroups,
            defaultSolutionId,
          });
        }

        toast({
          title: "Đã xoá",
          description: `"${deleteTarget.title}" đã được xoá.`,
          color: "success",
        });
        setDeleteTarget(null);
      },
      onError: (error) => {
        toast({
          title: "Xoá thất bại",
          description: error.message,
          color: "danger",
        });
      },
    });
  }, [
    canUpdateMenu,
    defaultSolutionId,
    deleteMutation,
    deleteTarget,
    groups,
    toast,
    updateFullMenuMutation,
  ]);

  if (isLoading || isMenuLoading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  return (
    <>
      <div className="space-y-5">
        {/* Page Header (Unified with Hoạt động!) */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-text">
              Quản lý Giải pháp (Nhóm Cột 2, Mục con Cột 3 &amp; Bài viết)
            </h1>
            <p className="text-sm text-text-muted">
              Chọn nhóm ở thanh Tab Cột 2 bên dưới để viết bài, kéo-thả thứ tự,
              đổi tên ngắn trên Menu và bật/tắt hiển thị trên cùng một bảng.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <AppButton
              variant="outline"
              onClick={() => setShowPreview((prev) => !prev)}
            >
              {showPreview ? "Ẩn xem thử Menu" : "Xem thử Mega Menu"}
            </AppButton>
            {canCreate && (
              <AppButton
                onClick={() =>
                  router.push(
                    currentGroup
                      ? `/solutions/new?assignGroup=${encodeURIComponent(currentGroup.id)}`
                      : "/solutions/new",
                  )
                }
              >
                {currentGroup
                  ? `+ Thêm bài vào ${currentGroup.name}`
                  : "+ Tạo bài viết Giải pháp mới"}
              </AppButton>
            )}
          </div>
        </div>

        {showPreview && (
          <MegaMenuWebPreview
            config={megaMenuData}
            onClose={() => setShowPreview(false)}
          />
        )}

        {/* ── OPTION B: TOP HORIZONTAL TABS FOR COLUMN 2 GROUPS ── */}
        <div className="rounded-xl border border-border bg-surface p-3 shadow-sm space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
            <span className="text-xs font-bold uppercase tracking-wider text-text-muted">
              Cột 2 Mega Menu — Chọn nhóm giải pháp (kéo `≡` để đổi thứ tự Cột
              2):
            </span>
            {canUpdateMenu && (
              <button
                type="button"
                onClick={openCreateGroupModal}
                className="text-xs font-semibold text-primary hover:underline cursor-pointer"
              >
                + Thêm nhóm Cột 2
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={handleGroupTabDragEnd}
            >
              <SortableContext
                items={groups.map((g) => g.id)}
                strategy={horizontalListSortingStrategy}
              >
                {groups.map((grp) => (
                  <SortableGroupTab
                    key={grp.id}
                    group={grp}
                    isSelected={activeFolder === grp.id}
                    isDefault={grp.id === defaultSolutionId}
                    childCount={flattenGroupItems(grp).length}
                    isDragDisabled={
                      !canUpdateMenu || updateFullMenuMutation.isPending
                    }
                    onSelect={() => setActiveFolderState(grp.id)}
                  />
                ))}
              </SortableContext>
            </DndContext>

            <div className="mx-1 h-5 w-px shrink-0 bg-border" />

            <button
              type="button"
              onClick={() => setActiveFolderState("__unassigned__")}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                activeFolder === "__unassigned__"
                  ? "border-primary bg-primary text-primary-fg shadow-2xs"
                  : "border-border bg-surface text-text-muted hover:bg-surface-muted hover:text-text"
              }`}
            >
              <span>Chưa gắn nhóm</span>
              <span
                className={`rounded-full px-1.5 py-0.2 text-[11px] ${
                  activeFolder === "__unassigned__"
                    ? "bg-white/20 text-white"
                    : "bg-amber-500/15 text-amber-700"
                }`}
              >
                {unassignedSolutions.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveFolderState("__all__")}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                activeFolder === "__all__"
                  ? "border-primary bg-primary text-primary-fg shadow-2xs"
                  : "border-border bg-surface text-text-muted hover:bg-surface-muted hover:text-text"
              }`}
            >
              <span>Tất cả</span>
              <span className="opacity-75">({listedSolutions.length})</span>
            </button>
          </div>
        </div>

        {/* ── FULL-WIDTH HOẠT ĐỘNG-STYLE TABLE WORKSPACE ── */}
        <div className="overflow-hidden rounded-xl border border-border bg-surface shadow-sm">
          {currentGroup ? (
            <>
              {/* Group Context Strip & Pinned Overview Article */}
              <div className="border-b border-border p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="text-base font-bold text-text">
                      Nhóm {currentGroup.name}
                    </h2>
                    {currentGroup.id === defaultSolutionId ? (
                      <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">
                        ★ Mặc định khi mở
                      </span>
                    ) : (
                      canUpdateMenu && (
                        <button
                          type="button"
                          onClick={() =>
                            handleSetDefaultGroup(currentGroup.id)
                          }
                          className="rounded-full border border-border px-2.5 py-0.5 text-xs text-text-muted hover:border-primary hover:text-primary cursor-pointer"
                        >
                          Đặt làm mặc định
                        </button>
                      )
                    )}
                    <div className="pl-1">
                      <FormSwitch
                        id={`switch-grp-col2-${currentGroup.id}`}
                        label="Hiện nhóm ở Cột 2"
                        checked={currentGroup.isActive !== false}
                        disabled={!canUpdateMenu}
                        onChange={(e) =>
                          handleToggleGroupActive(
                            currentGroup,
                            e.target.checked,
                          )
                        }
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {canUpdateMenu && pickableForCurrentGroup.length > 0 && (
                      <select
                        defaultValue=""
                        onChange={(e) => {
                          if (e.target.value) {
                            handleAttachExistingArticle(e.target.value);
                            e.target.value = "";
                          }
                        }}
                        className="h-8 max-w-[270px] rounded-md border border-border bg-surface px-2.5 text-xs text-text focus:border-primary focus:outline-none"
                      >
                        <option value="">
                          + Nhặt bài có sẵn đưa vào {currentGroup.name}...
                        </option>
                        {pickableForCurrentGroup.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.title}
                          </option>
                        ))}
                      </select>
                    )}

                    {canUpdateMenu && (
                      <button
                        type="button"
                        onClick={handleAddCustomChild}
                        className="h-8 rounded-md border border-border px-2.5 text-xs font-medium text-text hover:bg-surface-muted cursor-pointer"
                      >
                        + Dòng link tuỳ chỉnh
                      </button>
                    )}

                    {canUpdateMenu && (
                      <button
                        type="button"
                        onClick={() => openEditGroupModal(currentGroup)}
                        className="h-8 rounded-md border border-border px-2.5 text-xs font-medium text-text hover:bg-surface-muted cursor-pointer"
                      >
                        Cài đặt nhóm
                      </button>
                    )}
                  </div>
                </div>

                {/* Pinned Overview Article & Bottom CTA Banner */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-primary/25 bg-primary/5 px-3.5 py-2.5 text-xs">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-10 w-14 shrink-0 overflow-hidden rounded border border-border bg-surface">
                      {currentOverviewArticle?.thumbnail ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={currentOverviewArticle.thumbnail}
                          alt={currentOverviewArticle.title}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-[10px] font-bold text-primary">
                          CTA
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded bg-primary px-1.5 py-0.5 text-[10px] font-bold uppercase text-primary-fg">
                          Bài tổng quan &amp; CTA
                        </span>
                        {currentOverviewArticle ? (
                          <button
                            type="button"
                            onClick={() =>
                              router.push(
                                `/solutions/${currentOverviewArticle.id}`,
                              )
                            }
                            className="truncate font-semibold text-text hover:text-primary hover:underline cursor-pointer"
                          >
                            {currentOverviewArticle.title}
                          </button>
                        ) : (
                          <span className="italic text-text-muted">
                            Chưa gắn bài viết tổng quan riêng
                          </span>
                        )}
                      </div>
                      <div className="text-text-muted">
                        Nút cuối Cột 3:{" "}
                        <strong className="text-primary">
                          {currentGroup.cta?.label ||
                            `Xem giải pháp ${currentGroup.name}`}{" "}
                          →
                        </strong>{" "}
                        ({currentGroup.cta?.href || "/solution"})
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {currentOverviewArticle && (
                      <PublishToggle
                        isPublished={currentOverviewArticle.isPublished}
                        onToggle={(val) =>
                          handlePublish(currentOverviewArticle.id, val)
                        }
                        isLoading={publishMutation.isPending}
                      />
                    )}

                    {canUpdateMenu && allSolutions.length > 0 && (
                      <select
                        value={currentOverviewArticle?.id ?? ""}
                        onChange={(e) => {
                          if (e.target.value) {
                            handleChangeOverviewArticle(e.target.value);
                          }
                        }}
                        className="h-7 max-w-[210px] rounded border border-border bg-surface px-2 text-xs text-text focus:border-primary focus:outline-none"
                      >
                        <option value="">-- Đổi bài tổng quan --</option>
                        {allSolutions.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.title}
                          </option>
                        ))}
                      </select>
                    )}

                    {currentOverviewArticle ? (
                      <button
                        type="button"
                        onClick={() =>
                          router.push(`/solutions/${currentOverviewArticle.id}`)
                        }
                        className="rounded border border-primary/30 bg-surface px-2.5 py-1 font-semibold text-primary hover:bg-primary/10 cursor-pointer"
                      >
                        Sửa bài tổng quan
                      </button>
                    ) : (
                      canCreate && (
                        <button
                          type="button"
                          onClick={() =>
                            router.push(
                              `/solutions/new?assignOverview=${encodeURIComponent(currentGroup.id)}`,
                            )
                          }
                          className="rounded border border-primary/30 bg-surface px-2.5 py-1 font-semibold text-primary hover:bg-primary/10 cursor-pointer"
                        >
                          + Viết bài tổng quan
                        </button>
                      )
                    )}
                  </div>
                </div>
              </div>

              {/* Group Children Table (Identical columns to Hoạt động!) */}
              <div className="overflow-x-auto">
                <DndContext
                  sensors={sensors}
                  collisionDetection={closestCenter}
                  onDragEnd={handleChildDragEnd}
                >
                  <table className="w-full text-left text-sm text-text">
                    <thead className="border-b border-border bg-surface-muted/60 text-xs font-semibold uppercase text-text-muted">
                      <tr>
                        <th className="w-10 px-3 py-3 text-center">
                          <span className="sr-only">Kéo thả</span>
                        </th>
                        <th className="w-12 px-2 py-3 text-center">STT</th>
                        <th className="w-16 px-2.5 py-3">Ảnh</th>
                        <th className="px-3 py-3">Bài viết Giải pháp</th>
                        <th className="px-3 py-3">
                          Tên ngắn trên Cột 3 Menu
                        </th>
                        <th className="w-28 px-2.5 py-3 text-center">
                          Xuất bản bài
                        </th>
                        <th className="w-32 px-2.5 py-3 text-center">
                          Hiện Cột 3 Menu
                        </th>
                        <th className="w-28 px-2.5 py-3 text-center">
                          Thao tác
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {currentChildItems.length === 0 ? (
                        <tr>
                          <td
                            colSpan={8}
                            className="px-4 py-10 text-center text-sm text-text-muted"
                          >
                            Nhóm <strong>{currentGroup.name}</strong> chưa có
                            bài viết con nào ở Cột 3. Bấm{" "}
                            <strong>
                              &ldquo;+ Thêm bài vào {currentGroup.name}&rdquo;
                            </strong>{" "}
                            hoặc chọn ở ô{" "}
                            <strong>
                              &ldquo;+ Nhặt bài có sẵn đưa vào{" "}
                              {currentGroup.name}&rdquo;
                            </strong>{" "}
                            phía trên.
                          </td>
                        </tr>
                      ) : (
                        <SortableContext
                          items={currentChildItems.map((_, i) => `child-${i}`)}
                          strategy={verticalListSortingStrategy}
                        >
                          {currentChildItems.map((item, idx) => {
                            const stableKey = `${item.solutionId || item.href || item.label}::${idx}`;
                            return (
                              <SortableGroupChildRow
                                key={stableKey}
                                rowId={`child-${idx}`}
                                item={item}
                                index={idx}
                                linkedArticle={findArticleByHrefOrId(
                                  allSolutions,
                                  item.href,
                                  item.solutionId,
                                )}
                                canUpdateMenu={canUpdateMenu}
                                canDeleteArticle={canDelete}
                                isPublishing={publishMutation.isPending}
                                onPublish={handlePublish}
                                onSaveLabel={handleSaveChildLabel}
                                onSaveHref={handleSaveChildHref}
                                onToggleCol3={handleToggleChildCol3}
                                onUnassign={handleUnassignChild}
                                onDeleteArticle={(art) => setDeleteTarget(art)}
                                onEditArticle={(id) =>
                                  router.push(`/solutions/${id}`)
                                }
                              />
                            );
                          })}
                        </SortableContext>
                      )}
                    </tbody>
                  </table>
                </DndContext>
              </div>
            </>
          ) : (
            /* ── UNASSIGNED OR ALL ARTICLES FOLDER (Same table layout!) ── */
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4">
                <div className="text-xs text-text-muted">
                  {activeFolder === "__unassigned__" ? (
                    <>
                      <strong className="text-text">
                        Các bài viết chưa gắn vào nhóm Cột 2 nào (
                        {unassignedSolutions.length}):
                      </strong>{" "}
                      Chọn nhóm ở cột <em>&ldquo;Chuyển vào nhóm Cột 2&rdquo;</em>{" "}
                      để đưa bài vào Cột 3 của nhóm đó ngay lập tức.
                    </>
                  ) : (
                    <>
                      <strong className="text-text">
                        Toàn bộ kho bài viết Giải pháp ({listedSolutions.length}):
                      </strong>{" "}
                      Tìm nhanh, lọc hoặc gắn bài viết vào các nhóm Cột 2.
                    </>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Tìm tên hoặc slug..."
                    className="h-8 w-44 rounded-md border border-border bg-surface px-2.5 text-xs text-text focus:border-primary focus:outline-none"
                  />

                  <DropdownSelect
                    value={filterFieldId}
                    onChange={(val) => {
                      setLocalPoolOrder(null);
                      setFilterFieldId(val || "");
                    }}
                    options={[
                      { value: "", label: "Tất cả lĩnh vực" },
                      ...(operationFields?.map((field) => ({
                        value: field.id,
                        label: field.name,
                      })) ?? []),
                    ]}
                  />

                  <DropdownSelect
                    value={filterPublished}
                    onChange={(val) => {
                      setLocalPoolOrder(null);
                      setFilterPublished(
                        (val as "" | "true" | "false") ?? "",
                      );
                    }}
                    options={[
                      { value: "", label: "Tất cả trạng thái" },
                      { value: "true", label: "Đã xuất bản" },
                      { value: "false", label: "Bản nháp" },
                    ]}
                  />

                  {isPoolFiltered && (
                    <button
                      type="button"
                      onClick={() => {
                        setFilterFieldId("");
                        setFilterPublished("");
                        setSearchQuery("");
                      }}
                      className="text-xs font-medium text-primary hover:underline cursor-pointer"
                    >
                      Xoá lọc
                    </button>
                  )}
                </div>
              </div>

              <div className="overflow-x-auto">
                <DndContext
                  sensors={sensors}
                  collisionDetection={closestCenter}
                  onDragEnd={handlePoolDragEnd}
                >
                  <SortableContext
                    items={displayedPoolSolutions.map((s) => s.id)}
                    strategy={verticalListSortingStrategy}
                  >
                    <table className="w-full text-left text-sm text-text">
                      <thead className="border-b border-border bg-surface-muted/60 text-xs font-semibold uppercase text-text-muted">
                        <tr>
                          <th className="w-10 px-3 py-3 text-center" />
                          <th className="w-12 px-2 py-3 text-center">STT</th>
                          <th className="w-16 px-2.5 py-3">Ảnh</th>
                          <th className="px-3 py-3">Bài viết Giải pháp</th>
                          <th className="px-3 py-3">
                            Chuyển / Gắn vào nhóm Cột 2
                          </th>
                          <th className="w-28 px-2.5 py-3 text-center">
                            Xuất bản bài
                          </th>
                          <th className="w-32 px-2.5 py-3 text-center">
                            Vai trò Menu
                          </th>
                          <th className="w-24 px-2.5 py-3 text-center">
                            Thao tác
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {displayedPoolSolutions.length === 0 ? (
                          <tr>
                            <td
                              colSpan={8}
                              className="py-10 text-center text-sm text-text-muted"
                            >
                              {activeFolder === "__unassigned__"
                                ? "Tất cả bài viết đều đã được gắn vào nhóm Menu!"
                                : "Không tìm thấy bài viết nào phù hợp."}
                            </td>
                          </tr>
                        ) : (
                          displayedPoolSolutions.map((solution, idx) => (
                            <SortablePoolArticleRow
                              key={solution.id}
                              solution={solution}
                              index={idx}
                              isDragDisabled={
                                activeFolder !== "__all__" ||
                                isPoolFiltered ||
                                !canUpdate ||
                                reorderMutation.isPending
                              }
                              groupBadges={
                                membershipsBySolutionId.get(solution.id) ?? []
                              }
                              groups={groups}
                              canUpdateMenu={canUpdateMenu}
                              onQuickAssignGroup={(sol, grpId) => {
                                const grp = groups.find((g) => g.id === grpId);
                                if (grp) {
                                  handleAttachExistingArticle(sol.id, grp);
                                }
                              }}
                              onPublish={handlePublish}
                              isPublishing={publishMutation.isPending}
                              onDelete={() => setDeleteTarget(solution)}
                              canDelete={canDelete}
                              router={router}
                            />
                          ))
                        )}
                      </tbody>
                    </table>
                  </SortableContext>
                </DndContext>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Create / Edit Group Modal */}
      <Modal
        isOpen={groupModalMode !== "closed"}
        onClose={() => setGroupModalMode("closed")}
      >
        <ModalContent>
          <ModalHeader>
            {groupModalMode === "create"
              ? "Thêm Nhóm Giải pháp mới (Cột 2)"
              : `Cài đặt nhóm "${currentGroup?.name ?? ""}"`}
          </ModalHeader>
          <ModalBody className="space-y-3">
            {allSolutions.length > 0 && (
              <div>
                <label className="mb-1 block text-xs font-medium text-text">
                  Gắn với Bài viết tổng quan có sẵn (tự điền link &amp; CTA)
                </label>
                <select
                  value={modalOverviewSolutionId}
                  onChange={(e) => handleSelectOverviewInModal(e.target.value)}
                  className="h-9 w-full rounded-md border border-border bg-surface px-3 text-sm text-text focus:border-primary focus:outline-none"
                >
                  <option value="">-- Không chọn / Nhập thủ công --</option>
                  {allSolutions.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title} (/solution/{s.slug})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <FormInput
              label="Tên nhóm hiển thị ở Cột 2"
              value={modalGroupName}
              onChange={(e) => {
                const val = e.target.value;
                setModalGroupName(val);
                if (groupModalMode === "create") {
                  const s = toSlug(val);
                  setModalGroupSlug(s);
                  if (!modalOverviewSolutionId) {
                    setModalCtaHref(s ? `/solution/${s}` : "/solution");
                  }
                  setModalCtaLabel(val ? `Xem giải pháp ${val}` : "");
                }
              }}
              placeholder="VD: UAV, AI, AutoTimelapse..."
            />

            <FormInput
              label="Mã định danh (Slug)"
              value={modalGroupSlug}
              onChange={(e) => setModalGroupSlug(e.target.value)}
              placeholder="VD: uav"
            />

            <FormInput
              label="Chữ trên nút CTA cuối Cột 3"
              value={modalCtaLabel}
              onChange={(e) => setModalCtaLabel(e.target.value)}
              placeholder="VD: Xem giải pháp UAV"
            />

            <FormInput
              label="Đường dẫn nút CTA"
              value={modalCtaHref}
              onChange={(e) => setModalCtaHref(e.target.value)}
              placeholder="VD: /solution/uav"
            />
          </ModalBody>
          <ModalFooter className="flex items-center justify-between">
            <div>
              {groupModalMode === "edit" && (
                <AppButton
                  color="danger"
                  variant="ghost"
                  onClick={handleDeleteCurrentGroup}
                >
                  Xoá nhóm này
                </AppButton>
              )}
            </div>
            <div className="flex items-center gap-2">
              <AppButton
                variant="ghost"
                onClick={() => setGroupModalMode("closed")}
              >
                Huỷ
              </AppButton>
              <AppButton
                onClick={handleSubmitGroupModal}
                disabled={!modalGroupName.trim()}
                isLoading={updateFullMenuMutation.isPending}
              >
                {groupModalMode === "create" ? "Thêm nhóm" : "Lưu cài đặt"}
              </AppButton>
            </div>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* Delete Article Modal */}
      <Modal isOpen={!!deleteTarget} onClose={() => setDeleteTarget(null)}>
        <ModalContent>
          <ModalHeader>Xác nhận xoá bài viết</ModalHeader>
          <ModalBody>
            <p>
              Bạn có chắc muốn xoá vĩnh viễn bài viết giải pháp{" "}
              <strong>{deleteTarget?.title}</strong>?
            </p>
          </ModalBody>
          <ModalFooter>
            <AppButton variant="ghost" onClick={() => setDeleteTarget(null)}>
              Huỷ
            </AppButton>
            <AppButton
              color="danger"
              isLoading={deleteMutation.isPending}
              onClick={handleDelete}
            >
              Xoá
            </AppButton>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </>
  );
}

export default function SolutionsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-64 items-center justify-center">
          <Spinner size="lg" />
        </div>
      }
    >
      <SolutionsPageInner />
    </Suspense>
  );
}
