"use client";

import { useState, useMemo, useCallback } from "react";
import { useRouter } from "next/navigation";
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
  usePrograms,
  useDeleteProgram,
  usePublishProgram,
  useReorderPrograms,
  programKeys,
  type ProgramFilters,
} from "@/features/programs/api";
import {
  useMegaMenuAdmin,
  useUpdateMegaMenuActivities,
} from "@/features/mega-menu/api";
import { MegaMenuWebPreview } from "@/features/mega-menu/MegaMenuWebPreview";
import { useOperationFields } from "@/features/operation-fields/api";
import { usePermission } from "@/hooks/usePermission";
import { useQueryClient } from "@tanstack/react-query";
import type { Program } from "@/types/program";
import type { MegaMenuActivityItem } from "@/types/mega-menu";

function findMatchingActivity(
  program: Program,
  activities: MegaMenuActivityItem[],
): MegaMenuActivityItem | undefined {
  return activities.find(
    (a) =>
      a.programId === program.id || a.href === `/programs/${program.slug}`,
  );
}

// ─── Sortable Row ────────────────────────────────────────────

function SortableProgramRow({
  program,
  index,
  page,
  limit,
  isDragDisabled,
  onPublish,
  isPublishing,
  onDelete,
  canDelete,
  canUpdateMenu,
  menuItem,
  onToggleMenu,
  onSaveMenuLabel,
  router,
}: {
  program: Program;
  index: number;
  page: number;
  limit: number;
  isDragDisabled: boolean;
  onPublish: (id: string, isPublished: boolean) => void;
  isPublishing: boolean;
  onDelete: () => void;
  canDelete: boolean;
  canUpdateMenu: boolean;
  menuItem?: MegaMenuActivityItem;
  onToggleMenu: (program: Program, show: boolean, customLabel?: string) => void;
  onSaveMenuLabel: (program: Program, label: string) => void;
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
    id: program.id,
    disabled: isDragDisabled,
  });

  const [draftLabel, setDraftLabel] = useState<string | null>(null);
  const currentLabel = draftLabel ?? menuItem?.label ?? program.title;
  const isShownInMenu = Boolean(menuItem && menuItem.isActive !== false);

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    zIndex: isDragging ? 10 : "auto",
  };

  const displayOrder = program.order ?? (page - 1) * limit + index + 1;

  const commitLabel = () => {
    if (draftLabel === null) return;
    const trimmed = draftLabel.trim() || program.title;
    setDraftLabel(null);
    if (trimmed !== (menuItem?.label ?? program.title)) {
      onSaveMenuLabel(program, trimmed);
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
        {isDragDisabled ? (
          <span
            className="inline-block cursor-not-allowed text-text-muted/30"
            title="Không thể sắp xếp khi đang lọc dữ liệu hoặc đang lưu"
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
          </span>
        ) : (
          <button
            type="button"
            className="inline-flex cursor-grab items-center justify-center rounded p-1 text-text-muted transition-colors hover:bg-surface-muted hover:text-text active:cursor-grabbing"
            title="Kéo thả để sắp xếp vị trí hiển thị & thứ tự Cột 1 Menu"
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

      {/* STT / Order Badge */}
      <td className="w-12 px-2 py-2.5 text-center">
        <span className="inline-flex items-center justify-center rounded bg-surface-muted px-2 py-0.5 font-mono text-xs font-semibold text-text-muted">
          #{displayOrder}
        </span>
      </td>

      {/* Thumbnail */}
      <td className="w-16 px-2.5 py-2.5">
        <div className="h-10 w-14 overflow-hidden rounded-md border border-border bg-surface-muted">
          {program.thumbnail ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={program.thumbnail}
              alt={program.title}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-text-muted/40">
              —
            </div>
          )}
        </div>
      </td>

      {/* Title & Slug */}
      <td className="px-3 py-2.5">
        <div>
          <button
            type="button"
            className="text-left font-medium text-text hover:text-primary hover:underline transition-colors cursor-pointer"
            onClick={() => router.push(`/programs/${program.id}`)}
          >
            {program.title}
          </button>
          <p className="mt-0.5 line-clamp-1 text-xs text-text-muted">
            /programs/{program.slug}
          </p>
        </div>
      </td>

      {/* Short label on Mega Menu Column 1 */}
      <td className="min-w-[210px] px-3 py-2.5">
        <input
          type="text"
          value={currentLabel}
          disabled={!canUpdateMenu}
          onChange={(e) => setDraftLabel(e.target.value)}
          onBlur={commitLabel}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.currentTarget.blur();
            }
          }}
          placeholder={program.title}
          title="Nhấn Enter hoặc click ra ngoài để lưu tên hiển thị trên Cột 1 Mega Menu"
          className="w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-xs text-text focus:border-primary focus:outline-none disabled:opacity-50"
        />
      </td>

      {/* Publish status */}
      <td className="w-28 px-2.5 py-2.5 text-center">
        <PublishToggle
          isPublished={program.isPublished}
          onToggle={(val) => onPublish(program.id, val)}
          isLoading={isPublishing}
        />
      </td>

      {/* Show in Mega Menu Column 1 */}
      <td className="w-32 px-2.5 py-2.5 text-center">
        <div className="inline-flex justify-center">
          <FormSwitch
            id={`switch-prog-menu-${program.id}`}
            checked={isShownInMenu}
            disabled={!canUpdateMenu}
            onChange={(e) =>
              onToggleMenu(program, e.target.checked, currentLabel)
            }
          />
        </div>
      </td>

      {/* Actions */}
      <td className="w-24 px-2.5 py-2.5 text-center">
        <div className="flex items-center justify-center gap-1">
          <button
            type="button"
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-primary transition-colors hover:bg-primary/10 cursor-pointer"
            aria-label="Sửa bài viết"
            title="Sửa bài viết Hoạt động"
            onClick={() => router.push(`/programs/${program.id}`)}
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
              title="Xoá bài viết"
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

