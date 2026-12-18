"use client";

import { Suspense, useState, useMemo, useCallback } from "react";
import { useRouter, useSearchParams } from "next/navigation";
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
import { PublishToggle, TablePagination } from "@/components/shared";
import {
  useSolutions,
  useDeleteSolution,
  usePublishSolution,
  useReorderSolutions,
  solutionKeys,
  type SolutionFilters,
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
      typeof it === "string" ? { label: it } : { label: it.label, href: it.href },
    ),
  );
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

// ─── Child Row inside Right Detail Panel (Column 3) ──────────

function GroupChildItemRow({
  item,
  index,
  total,
  linkedArticle,
  canUpdateMenu,
  onMove,
  onSaveLabel,
  onSaveHref,
  onRemove,
  onEditArticle,
}: {
  item: MegaMenuSectionItem;
  index: number;
  total: number;
  linkedArticle?: Solution;
  canUpdateMenu: boolean;
  onMove: (index: number, dir: -1 | 1) => void;
  onSaveLabel: (index: number, label: string) => void;
  onSaveHref: (index: number, href: string) => void;
  onRemove: (index: number) => void;
  onEditArticle: (articleId: string) => void;
}) {
  const [draftLabel, setDraftLabel] = useState<string | null>(null);
  const [draftHref, setDraftHref] = useState<string | null>(null);

  const labelVal = draftLabel ?? item.label;
  const hrefVal = draftHref ?? item.href ?? "";

  const commitLabel = () => {
    if (draftLabel === null) return;
    const trimmed = draftLabel.trim();
    setDraftLabel(null);
    if (trimmed && trimmed !== item.label) {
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
    <div className="flex flex-col gap-2.5 p-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-1 items-start gap-2.5 min-w-0">
        <div className="flex items-center gap-1 pt-1 shrink-0">
          <button
            type="button"
            disabled={index === 0 || !canUpdateMenu}
            onClick={() => onMove(index, -1)}
            className="rounded border border-border px-1.5 py-0.5 text-xs text-text-muted hover:bg-surface-muted hover:text-text disabled:opacity-35 cursor-pointer"
            title="Đưa lên"
          >
            ↑
          </button>
          <button
            type="button"
            disabled={index === total - 1 || !canUpdateMenu}
            onClick={() => onMove(index, 1)}
            className="rounded border border-border px-1.5 py-0.5 text-xs text-text-muted hover:bg-surface-muted hover:text-text disabled:opacity-35 cursor-pointer"
            title="Đưa xuống"
          >
            ↓
          </button>
        </div>

        <div className="flex-1 min-w-0 space-y-1.5">
          <input
            type="text"
            value={labelVal}
            disabled={!canUpdateMenu}
            onChange={(e) => setDraftLabel(e.target.value)}
            onBlur={commitLabel}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.currentTarget.blur();
            }}
            placeholder="Tên mục hiển thị ở Cột 3..."
            className="w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-xs font-medium text-text focus:border-primary focus:outline-none"
          />

          {linkedArticle ? (
            <div className="flex flex-wrap items-center gap-2 text-xs text-text-muted">
              <span className="truncate">
                Bài viết:{" "}
                <strong className="font-medium text-text">
                  {linkedArticle.title}
                </strong>{" "}
                (/solution/{linkedArticle.slug})
              </span>
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                  linkedArticle.isPublished
                    ? "bg-emerald-500/15 text-emerald-600"
                    : "bg-amber-500/15 text-amber-700"
                }`}
              >
                {linkedArticle.isPublished ? "Đã xuất bản" : "Bản nháp"}
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-text-muted shrink-0">
                Link tuỳ chỉnh:
              </span>
              <input
                type="text"
                value={hrefVal}
                disabled={!canUpdateMenu}
                onChange={(e) => setDraftHref(e.target.value)}
                onBlur={commitHref}
                onKeyDown={(e) => {
                  if (e.key === "Enter") e.currentTarget.blur();
                }}
                placeholder="Bỏ trống nếu chỉ hiện chữ, hoặc nhập /solution/..."
                className="flex-1 rounded border border-border bg-surface px-2 py-1 text-xs text-text-muted focus:border-primary focus:text-text focus:outline-none"
              />
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center justify-end gap-2 shrink-0">
        {linkedArticle && (
          <button
            type="button"
            onClick={() => onEditArticle(linkedArticle.id)}
            className="rounded-md border border-primary/30 bg-primary/5 px-2.5 py-1.5 text-xs font-semibold text-primary hover:bg-primary/10 cursor-pointer"
          >
            Sửa bài viết
          </button>
        )}
        {canUpdateMenu && (
          <button
            type="button"
            onClick={() => onRemove(index)}
            className="rounded-md px-2.5 py-1.5 text-xs font-medium text-danger hover:bg-danger/10 cursor-pointer"
            title="Gỡ mục này khỏi Cột 3 (không xoá bài viết gốc)"
          >
            Gỡ khỏi nhóm
          </button>
        )}
      </div>
    </div>
  );
}

// ─── Sortable Row for "Tất cả bài viết" Tab ──────────────────

function SortableSolutionRow({
  solution,
  index,
  page,
  limit,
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
  page: number;
  limit: number;
  isDragDisabled: boolean;
  groupBadges: { groupName: string; role: string }[];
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

  const displayOrder = solution.order ?? (page - 1) * limit + index + 1;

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
            ≡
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

      {/* Thuộc nhóm Mega Menu */}
      <td className="px-3 py-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {groupBadges.length > 0 ? (
            groupBadges.map((b, i) => (
              <span
                key={`${b.groupName}-${i}`}
                className="inline-flex items-center gap-1 rounded bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary"
              >
                {b.groupName}
                <span className="font-normal text-text-muted">({b.role})</span>
              </span>
            ))
          ) : (
            <span className="text-xs text-text-muted">Chưa gắn Menu</span>
          )}
          {canUpdateMenu && groups.length > 0 && (
            <select
              defaultValue=""
              onChange={(e) => {
                if (e.target.value) {
                  onQuickAssignGroup(solution, e.target.value);
                  e.target.value = "";
                }
              }}
              className="h-7 rounded border border-border bg-surface px-1.5 text-xs text-text-muted focus:border-primary focus:outline-none"
            >
              <option value="">+ Gắn vào nhóm...</option>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  Nhóm {g.name} (Cột 3)
                </option>
              ))}
            </select>
          )}
        </div>
      </td>

      <td className="px-2.5 py-2.5 text-center">
        <PublishToggle
          isPublished={solution.isPublished}
          onToggle={(val) => onPublish(solution.id, val)}
          isLoading={isPublishing}
        />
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

// ─── Main Inner Component ────────────────────────────────────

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

  const [viewMode, setViewMode] = useState<"split" | "all">("split");
  const [showPreview, setShowPreview] = useState(false);
  const [selectedGroupState, setSelectedGroupState] =
    useState<string>(initialGroupParam);

  // Modal state for creating / editing a Column 2 Group
  const [groupModalMode, setGroupModalMode] = useState<
    "closed" | "create" | "edit"
  >("closed");
  const [modalGroupName, setModalGroupName] = useState("");
  const [modalGroupSlug, setModalGroupSlug] = useState("");
  const [modalOverviewSolutionId, setModalOverviewSolutionId] = useState("");
  const [modalCtaLabel, setModalCtaLabel] = useState("");
  const [modalCtaHref, setModalCtaHref] = useState("");

  // Filters for "All Articles" tab
  const [filters, setFilters] = useState<SolutionFilters>({
    page: 1,
    limit: 20,
    fieldId: "",
    isPublished: "",
  });

  const { data: solutionsData, isLoading } = useSolutions(filters);
  const { data: allSolutionsData } = useSolutions({ limit: 100 });
  const { data: megaMenuData, isLoading: isMenuLoading } = useMegaMenuAdmin();
  const updateFullMenuMutation = useUpdateFullMegaMenu();
  const updateDetailsMutation = useUpdateMegaMenuDetails();
  const { data: operationFields } = useOperationFields();
  const deleteMutation = useDeleteSolution();
  const publishMutation = usePublishSolution();
  const reorderMutation = useReorderSolutions();

  const [deleteTarget, setDeleteTarget] = useState<Solution | null>(null);
  const [localOrder, setLocalOrder] = useState<Solution[] | null>(null);

  const allSolutions = useMemo(
    () => allSolutionsData?.items ?? solutionsData?.items ?? [],
    [allSolutionsData?.items, solutionsData?.items],
  );

  const groups = useMemo(
    () =>
      [...(megaMenuData?.solutions ?? [])].sort((a, b) => a.order - b.order),
    [megaMenuData?.solutions],
  );

  const defaultSolutionId =
    megaMenuData?.defaultSolutionId ?? groups[0]?.id ?? null;

  const selectedGroupId =
    selectedGroupState && groups.some((g) => g.id === selectedGroupState)
      ? selectedGroupState
      : (defaultSolutionId ?? groups[0]?.id ?? "");

  const currentGroup = groups.find((g) => g.id === selectedGroupId);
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
    const map = new Map<string, { groupName: string; role: string }[]>();
    const addBadge = (solId: string, groupName: string, role: string) => {
      const list = map.get(solId) ?? [];
      list.push({ groupName, role });
      map.set(solId, list);
    };

    groups.forEach((g) => {
      const overview = findArticleByHrefOrId(
        allSolutions,
        g.cta?.href,
        g.solutionId,
      );
      if (overview) {
        addBadge(overview.id, g.name, "Bài tổng quan");
      }
      flattenGroupItems(g).forEach((it) => {
        const child = findArticleByHrefOrId(allSolutions, it.href);
        if (child) {
          addBadge(child.id, g.name, "Mục con Cột 3");
        }
      });
    });

    return map;
  }, [allSolutions, groups]);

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

  const handleMoveGroup = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= groups.length) return;
    const next = [...groups];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    saveGroupsList(next, defaultSolutionId, "Đã cập nhật thứ tự Cột 2");
  };

  const handleToggleGroupActive = (group: MegaMenuSolutionItem, active: boolean) => {
    const next = groups.map((g) =>
      g.id === group.id ? { ...g, isActive: active } : g,
    );
    saveGroupsList(
      next,
      defaultSolutionId,
      active ? `Đã hiện nhóm ${group.name}` : `Đã ẩn nhóm ${group.name}`,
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
        setModalCtaLabel(`Xem giải pháp ${modalGroupName.trim() || found.title}`);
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
      setSelectedGroupState(id);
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
    setSelectedGroupState(next[0]?.id ?? "");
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
      updateDetailsMutation.mutate(
        {
          solutionId: group.id,
          sections: [{ title: sectionTitle, items: nextItems }],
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

  const handleAttachExistingArticle = useCallback(
    (solutionId: string, targetGroup?: MegaMenuSolutionItem) => {
      const grp = targetGroup ?? currentGroup;
      const sol = allSolutions.find((s) => s.id === solutionId);
      if (!grp || !sol) return;
      const items = flattenGroupItems(grp);
      const href = `/solution/${sol.slug}`;
      if (items.some((it) => it.href === href)) {
        toast({
          title: "Bài viết này đã có trong nhóm",
          color: "warning",
        });
        return;
      }
      saveGroupChildren(
        grp,
        [...items, { label: sol.title, href }],
        grp.cta,
        `Đã gắn "${sol.title}" vào nhóm ${grp.name}`,
      );
    },
    [allSolutions, currentGroup, saveGroupChildren, toast],
  );

  const handleAddCustomChild = () => {
    if (!currentGroup) return;
    saveGroupChildren(
      currentGroup,
      [...currentChildItems, { label: "Mục mới", href: "" }],
      currentGroup.cta,
      "Đã thêm mục mới vào Cột 3",
    );
  };

  const handleMoveChild = (index: number, dir: -1 | 1) => {
    if (!currentGroup) return;
    const target = index + dir;
    if (target < 0 || target >= currentChildItems.length) return;
    const next = [...currentChildItems];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    saveGroupChildren(
      currentGroup,
      next,
      currentGroup.cta,
      "Đã đổi thứ tự mục Cột 3",
    );
  };

  const handleSaveChildLabel = (index: number, label: string) => {
    if (!currentGroup) return;
    const next = currentChildItems.map((it, idx) =>
      idx === index ? { ...it, label } : it,
    );
    saveGroupChildren(currentGroup, next);
  };

  const handleSaveChildHref = (index: number, href: string) => {
    if (!currentGroup) return;
    const next = currentChildItems.map((it, idx) =>
      idx === index ? { ...it, href: href || undefined } : it,
    );
    saveGroupChildren(currentGroup, next);
  };

  const handleRemoveChild = (index: number) => {
    if (!currentGroup) return;
    const next = currentChildItems.filter((_, idx) => idx !== index);
    saveGroupChildren(
      currentGroup,
      next,
      currentGroup.cta,
      "Đã gỡ mục khỏi Cột 3",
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

  // ── "Tất cả bài viết" Table Handlers ────────────────────────

  const isFiltered = Boolean(
    filters.fieldId ||
      (filters.isPublished !== "" && filters.isPublished !== undefined),
  );

  const displayedSolutions = useMemo(() => {
    return localOrder ?? (solutionsData?.items ?? []);
  }, [localOrder, solutionsData?.items]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event;
      if (!over || active.id === over.id) return;

      const items = [...displayedSolutions];
      const oldIdx = items.findIndex((s) => s.id === active.id);
      const newIdx = items.findIndex((s) => s.id === over.id);
      if (oldIdx === -1 || newIdx === -1) return;

      const reordered = arrayMove(items, oldIdx, newIdx);
      setLocalOrder(reordered);

      const baseOrder = ((filters.page || 1) - 1) * (filters.limit || 20);
      const payload = reordered.map((s, i) => ({
        id: s.id,
        order: baseOrder + i + 1,
      }));

      reorderMutation.mutate(payload, {
        onSuccess: () => {
          queryClient.setQueryData(
            solutionKeys.list(filters),
            (old: unknown) => {
              if (!old || typeof old !== "object") return old;
              return {
                ...old,
                items: reordered.map((item, idx) => ({
                  ...item,
                  order: baseOrder + idx + 1,
                })),
              };
            },
          );
          setLocalOrder(null);
          toast({ title: "Đã cập nhật vị trí bài viết", color: "success" });
        },
        onError: (error) => {
          setLocalOrder(null);
          toast({
            title: "Sắp xếp thất bại",
            description: error.message,
            color: "danger",
          });
        },
      });
    },
    [displayedSolutions, filters, reorderMutation, queryClient, toast],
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
    deleteMutation.mutate(deleteTarget.id, {
      onSuccess: () => {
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
  }, [deleteTarget, deleteMutation, toast]);

  if (isLoading || isMenuLoading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  const totalArticlesCount =
    allSolutionsData?.total ?? solutionsData?.total ?? allSolutions.length;

  return (
    <>
      <div className="space-y-5">
        {/* Top Header */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <span className="mb-1 inline-block rounded bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
              Gộp Danh mục 2 + Danh mục 3 + Bài viết Giải pháp
            </span>
            <h1 className="text-xl font-bold text-text">
              Quản lý Giải pháp &amp; Nội dung chi tiết
            </h1>
            <p className="text-sm text-text-muted">
              Chọn <strong>Nhóm giải pháp (Cột 2)</strong> ở khung trái để quản
              lý và viết bài cho các <strong>Giải pháp con (Cột 3)</strong> ngay
              ở khung phải.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <AppButton
              variant="outline"
              onClick={() => setShowPreview((prev) => !prev)}
            >
              {showPreview ? "Ẩn xem thử Menu" : "Xem thử Mega Menu"}
            </AppButton>

            <div className="inline-flex rounded-lg border border-border bg-surface p-0.5">
              <button
                type="button"
                onClick={() => setViewMode("split")}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  viewMode === "split"
                    ? "bg-primary text-primary-fg shadow-2xs"
                    : "text-text-muted hover:text-text"
                }`}
              >
                Theo bố cục Menu (Cột 2 &amp; 3)
              </button>
              <button
                type="button"
                onClick={() => setViewMode("all")}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  viewMode === "all"
                    ? "bg-primary text-primary-fg shadow-2xs"
                    : "text-text-muted hover:text-text"
                }`}
              >
                Tất cả bài viết ({totalArticlesCount})
              </button>
            </div>
          </div>
        </div>

        {showPreview && (
          <MegaMenuWebPreview
            config={megaMenuData}
            onClose={() => setShowPreview(false)}
          />
        )}

        {/* ── VIEW A: SPLIT MASTER-DETAIL (Cột 2 trái - Cột 3 & Bài viết phải) ── */}
        {viewMode === "split" ? (
          <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[270px_1fr]">
            {/* LEFT PANE: Cột 2 — Nhóm Giải pháp */}
            <div className="rounded-xl border border-border bg-surface p-3 shadow-sm space-y-2.5">
              <div className="flex items-center justify-between px-1">
                <span className="text-xs font-bold uppercase tracking-wider text-text-muted">
                  Cột 2: Nhóm Giải pháp ({groups.length})
                </span>
                {canUpdateMenu && (
                  <button
                    type="button"
                    onClick={openCreateGroupModal}
                    className="text-xs font-semibold text-primary hover:underline cursor-pointer"
                  >
                    + Thêm nhóm
                  </button>
                )}
              </div>

              {groups.length === 0 ? (
                <div className="py-6 text-center text-xs text-text-muted">
                  Chưa có nhóm giải pháp nào.
                </div>
              ) : (
                <div className="space-y-1.5">
                  {groups.map((grp, idx) => {
                    const isSelected = grp.id === selectedGroupId;
                    const isDefault = grp.id === defaultSolutionId;
                    const count = flattenGroupItems(grp).length;
                    return (
                      <div
                        key={grp.id}
                        onClick={() => setSelectedGroupState(grp.id)}
                        className={`group flex items-center justify-between gap-2 rounded-lg border px-3 py-2.5 transition-colors cursor-pointer ${
                          isSelected
                            ? "border-primary bg-primary/10"
                            : "border-transparent hover:border-border hover:bg-surface-muted/60"
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 text-sm font-bold text-text">
                            <span className="truncate">{grp.name}</span>
                            {isDefault && (
                              <span
                                className="text-xs text-primary"
                                title="Mặc định khi mở Mega Menu"
                              >
                                ★
                              </span>
                            )}
                            {grp.isActive === false && (
                              <span className="rounded bg-surface-muted px-1.5 py-0.5 text-[10px] font-normal text-text-muted">
                                Đang ẩn
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-text-muted">
                            {count} giải pháp con
                          </div>
                        </div>

                        {canUpdateMenu && (
                          <div
                            className="flex items-center gap-1 shrink-0"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => handleMoveGroup(idx, -1)}
                              className="rounded border border-border px-1.5 py-0.5 text-[11px] text-text-muted hover:bg-surface hover:text-text disabled:opacity-30 cursor-pointer"
                              title="Lên"
                            >
                              ↑
                            </button>
                            <button
                              type="button"
                              disabled={idx === groups.length - 1}
                              onClick={() => handleMoveGroup(idx, 1)}
                              className="rounded border border-border px-1.5 py-0.5 text-[11px] text-text-muted hover:bg-surface hover:text-text disabled:opacity-30 cursor-pointer"
                              title="Xuống"
                            >
                              ↓
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* RIGHT PANE: Cột 3 + Bài viết thuộc nhóm đang chọn */}
            <div className="min-w-0 rounded-xl border border-border bg-surface p-4 shadow-sm space-y-4">
              {!currentGroup ? (
                <div className="py-12 text-center text-sm text-text-muted">
                  Chọn hoặc thêm một nhóm giải pháp ở khung bên trái để bắt đầu.
                </div>
              ) : (
                <>
                  {/* Selected Group Top Toolbar */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3.5">
                    <div>
                      <div className="text-xs text-text-muted">
                        Nhóm đang chọn (Cột 2):
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2">
                        <h2 className="text-lg font-bold text-text">
                          {currentGroup.name}
                        </h2>
                        {currentGroup.id === defaultSolutionId ? (
                          <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">
                            ★ Mặc định khi mở menu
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
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <FormSwitch
                        id={`switch-grp-active-${currentGroup.id}`}
                        label="Hiện nhóm trên Menu"
                        checked={currentGroup.isActive !== false}
                        disabled={!canUpdateMenu}
                        onChange={(e) =>
                          handleToggleGroupActive(
                            currentGroup,
                            e.target.checked,
                          )
                        }
                      />
                      {canUpdateMenu && (
                        <AppButton
                          size="sm"
                          variant="outline"
                          onClick={() => openEditGroupModal(currentGroup)}
                        >
                          Cài đặt nhóm
                        </AppButton>
                      )}
                      {canCreate && (
                        <AppButton
                          size="sm"
                          onClick={() =>
                            router.push(
                              `/solutions/new?assignGroup=${encodeURIComponent(currentGroup.id)}`,
                            )
                          }
                        >
                          + Viết bài giải pháp con mới
                        </AppButton>
                      )}
                    </div>
                  </div>

                  {/* Overview Article & Bottom CTA Box */}
                  <div className="rounded-lg border border-border bg-surface-muted/30 p-3.5 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-text-muted">
                        Bài viết tổng quan của nhóm &amp; Nút CTA cuối Cột 3
                      </span>
                      <div className="flex items-center gap-2">
                        {currentOverviewArticle ? (
                          <button
                            type="button"
                            onClick={() =>
                              router.push(
                                `/solutions/${currentOverviewArticle.id}`,
                              )
                            }
                            className="rounded-md border border-primary/30 bg-primary/5 px-2.5 py-1 text-xs font-semibold text-primary hover:bg-primary/10 cursor-pointer"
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
                              className="rounded-md border border-primary/30 bg-primary/5 px-2.5 py-1 text-xs font-semibold text-primary hover:bg-primary/10 cursor-pointer"
                            >
                              + Viết bài tổng quan mới
                            </button>
                          )
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between text-xs">
                      <div className="space-y-0.5">
                        {currentOverviewArticle ? (
                          <div className="font-semibold text-text">
                            {currentOverviewArticle.title}
                          </div>
                        ) : (
                          <div className="text-text-muted italic">
                            Chưa gắn bài viết tổng quan (đang trỏ về{" "}
                            {currentGroup.cta?.href || "/solution"})
                          </div>
                        )}
                        <div className="text-text-muted">
                          Nút CTA:{" "}
                          <strong className="text-primary">
                            {currentGroup.cta?.label ||
                              `Xem giải pháp ${currentGroup.name}`}{" "}
                            →
                          </strong>{" "}
                          ({currentGroup.cta?.href || "/solution"})
                        </div>
                      </div>

                      {canUpdateMenu && allSolutions.length > 0 && (
                        <select
                          value={currentOverviewArticle?.id ?? ""}
                          onChange={(e) => {
                            if (e.target.value) {
                              handleChangeOverviewArticle(e.target.value);
                            }
                          }}
                          className="h-8 max-w-[260px] rounded-md border border-border bg-surface px-2.5 text-xs text-text focus:border-primary focus:outline-none"
                        >
                          <option value="">
                            -- Chọn bài viết làm tổng quan nhóm --
                          </option>
                          {allSolutions.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.title}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  </div>

                  {/* Column 3 Children List */}
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-text-muted">
                        Cột 3: Các giải pháp / bài viết con thuộc{" "}
                        {currentGroup.name} ({currentChildItems.length})
                      </span>

                      {canUpdateMenu && (
                        <div className="flex flex-wrap items-center gap-2">
                          {allSolutions.length > 0 && (
                            <select
                              defaultValue=""
                              onChange={(e) => {
                                if (e.target.value) {
                                  handleAttachExistingArticle(e.target.value);
                                  e.target.value = "";
                                }
                              }}
                              className="h-8 max-w-[260px] rounded-md border border-border bg-surface px-2.5 text-xs text-text focus:border-primary focus:outline-none"
                            >
                              <option value="">
                                + Gắn bài viết có sẵn vào {currentGroup.name}...
                              </option>
                              {allSolutions.map((s) => (
                                <option key={s.id} value={s.id}>
                                  {s.title}
                                </option>
                              ))}
                            </select>
                          )}
                          <button
                            type="button"
                            onClick={handleAddCustomChild}
                            className="rounded-md border border-border px-2.5 py-1.5 text-xs font-medium text-text hover:bg-surface-muted cursor-pointer"
                          >
                            + Thêm dòng text/link
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="divide-y divide-border rounded-lg border border-border">
                      {currentChildItems.length === 0 ? (
                        <div className="p-8 text-center text-xs text-text-muted">
                          Nhóm <strong>{currentGroup.name}</strong> chưa có mục
                          con nào ở Cột 3. Bấm{" "}
                          <strong>&ldquo;+ Viết bài giải pháp con mới&rdquo;</strong>{" "}
                          hoặc chọn từ <strong>&ldquo;+ Gắn bài viết có sẵn&rdquo;</strong>.
                        </div>
                      ) : (
                        currentChildItems.map((item, idx) => (
                          <GroupChildItemRow
                            key={`${item.label}-${item.href ?? ""}-${idx}`}
                            item={item}
                            index={idx}
                            total={currentChildItems.length}
                            linkedArticle={findArticleByHrefOrId(
                              allSolutions,
                              item.href,
                            )}
                            canUpdateMenu={canUpdateMenu}
                            onMove={handleMoveChild}
                            onSaveLabel={handleSaveChildLabel}
                            onSaveHref={handleSaveChildHref}
                            onRemove={handleRemoveChild}
                            onEditArticle={(id) =>
                              router.push(`/solutions/${id}`)
                            }
                          />
                        ))
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        ) : (
          /* ── VIEW B: TẤT CẢ BÀI VIẾT GIẢI PHÁP ── */
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <DropdownSelect
                  value={filters.fieldId ?? ""}
                  onChange={(val) => {
                    setLocalOrder(null);
                    setFilters((f) => ({
                      ...f,
                      fieldId: val || undefined,
                      page: 1,
                    }));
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
                  value={
                    filters.isPublished === ""
                      ? ""
                      : filters.isPublished
                        ? "true"
                        : "false"
                  }
                  onChange={(val) => {
                    setLocalOrder(null);
                    setFilters((f) => ({
                      ...f,
                      isPublished: val === "" ? "" : val === "true",
                      page: 1,
                    }));
                  }}
                  options={[
                    { value: "", label: "Tất cả trạng thái" },
                    { value: "true", label: "Đã xuất bản" },
                    { value: "false", label: "Bản nháp" },
                  ]}
                />

                {isFiltered && (
                  <button
                    type="button"
                    onClick={() => {
                      setLocalOrder(null);
                      setFilters((f) => ({
                        ...f,
                        fieldId: "",
                        isPublished: "",
                        page: 1,
                      }));
                    }}
                    className="text-xs font-medium text-primary hover:underline cursor-pointer"
                  >
                    Xoá bộ lọc
                  </button>
                )}
              </div>

              {canCreate && (
                <AppButton onClick={() => router.push("/solutions/new")}>
                  + Tạo bài viết Giải pháp mới
                </AppButton>
              )}
            </div>

            <div className="overflow-x-auto rounded-lg border border-border bg-surface shadow-sm">
              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragEnd={handleDragEnd}
              >
                <SortableContext
                  items={displayedSolutions.map((s) => s.id)}
                  strategy={verticalListSortingStrategy}
                >
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border bg-surface-muted/50">
                        <th className="w-10 px-3 py-2.5 text-center text-xs font-semibold uppercase text-text-muted" />
                        <th className="w-12 px-2 py-2.5 text-center text-xs font-semibold uppercase text-text-muted">
                          STT
                        </th>
                        <th className="w-16 px-2.5 py-2.5 text-left text-xs font-semibold uppercase text-text-muted">
                          Ảnh
                        </th>
                        <th className="px-3 py-2.5 text-left text-xs font-semibold uppercase text-text-muted">
                          Tiêu đề bài viết
                        </th>
                        <th className="px-3 py-2.5 text-left text-xs font-semibold uppercase text-text-muted">
                          Thuộc nhóm Menu (Cột 2)
                        </th>
                        <th className="px-2.5 py-2.5 text-center text-xs font-semibold uppercase text-text-muted">
                          Trạng thái
                        </th>
                        <th className="w-24 px-2.5 py-2.5 text-center text-xs font-semibold uppercase text-text-muted">
                          Thao tác
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {displayedSolutions.length === 0 ? (
                        <tr>
                          <td
                            colSpan={7}
                            className="py-12 text-center text-sm text-text-muted"
                          >
                            Chưa có bài viết giải pháp nào
                          </td>
                        </tr>
                      ) : (
                        displayedSolutions.map((solution, idx) => (
                          <SortableSolutionRow
                            key={solution.id}
                            solution={solution}
                            index={idx}
                            page={filters.page || 1}
                            limit={filters.limit || 20}
                            isDragDisabled={
                              isFiltered ||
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
                              if (grp) handleAttachExistingArticle(sol.id, grp);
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

            <TablePagination
              currentPage={filters.page || 1}
              totalPages={solutionsData?.totalPages || 1}
              onPageChange={(page) => {
                setLocalOrder(null);
                setFilters((f) => ({ ...f, page }));
              }}
              limit={filters.limit || 20}
              onLimitChange={(limit) => {
                setLocalOrder(null);
                setFilters((f) => ({ ...f, limit, page: 1 }));
              }}
              label="Danh sách bài viết giải pháp"
              disabled={isLoading || reorderMutation.isPending}
              className="mt-4"
            />
          </div>
        )}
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
              Bạn có chắc muốn xoá bài viết giải pháp{" "}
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