// ─── Main Page ───────────────────────────────────────────────

export default function ProgramsPage() {
  const router = useRouter();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const canCreate = usePermission("programs:create");
  const canDelete = usePermission("programs:delete");
  const canUpdate = usePermission("programs:update");
  const canUpdateMenu = usePermission("mega-menu:update");

  // ── Filters ──────────────────────────────────────────────────
  const [filters, setFilters] = useState<ProgramFilters>({
    page: 1,
    limit: 20,
    fieldId: "",
    isPublished: "",
  });

  const { data: programsData, isLoading } = usePrograms(filters);
  const { data: allProgramsData } = usePrograms({ limit: 100 });
  const { data: megaMenuData } = useMegaMenuAdmin();
  const updateActivitiesMutation = useUpdateMegaMenuActivities();
  const { data: operationFields } = useOperationFields();
  const deleteMutation = useDeleteProgram();
  const publishMutation = usePublishProgram();
  const reorderMutation = useReorderPrograms();

  const [deleteTarget, setDeleteTarget] = useState<Program | null>(null);
  const [localOrder, setLocalOrder] = useState<Program[] | null>(null);
  const [showPreview, setShowPreview] = useState(false);

  const isFiltered = Boolean(
    filters.fieldId ||
      (filters.isPublished !== "" && filters.isPublished !== undefined),
  );

  const displayedPrograms = useMemo(() => {
    return localOrder ?? (programsData?.items ?? []);
  }, [localOrder, programsData?.items]);

  const activities = useMemo(
    () => megaMenuData?.activities ?? [],
    [megaMenuData?.activities],
  );

  // Orphaned custom menu items not tied to any existing program
  const customOnlyActivities = useMemo(() => {
    const allProgs = allProgramsData?.items ?? displayedPrograms;
    return activities.filter(
      (act) =>
        !allProgs.some(
          (p) => act.programId === p.id || act.href === `/programs/${p.slug}`,
        ),
    );
  }, [activities, allProgramsData?.items, displayedPrograms]);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 5,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  // Sync Mega Menu activities order with programs list order
  const syncActivitiesWithPrograms = useCallback(
    (orderedPrograms: Program[], currentActivities: MegaMenuActivityItem[]) => {
      const next: MegaMenuActivityItem[] = [];
      const usedIds = new Set<string>();

      orderedPrograms.forEach((prog, idx) => {
        const match = findMatchingActivity(prog, currentActivities);
        if (match) {
          usedIds.add(match.id);
          next.push({
            ...match,
            programId: prog.id,
            href: `/programs/${prog.slug}`,
            order: idx + 1,
          });
        }
      });

      currentActivities.forEach((act) => {
        if (!usedIds.has(act.id)) {
          next.push({ ...act, order: next.length + 1 });
        }
      });

      return next.map((item, idx) => ({ ...item, order: idx + 1 }));
    },
    [],
  );

  const handleToggleMenu = useCallback(
    (program: Program, show: boolean, customLabel?: string) => {
      const allProgs = allProgramsData?.items ?? displayedPrograms;
      const existing = findMatchingActivity(program, activities);
      let updated: MegaMenuActivityItem[];

      if (existing) {
        updated = activities.map((a) =>
          a.id === existing.id
            ? {
                ...a,
                programId: program.id,
                label: (customLabel ?? a.label).trim() || program.title,
                href: `/programs/${program.slug}`,
                isActive: show,
              }
            : a,
        );
      } else {
        updated = [
          ...activities,
          {
            id: `act-${program.id}`,
            programId: program.id,
            label: (customLabel ?? program.title).trim() || program.title,
            href: `/programs/${program.slug}`,
            order: activities.length + 1,
            isActive: show,
          },
        ];
      }

      const synced = syncActivitiesWithPrograms(allProgs, updated);
      updateActivitiesMutation.mutate(
        { activities: synced },
        {
          onSuccess: () => {
            toast({
              title: show
                ? "Đã bật hiển thị trên Cột 1 Mega Menu"
                : "Đã ẩn khỏi Cột 1 Mega Menu",
              color: "success",
            });
          },
          onError: (err) => {
            toast({
              title: "Cập nhật Mega Menu thất bại",
              description: err.message,
              color: "danger",
            });
          },
        },
      );
    },
    [
      activities,
      allProgramsData?.items,
      displayedPrograms,
      syncActivitiesWithPrograms,
      toast,
      updateActivitiesMutation,
    ],
  );

  const handleSaveMenuLabel = useCallback(
    (program: Program, label: string) => {
      const allProgs = allProgramsData?.items ?? displayedPrograms;
      const existing = findMatchingActivity(program, activities);
      if (!existing) {
        // Save custom label in inactive state until toggled on, or keep if already shown
        const next = syncActivitiesWithPrograms(allProgs, [
          ...activities,
          {
            id: `act-${program.id}`,
            programId: program.id,
            label,
            href: `/programs/${program.slug}`,
            order: activities.length + 1,
            isActive: false,
          },
        ]);
        updateActivitiesMutation.mutate({ activities: next });
        return;
      }

      const updated = activities.map((a) =>
        a.id === existing.id
          ? { ...a, label, programId: program.id, href: `/programs/${program.slug}` }
          : a,
      );
      updateActivitiesMutation.mutate(
        { activities: syncActivitiesWithPrograms(allProgs, updated) },
        {
          onSuccess: () => {
            toast({
              title: "Đã cập nhật tên hiển thị trên Menu",
              color: "success",
            });
          },
        },
      );
    },
    [
      activities,
      allProgramsData?.items,
      displayedPrograms,
      syncActivitiesWithPrograms,
      toast,
      updateActivitiesMutation,
    ],
  );

  const handleRemoveCustomActivity = useCallback(
    (id: string) => {
      const next = activities
        .filter((a) => a.id !== id)
        .map((a, idx) => ({ ...a, order: idx + 1 }));
      updateActivitiesMutation.mutate(
        { activities: next },
        {
          onSuccess: () => {
            toast({ title: "Đã xoá mục liên kết tuỳ chỉnh", color: "success" });
          },
        },
      );
    },
    [activities, toast, updateActivitiesMutation],
  );

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event;
      if (!over || active.id === over.id) return;

      const items = [...displayedPrograms];
      const oldIdx = items.findIndex((p) => p.id === active.id);
      const newIdx = items.findIndex((p) => p.id === over.id);
      if (oldIdx === -1 || newIdx === -1) return;

      const reordered = arrayMove(items, oldIdx, newIdx);
      setLocalOrder(reordered);

      const baseOrder = ((filters.page || 1) - 1) * (filters.limit || 20);
      const payload = reordered.map((p, i) => ({
        id: p.id,
        order: baseOrder + i + 1,
      }));

      reorderMutation.mutate(payload, {
        onSuccess: () => {
          queryClient.setQueryData(
            programKeys.list(filters),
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

          // Also sync Mega Menu Column 1 order if user has permission
          if (canUpdateMenu && activities.length > 0) {
            const synced = syncActivitiesWithPrograms(reordered, activities);
            updateActivitiesMutation.mutate({ activities: synced });
          }

          toast({
            title: "Đã cập nhật thứ tự Hoạt động & Cột 1 Menu",
            color: "success",
          });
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
    [
      activities,
      canUpdateMenu,
      displayedPrograms,
      filters,
      queryClient,
      reorderMutation,
      syncActivitiesWithPrograms,
      toast,
      updateActivitiesMutation,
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
        if (canUpdateMenu) {
          const remaining = activities
            .filter(
              (a) =>
                a.programId !== deletedId &&
                a.href !== `/programs/${deletedSlug}`,
            )
            .map((a, idx) => ({ ...a, order: idx + 1 }));
          if (remaining.length !== activities.length) {
            updateActivitiesMutation.mutate({ activities: remaining });
          }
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
    activities,
    canUpdateMenu,
    deleteMutation,
    deleteTarget,
    toast,
    updateActivitiesMutation,
  ]);

  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  return (
    <>
      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <span className="mb-1 inline-block rounded bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
              Danh mục 1 • Cột trái Mega Menu
            </span>
            <h1 className="text-xl font-bold text-text">
              Quản lý Hoạt động (Bài viết &amp; Cột 1 Menu)
            </h1>
            <p className="text-sm text-text-muted">
              Viết bài Hoạt động, kéo-thả đổi thứ tự và bật công tắc{" "}
              <strong>Hiện Cột 1 Menu</strong> ngay trên cùng một bảng.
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
              <AppButton onClick={() => router.push("/programs/new")}>
                + Thêm bài Hoạt động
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

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-3">
          <DropdownSelect
            value={filters.fieldId ?? ""}
            onChange={(val) =>
              setFilters((f) => ({
                ...f,
                fieldId: val || undefined,
                page: 1,
              }))
            }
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
            onChange={(val) =>
              setFilters((f) => ({
                ...f,
                isPublished: val === "" ? "" : val === "true",
                page: 1,
              }))
            }
            options={[
              { value: "", label: "Tất cả trạng thái" },
              { value: "true", label: "Đã xuất bản" },
              { value: "false", label: "Bản nháp" },
            ]}
          />

          {isFiltered && (
            <button
              type="button"
              onClick={() =>
                setFilters({
                  page: 1,
                  limit: filters.limit,
                  fieldId: "",
                  isPublished: "",
                })
              }
              className="text-xs text-primary hover:underline cursor-pointer"
            >
              Xoá bộ lọc
            </button>
          )}
        </div>

        {isFiltered && (
          <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-800">
            <span>
              Tính năng kéo thả sắp xếp tạm thời tắt khi đang lọc dữ liệu. Vui
              lòng xoá bộ lọc để sắp xếp vị trí hiển thị.
            </span>
          </div>
        )}

        {/* Sortable Table */}
        <div className="overflow-x-auto rounded-lg border border-border bg-surface shadow-sm">
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <table className="w-full text-left text-sm text-text">
              <thead className="border-b border-border bg-surface-muted/60 text-xs font-semibold text-text-muted uppercase">
                <tr>
                  <th className="w-10 px-3 py-3 text-center">
                    <span className="sr-only">Kéo thả</span>
                  </th>
                  <th className="w-12 px-2 py-3 text-center">STT</th>
                  <th className="w-16 px-2.5 py-3">Ảnh</th>
                  <th className="px-3 py-3">Bài viết Hoạt động</th>
                  <th className="px-3 py-3">Tên ngắn trên Mega Menu</th>
                  <th className="w-28 px-2.5 py-3 text-center">Xuất bản bài</th>
                  <th className="w-32 px-2.5 py-3 text-center">
                    Hiện Cột 1 Menu
                  </th>
                  <th className="w-24 px-2.5 py-3 text-center">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {displayedPrograms.length === 0 ? (
                  <tr>
                    <td
                      colSpan={8}
                      className="px-4 py-8 text-center text-sm text-text-muted"
                    >
                      Chưa có hoạt động nào
                    </td>
                  </tr>
                ) : (
                  <SortableContext
                    items={displayedPrograms.map((p) => p.id)}
                    strategy={verticalListSortingStrategy}
                  >
                    {displayedPrograms.map((program, index) => (
                      <SortableProgramRow
                        key={program.id}
                        program={program}
                        index={index}
                        page={filters.page || 1}
                        limit={filters.limit || 20}
                        isDragDisabled={
                          isFiltered || reorderMutation.isPending || !canUpdate
                        }
                        onPublish={handlePublish}
                        isPublishing={publishMutation.isPending}
                        onDelete={() => setDeleteTarget(program)}
                        canDelete={canDelete}
                        canUpdateMenu={canUpdateMenu}
                        menuItem={findMatchingActivity(program, activities)}
                        onToggleMenu={handleToggleMenu}
                        onSaveMenuLabel={handleSaveMenuLabel}
                        router={router}
                      />
                    ))}
                  </SortableContext>
                )}
              </tbody>
            </table>
          </DndContext>
        </div>

        {/* Show any legacy custom-only links that aren't tied to a Program article so user can clean them up */}
        {customOnlyActivities.length > 0 && (
          <div className="rounded-lg border border-border bg-surface p-4 space-y-2">
            <div className="text-xs font-semibold uppercase text-text-muted">
              Các mục liên kết tuỳ chỉnh ngoài danh sách bài viết (
              {customOnlyActivities.length})
            </div>
            <div className="divide-y divide-border">
              {customOnlyActivities.map((act) => (
                <div
                  key={act.id}
                  className="flex items-center justify-between gap-3 py-2 text-xs"
                >
                  <div>
                    <span className="font-medium text-text">{act.label}</span>{" "}
                    <span className="text-text-muted">({act.href})</span>
                  </div>
                  {canUpdateMenu && (
                    <button
                      type="button"
                      onClick={() => handleRemoveCustomActivity(act.id)}
                      className="rounded px-2 py-1 font-medium text-danger hover:bg-danger/10 cursor-pointer"
                    >
                      Xoá khỏi Menu
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        <TablePagination
          currentPage={filters.page || 1}
          totalPages={programsData?.totalPages || 1}
          onPageChange={(page) => setFilters((f) => ({ ...f, page }))}
          limit={filters.limit || 20}
          onLimitChange={(limit) =>
            setFilters((f) => ({ ...f, limit, page: 1 }))
          }
          label="Danh sách hoạt động"
          disabled={isLoading}
          className="mt-4"
        />
      </div>

      {/* Delete modal */}
      <Modal isOpen={!!deleteTarget} onClose={() => setDeleteTarget(null)}>
        <ModalContent>
          <ModalHeader>Xác nhận xoá</ModalHeader>
          <ModalBody>
            <p>
              Bạn có chắc muốn xoá hoạt động{" "}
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
