"use client";

import { MediaImg } from "@/components/shared/MediaImg";
import { Suspense, useState, useMemo, useCallback, useRef } from "react";
import { useSearchParams } from "next/navigation";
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
  horizontalListSortingStrategy,
  useSortable,
  arrayMove,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  AppButton,
  FormInput,
  FormTextarea,
  FormSwitch,
  Spinner,
  Modal,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  useToast,
} from "@/components/ui";
import { ImagePickerModal, type ImagePickerResult } from "@/components/shared";
import {
  useSlides,
  useCreateSlide,
  useUpdateSlide,
  useDeleteSlide,
  useToggleSlide,
  useReorderSlides,
  slideKeys,
} from "@/features/slides/api";
import { EmbeddedSlideBlogEditor } from "@/features/slides/EmbeddedSlideBlogEditor";
import { uploadImage, validateMediaFile, MEDIA_ACCEPT } from "@/lib/upload";
import { useQueryClient } from "@tanstack/react-query";
import { usePermission } from "@/hooks/usePermission";
import type { Slide } from "@/types/slide";

type CtaMode = "blog" | "custom" | "none";
type StudioSubTab = "hero" | "article";

function splitSlideTitle(raw: string): [string, string] {
  if (!raw) return ["", ""];
  if (raw.includes("\n")) {
    const [line1, ...rest] = raw.split("\n");
    return [line1.trim(), rest.join(" ").trim()];
  }
  const clean = raw.trim();
  if (clean.toLowerCase().startsWith("số hóa dữ liệu")) {
    const rest = clean.slice(6).trim();
    return ["SỐ HÓA", rest];
  }
  const parts = clean.split(" ");
  if (parts.length <= 1) return [clean, ""];
  const mid = Math.ceil(parts.length / 2);
  return [parts.slice(0, mid).join(" "), parts.slice(mid).join(" ")];
}

function normalizeUrlPath(raw?: string | null): string {
  if (!raw) return "";
  return (
    raw
      .trim()
      .replace(/^https?:\/\/(www\.)?doimoisangtaogialai\.vn(?=\/|$)/i, "") ||
    "/"
  );
}

function detectCtaMode(slide: Slide): CtaMode {
  const clean = normalizeUrlPath(slide.ctaUrl);
  if (!clean || clean === "__none__" || clean === "/#" || clean === "#") {
    return "none";
  }
  if (clean === "__blog__" || clean.startsWith("/slides/")) {
    return "blog";
  }
  return "custom";
}

// ─── Horizontal Draggable Slide Card (Top Filmstrip) ─────────

function SortableFilmstripCard({
  slide,
  index,
  isSelected,
  canUpdate,
  onSelect,
  onQuickToggleActive,
}: {
  slide: Slide;
  index: number;
  isSelected: boolean;
  canUpdate: boolean;
  onSelect: () => void;
  onQuickToggleActive: (slide: Slide) => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: slide.id,
    disabled: !canUpdate,
  });

  const [imgFailed, setImgFailed] = useState(false);
  const [line1, line2] = splitSlideTitle(slide.title);
  const ctaMode = detectCtaMode(slide);

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.6 : 1,
  };

  let ctaSummary = "Ẩn nút CTA";
  if (ctaMode === "blog") {
    if (slide.detailBlog?.isPublished) {
      ctaSummary = `Bài viết: /slides/${slide.detailBlog.slug}`;
    } else if (slide.detailBlog) {
      ctaSummary = "Bài viết đang nháp";
    } else {
      ctaSummary = "Chưa soạn bài viết";
    }
  } else if (ctaMode === "custom") {
    ctaSummary = `Link: ${normalizeUrlPath(slide.ctaUrl)}`;
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      onClick={onSelect}
      className={`group flex w-56 shrink-0 flex-col justify-between rounded-xl border p-2.5 transition-all cursor-pointer ${
        isSelected
          ? "border-primary bg-primary/5 ring-2 ring-primary/25"
          : "border-border bg-surface hover:border-primary/40"
      } ${!slide.isActive ? "opacity-65" : ""}`}
    >
      {/* Thumbnail with Drag Handle & Show/Hide Quick Pill */}
      <div className="relative mb-2 h-20 w-full overflow-hidden rounded-lg border border-border bg-zinc-900">
        {slide.imageUrl && !imgFailed ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <MediaImg
            src={slide.imageUrl}
            alt={slide.title}
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-zinc-800 px-2 text-center text-[11px] font-medium text-amber-400">
            Không tải được ảnh
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-black/45" />

        {/* Top Row: Drag handle #N + Show/Hide Quick Toggle */}
        <div className="absolute inset-x-1.5 top-1.5 flex items-center justify-between gap-1">
          <span
            {...(canUpdate ? { ...attributes, ...listeners } : {})}
            onClick={(e) => e.stopPropagation()}
            title="Kéo sang trái/phải để đổi thứ tự Slide ngoài trang chủ"
            className={`inline-flex items-center gap-1 rounded bg-black/65 px-1.5 py-0.5 font-mono text-[11px] font-bold text-white backdrop-blur-xs ${
              canUpdate ? "cursor-grab active:cursor-grabbing" : ""
            }`}
          >
            ≡ #{index + 1}
          </span>

          <button
            type="button"
            disabled={!canUpdate}
            onClick={(e) => {
              e.stopPropagation();
              onQuickToggleActive(slide);
            }}
            title={
              slide.isActive
                ? "Đang hiển thị ngoài Landing — bấm để Ẩn Slide này"
                : "Đang ẩn khỏi Landing — bấm để Hiện Slide này"
            }
            className={`rounded-full px-2 py-0.5 text-[10px] font-bold shadow-xs transition-colors cursor-pointer ${
              slide.isActive
                ? "bg-emerald-600 text-white hover:bg-emerald-500"
                : "bg-zinc-700 text-zinc-200 hover:bg-zinc-600"
            }`}
          >
            {slide.isActive ? "● Đang hiện" : "○ Đang ẩn"}
          </button>
        </div>

        {imgFailed && (
          <span className="absolute bottom-1.5 left-1.5 rounded bg-amber-500 px-1.5 py-0.5 text-[10px] font-bold text-black">
            Ảnh lỗi 404
          </span>
        )}
      </div>

      {/* Title & CTA destination summary */}
      <div>
        <div className="truncate text-xs font-bold uppercase text-text">
          {line1} {line2}
        </div>
        <div className="mt-0.5 truncate text-[11px] text-text-muted">
          {ctaSummary}
        </div>
      </div>
    </div>
  );
}

// ─── Sub-Tab 1: Slide Hero Form + Live Landing Preview ───────

function SlideHeroEditorPanel({
  slide,
  allSlides,
  canUpdate,
  canDelete,
  onOpenArticleTab,
  onDeleteRequest,
}: {
  slide: Slide;
  allSlides: Slide[];
  canUpdate: boolean;
  canDelete: boolean;
  onOpenArticleTab: () => void;
  onDeleteRequest: () => void;
}) {
  const { toast } = useToast();
  const updateMutation = useUpdateSlide(slide.id);

  const [initLine1, initLine2] = splitSlideTitle(slide.title);
  const initMode = detectCtaMode(slide);

  const [line1, setLine1] = useState(initLine1);
  const [line2, setLine2] = useState(initLine2);
  const [subtitle, setSubtitle] = useState(slide.subtitle ?? "");
  const [description, setDescription] = useState(slide.description ?? "");
  const [ctaMode, setCtaMode] = useState<CtaMode>(initMode);
  const [ctaText, setCtaText] = useState(slide.ctaText || "Tìm hiểu thêm");
  const [customUrl, setCustomUrl] = useState(
    initMode === "custom" ? normalizeUrlPath(slide.ctaUrl) : "/about-us",
  );
  const [imageUrl, setImageUrl] = useState(slide.imageUrl ?? "");
  const [imageFileId, setImageFileId] = useState<string | null>(
    slide.imageFileId ?? null,
  );
  const [imageMode, setImageMode] = useState<"upload" | "url">("upload");
  const [uploading, setUploading] = useState(false);
  const [imgLoadError, setImgLoadError] = useState(false);
  const [showGallery, setShowGallery] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const err = validateMediaFile(file);
    if (err) {
      toast({ title: "File không hợp lệ", description: err, color: "danger" });
      return;
    }

    setUploading(true);
    try {
      const uploaded = await uploadImage(file, "slide");
      setImageUrl(uploaded.url);
      setImageFileId(uploaded.fileId);
      setImgLoadError(false);
      setIsDirty(true);
      toast({ title: "Đã tải ảnh nền Slide lên", color: "success" });
    } catch (uploadErr) {
      toast({
        title: "Tải ảnh thất bại",
        description:
          uploadErr instanceof Error ? uploadErr.message : "Vui lòng thử lại",
        color: "danger",
      });
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleGallerySelect = (img: ImagePickerResult) => {
    setImageUrl(img.url);
    setImageFileId(img.fileId ?? null);
    setImgLoadError(false);
    setIsDirty(true);
    toast({ title: "Đã chọn ảnh từ thư viện", color: "success" });
  };

  const handleSaveHero = async () => {
    const cleanL1 = line1.trim();
    const cleanL2 = line2.trim();
    if (!cleanL1 && !cleanL2) {
      toast({ title: "Vui lòng nhập tiêu đề Slide", color: "danger" });
      return;
    }
    if (!imageUrl.trim()) {
      toast({ title: "Vui lòng chọn ảnh nền Slide", color: "danger" });
      return;
    }

    const combinedTitle =
      cleanL1 && cleanL2 ? `${cleanL1}\n${cleanL2}` : cleanL1 || cleanL2;

    let resolvedCtaUrl: string | null = null;
    if (ctaMode === "none") {
      resolvedCtaUrl = null;
    } else if (ctaMode === "blog") {
      resolvedCtaUrl = slide.detailBlog?.slug
        ? `/slides/${slide.detailBlog.slug}`
        : "__blog__";
    } else {
      resolvedCtaUrl = customUrl.trim() || "/about-us";
    }

    try {
      await updateMutation.mutateAsync({
        title: combinedTitle,
        subtitle: subtitle.trim() || null,
        description: description.trim() || null,
        ctaText: ctaMode === "none" ? null : ctaText.trim() || "Tìm hiểu thêm",
        ctaUrl: resolvedCtaUrl,
        imageUrl: imageUrl.trim(),
        imageFileId,
      });
      setIsDirty(false);
      toast({
        title: "Đã lưu mặt ngoài Slide & đồng bộ Landing",
        color: "success",
      });
    } catch (err) {
      toast({
        title: "Lưu thất bại",
        description: err instanceof Error ? err.message : "Vui lòng thử lại",
        color: "danger",
      });
    }
  };

  // Next active slides for bottom-right mini cards in live preview
  const otherActiveSlides = useMemo(() => {
    const activeList = allSlides.filter((s) => s.isActive || s.id === slide.id);
    const idx = activeList.findIndex((s) => s.id === slide.id);
    if (idx === -1) return activeList.slice(0, 3);
    const rotated = [
      ...activeList.slice(idx + 1),
      ...activeList.slice(0, idx),
    ];
    return rotated.filter((s) => s.isActive).slice(0, 3);
  }, [allSlides, slide.id]);

  const previewTargetUrl =
    ctaMode === "custom"
      ? customUrl.trim() || "/about-us"
      : ctaMode === "blog" && slide.detailBlog?.slug
        ? `/slides/${slide.detailBlog.slug}`
        : "/slides/...";

  const willShowCtaOnLanding =
    ctaMode === "custom" ||
    (ctaMode === "blog" && Boolean(slide.detailBlog?.isPublished));

  return (
    <div className="space-y-4">
      {!slide.isActive && (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs text-amber-900">
          <span>
            Slide này đang ở trạng thái <strong>ĐANG ẨN</strong> — khách truy
            cập sẽ không nhìn thấy ngoài trang chủ cho tới khi bạn bật lại công
            tắc hiển thị.
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[1fr_1.08fr]">
        {/* LEFT COLUMN: Form Controls */}
        <div className="space-y-4 text-xs">
          {/* Background Image Picker */}
          <div className="rounded-xl border border-border bg-surface-muted/30 p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-text">
                Ảnh nền Slide <span className="text-danger">*</span>
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setImageMode("upload")}
                  className={`rounded px-2 py-1 font-medium cursor-pointer ${
                    imageMode === "upload"
                      ? "bg-primary text-primary-fg"
                      : "text-text-muted hover:text-text"
                  }`}
                >
                  Tải ảnh / Thư viện
                </button>
                <button
                  type="button"
                  onClick={() => setImageMode("url")}
                  className={`rounded px-2 py-1 font-medium cursor-pointer ${
                    imageMode === "url"
                      ? "bg-primary text-primary-fg"
                      : "text-text-muted hover:text-text"
                  }`}
                >
                  Dán URL
                </button>
              </div>
            </div>

            {imgLoadError && (
              <div className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-amber-900">
                Ảnh hiện tại trên ImageKit đã bị xoá hoặc lỗi đường dẫn (404).
                Vui lòng tải ảnh mới hoặc chọn từ thư viện bên dưới.
              </div>
            )}

            {imageMode === "upload" ? (
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 font-semibold text-primary-fg hover:opacity-90">
                  {uploading ? "Đang tải lên..." : "Tải ảnh từ máy tính"}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept={MEDIA_ACCEPT}
                    className="hidden"
                    disabled={!canUpdate || uploading}
                    onChange={handleFileUpload}
                  />
                </label>
                <button
                  type="button"
                  disabled={!canUpdate}
                  onClick={() => setShowGallery(true)}
                  className="rounded-md border border-border bg-surface px-3 py-1.5 font-medium text-text hover:bg-surface-muted cursor-pointer"
                >
                  Chọn từ thư viện
                </button>
              </div>
            ) : (
              <FormInput
                value={imageUrl}
                disabled={!canUpdate}
                onChange={(e) => {
                  setImageUrl(e.target.value);
                  setImageFileId(null);
                  setImgLoadError(false);
                  setIsDirty(true);
                }}
                placeholder="https://ik.imagekit.io/..."
              />
            )}

            <ImagePickerModal
              allowVideo
              isOpen={showGallery}
              onClose={() => setShowGallery(false)}
              onSelect={handleGallerySelect}
              defaultFolder="/vdcd/slides"
              uploadFolder="slide"
              title="Chọn ảnh nền Slide"
            />
          </div>

          {/* 2-Line Hero Title */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FormInput
              label="Tiêu đề Dòng 1 (Chữ lớn trên)"
              value={line1}
              disabled={!canUpdate}
              onChange={(e) => {
                setLine1(e.target.value);
                setIsDirty(true);
              }}
              placeholder="VD: SỐ HÓA"
            />
            <FormInput
              label="Tiêu đề Dòng 2 (Chữ lớn dưới)"
              value={line2}
              disabled={!canUpdate}
              onChange={(e) => {
                setLine2(e.target.value);
                setIsDirty(true);
              }}
              placeholder="VD: DỮ LIỆU ĐẤT ĐAI"
            />
          </div>

          <FormInput
            label="Nhãn phụ nhỏ phía trên tiêu đề (tuỳ chọn)"
            value={subtitle}
            disabled={!canUpdate}
            onChange={(e) => {
              setSubtitle(e.target.value);
              setIsDirty(true);
            }}
            placeholder="Bỏ trống hoặc nhập VD: DỰ ÁN TRỌNG ĐIỂM"
          />

          <FormTextarea
            label="Mô tả ngắn dưới tiêu đề"
            rows={3}
            value={description}
            disabled={!canUpdate}
            onChange={(e) => {
              setDescription(e.target.value);
              setIsDirty(true);
            }}
            placeholder="Mô tả 1–2 câu hiển thị bên dưới tiêu đề ngoài trang chủ..."
          />

          {/* CTA Mode Selector */}
          <div className="rounded-xl border border-border p-3.5 space-y-3">
            <div className="font-semibold text-text">
              Khi khách bấm nút CTA ngoài trang chủ sẽ dẫn đi đâu?
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <button
                type="button"
                disabled={!canUpdate}
                onClick={() => {
                  setCtaMode("blog");
                  setIsDirty(true);
                }}
                className={`rounded-lg border p-2.5 text-left transition-colors cursor-pointer ${
                  ctaMode === "blog"
                    ? "border-primary bg-primary/10 text-primary font-semibold"
                    : "border-border hover:bg-surface-muted text-text"
                }`}
              >
                <div>Bài viết của Slide</div>
                <span className="mt-0.5 block text-[10px] font-normal text-text-muted">
                  Tự đồng bộ link bài chi tiết
                </span>
              </button>

              <button
                type="button"
                disabled={!canUpdate}
                onClick={() => {
                  setCtaMode("custom");
                  setIsDirty(true);
                }}
                className={`rounded-lg border p-2.5 text-left transition-colors cursor-pointer ${
                  ctaMode === "custom"
                    ? "border-primary bg-primary/10 text-primary font-semibold"
                    : "border-border hover:bg-surface-muted text-text"
                }`}
              >
                <div>Trang có sẵn</div>
                <span className="mt-0.5 block text-[10px] font-normal text-text-muted">
                  VD: /about-us, /contact
                </span>
              </button>

              <button
                type="button"
                disabled={!canUpdate}
                onClick={() => {
                  setCtaMode("none");
                  setIsDirty(true);
                }}
                className={`rounded-lg border p-2.5 text-left transition-colors cursor-pointer ${
                  ctaMode === "none"
                    ? "border-primary bg-primary/10 text-primary font-semibold"
                    : "border-border hover:bg-surface-muted text-text"
                }`}
              >
                <div>Ẩn nút CTA</div>
                <span className="mt-0.5 block text-[10px] font-normal text-text-muted">
                  Chỉ hiện ảnh &amp; chữ
                </span>
              </button>
            </div>

            {ctaMode !== "none" && (
              <FormInput
                label="Chữ trên nút CTA"
                value={ctaText}
                disabled={!canUpdate}
                onChange={(e) => {
                  setCtaText(e.target.value);
                  setIsDirty(true);
                }}
                placeholder="Tìm hiểu thêm"
              />
            )}

            {ctaMode === "blog" && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface-muted/50 px-3 py-2">
                <div className="text-[11px]">
                  {slide.detailBlog ? (
                    slide.detailBlog.isPublished ? (
                      <span className="text-emerald-700 font-medium">
                        ✓ Đang liên kết bài đã xuất bản:{" "}
                        <strong>/slides/{slide.detailBlog.slug}</strong>
                      </span>
                    ) : (
                      <span className="text-amber-700 font-medium">
                        Bài viết đang ở trạng thái Nháp (Xuất bản ở tab 2 để
                        nút CTA hiện ngoài web)
                      </span>
                    )
                  ) : (
                    <span className="text-amber-700 font-medium">
                      Slide này chưa có nội dung bài viết chi tiết
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={onOpenArticleTab}
                  className="font-semibold text-primary underline cursor-pointer"
                >
                  → Sang tab 2 soạn Bài viết chi tiết
                </button>
              </div>
            )}

            {ctaMode === "custom" && (
              <div className="space-y-2">
                <FormInput
                  label="Đường dẫn trang đích"
                  value={customUrl}
                  disabled={!canUpdate}
                  onChange={(e) => {
                    setCustomUrl(e.target.value);
                    setIsDirty(true);
                  }}
                  placeholder="/about-us hoặc https://..."
                />
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-text-muted">Chọn nhanh:</span>
                  {[
                    { label: "Về chúng tôi", href: "/about-us" },
                    { label: "Dự án", href: "/projects" },
                    { label: "Hoạt động", href: "/programs" },
                    { label: "Liên hệ", href: "/contact" },
                  ].map((preset) => (
                    <button
                      key={preset.href}
                      type="button"
                      onClick={() => {
                        setCustomUrl(preset.href);
                        setIsDirty(true);
                      }}
                      className="rounded border border-border bg-surface px-2 py-0.5 text-[11px] text-text-muted hover:border-primary hover:text-primary cursor-pointer"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Save / Delete Bar */}
          <div className="flex items-center justify-between pt-1">
            <div>
              {canDelete && (
                <AppButton
                  type="button"
                  variant="ghost"
                  color="danger"
                  onClick={onDeleteRequest}
                >
                  Xoá Slide này
                </AppButton>
              )}
            </div>
            <AppButton
              type="button"
              onClick={handleSaveHero}
              disabled={!canUpdate || !isDirty || uploading}
              isLoading={updateMutation.isPending}
            >
              Lưu mặt ngoài Slide
            </AppButton>
          </div>
        </div>

        {/* RIGHT COLUMN: Live Landing Hero Preview */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-text-muted">
              Mô phỏng trực tiếp Hero ngoài trang chủ
            </span>
            <span className="text-[11px] text-text-muted">
              Cập nhật tức thì khi bạn gõ
            </span>
          </div>

          <div className="relative flex min-h-[340px] flex-col justify-between overflow-hidden rounded-xl border border-border bg-zinc-950 p-6 text-white shadow-md">
            {imageUrl && !imgLoadError && (
              /* eslint-disable-next-line @next/next/no-img-element */
              <MediaImg
                src={imageUrl}
                alt="Hero Background Preview"
                onError={() => setImgLoadError(true)}
                onLoad={() => setImgLoadError(false)}
                className="pointer-events-none absolute inset-0 h-full w-full object-cover"
              />
            )}
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-black/80 via-black/45 to-black/25" />

            {/* Left Hero Copy */}
            <div className="relative z-10 max-w-md space-y-2.5 pt-4">
              <div className="h-0.5 w-9 bg-red-600" />
              {subtitle.trim() && (
                <div className="text-[11px] font-bold uppercase tracking-wider text-red-500">
                  {subtitle}
                </div>
              )}
              <div className="text-xl font-extrabold uppercase leading-tight tracking-tight sm:text-2xl">
                <div>{line1 || "TIÊU ĐỀ DÒNG 1"}</div>
                {line2 && <div>{line2}</div>}
              </div>
              {description && (
                <p className="line-clamp-3 text-xs leading-relaxed text-zinc-200">
                  {description}
                </p>
              )}

              <div className="pt-2">
                {willShowCtaOnLanding ? (
                  <span className="inline-flex items-center gap-2 rounded-full border border-white/35 bg-black/30 px-4 py-1.5 text-[11px] font-semibold uppercase backdrop-blur-xs">
                    <span>{ctaText || "Tìm hiểu thêm"} →</span>
                    <span className="font-normal normal-case text-white/65">
                      ({previewTargetUrl})
                    </span>
                  </span>
                ) : (
                  <span className="inline-block rounded bg-black/50 px-2.5 py-1 text-[11px] italic text-amber-300">
                    {ctaMode === "none"
                      ? "(Đã chọn Ẩn nút CTA ngoài trang chủ)"
                      : "(Nút CTA tạm ẩn vì bài viết chi tiết chưa xuất bản)"}
                  </span>
                )}
              </div>
            </div>

            {/* Bottom-right Next Active Slide Mini Cards */}
            {otherActiveSlides.length > 0 && (
              <div className="relative z-10 flex items-end justify-end gap-2 pt-6">
                {otherActiveSlides.map((ot) => {
                  const [o1, o2] = splitSlideTitle(ot.title);
                  return (
                    <div
                      key={ot.id}
                      className="relative flex h-20 w-24 flex-col justify-end overflow-hidden rounded-lg border border-white/20 bg-zinc-900 p-2"
                    >
                      {ot.imageUrl && (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <MediaImg
                          src={ot.imageUrl}
                          alt={ot.title}
                          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-75"
                        />
                      )}
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />
                      <div className="relative z-10">
                        <div className="mb-1 h-0.5 w-3 bg-red-500" />
                        <div className="line-clamp-2 text-[9px] font-bold uppercase leading-tight">
                          {o1} {o2}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Main Option 2 Slide Studio Page ─────────────────────────

function SlidesStudioInner() {
  const searchParams = useSearchParams();
  const initialSlideParam = searchParams.get("slideId") ?? "";

  const { toast } = useToast();
  const queryClient = useQueryClient();

  const canCreate = usePermission("slides:create");
  const canUpdate = usePermission("slides:update");
  const canDelete = usePermission("slides:delete");

  const { data: slides, isLoading } = useSlides();
  const createSlideMutation = useCreateSlide();
  const toggleSlideMutation = useToggleSlide();
  const reorderSlidesMutation = useReorderSlides();
  const deleteSlideMutation = useDeleteSlide();

  const [selectedIdState, setSelectedIdState] = useState<string | null>(null);
  const [subTab, setSubTab] = useState<StudioSubTab>("hero");
  const [localOrder, setLocalOrder] = useState<Slide[] | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Slide | null>(null);

  // Create New Slide Modal states
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newLine1, setNewLine1] = useState("");
  const [newLine2, setNewLine2] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newImageUrl, setNewImageUrl] = useState("");
  const [newImageFileId, setNewImageFileId] = useState<string | null>(null);
  const [newIsActive, setNewIsActive] = useState(true);
  const [newUploading, setNewUploading] = useState(false);
  const [showNewGallery, setShowNewGallery] = useState(false);

  const displayedSlides = useMemo(
    () => localOrder ?? slides ?? [],
    [localOrder, slides],
  );

  const selectedSlideId = useMemo(() => {
    const candidate = selectedIdState ?? (initialSlideParam || null);
    if (candidate && displayedSlides.some((s) => s.id === candidate)) {
      return candidate;
    }
    return displayedSlides[0]?.id ?? "";
  }, [displayedSlides, initialSlideParam, selectedIdState]);

  const selectedSlide = displayedSlides.find((s) => s.id === selectedSlideId);
  const selectedIndex = displayedSlides.findIndex(
    (s) => s.id === selectedSlideId,
  );

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  const handleFilmstripDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event;
      if (!over || active.id === over.id) return;

      const oldIdx = displayedSlides.findIndex((s) => s.id === active.id);
      const newIdx = displayedSlides.findIndex((s) => s.id === over.id);
      if (oldIdx === -1 || newIdx === -1) return;

      const reordered = arrayMove(displayedSlides, oldIdx, newIdx);
      setLocalOrder(reordered);

      reorderSlidesMutation.mutate(
        reordered.map((s, idx) => ({ id: s.id, order: idx })),
        {
          onSuccess: () => {
            queryClient.setQueryData(slideKeys.list(), reordered);
            setLocalOrder(null);
            toast({
              title: "Đã cập nhật thứ tự Slide ngoài trang chủ",
              color: "success",
            });
          },
          onError: (err) => {
            setLocalOrder(null);
            toast({
              title: "Sắp xếp thất bại",
              description: err.message,
              color: "danger",
            });
          },
        },
      );
    },
    [displayedSlides, queryClient, reorderSlidesMutation, toast],
  );

  const handleToggleSlideActive = useCallback(
    (slide: Slide, nextActive?: boolean) => {
      const target = nextActive !== undefined ? nextActive : !slide.isActive;
      toggleSlideMutation.mutate(
        { id: slide.id, isActive: target },
        {
          onSuccess: () => {
            toast({
              title: target
                ? "Đã bật hiển thị Slide ngoài trang chủ"
                : "Đã ẩn Slide khỏi trang chủ",
              color: "success",
            });
          },
          onError: (err) => {
            toast({
              title: "Không thể đổi trạng thái hiển thị",
              description: err.message,
              color: "danger",
            });
          },
        },
      );
    },
    [toast, toggleSlideMutation],
  );

  const handleNewSlideFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const err = validateMediaFile(file);
    if (err) {
      toast({ title: "File không hợp lệ", description: err, color: "danger" });
      return;
    }
    setNewUploading(true);
    try {
      const uploaded = await uploadImage(file, "slide");
      setNewImageUrl(uploaded.url);
      setNewImageFileId(uploaded.fileId);
    } catch (uploadErr) {
      toast({
        title: "Tải ảnh thất bại",
        description:
          uploadErr instanceof Error ? uploadErr.message : "Vui lòng thử lại",
        color: "danger",
      });
    } finally {
      setNewUploading(false);
      e.target.value = "";
    }
  };

  const handleCreateSlide = async () => {
    const l1 = newLine1.trim();
    const l2 = newLine2.trim();
    if (!l1 && !l2) {
      toast({ title: "Vui lòng nhập tiêu đề Slide", color: "danger" });
      return;
    }
    if (!newImageUrl.trim()) {
      toast({ title: "Vui lòng tải lên hoặc chọn ảnh Slide", color: "danger" });
      return;
    }

    const title = l1 && l2 ? `${l1}\n${l2}` : l1 || l2;
    try {
      const created = await createSlideMutation.mutateAsync({
        title,
        subtitle: "",
        description: newDesc.trim() || "",
        ctaText: "Tìm hiểu thêm",
        ctaUrl: "__blog__",
        imageUrl: newImageUrl.trim(),
        imageFileId: newImageFileId,
        order: displayedSlides.length,
        isActive: newIsActive,
      });
      setShowCreateModal(false);
      setNewLine1("");
      setNewLine2("");
      setNewDesc("");
      setNewImageUrl("");
      setNewImageFileId(null);
      setNewIsActive(true);
      if (created?.id) {
        setSelectedIdState(created.id);
        setSubTab("hero");
      }
      toast({ title: "Đã thêm Slide mới", color: "success" });
    } catch (err) {
      toast({
        title: "Tạo Slide thất bại",
        description: err instanceof Error ? err.message : "Vui lòng thử lại",
        color: "danger",
      });
    }
  };

  const handleConfirmDeleteSlide = async () => {
    if (!deleteTarget) return;
    try {
      await deleteSlideMutation.mutateAsync(deleteTarget.id);
      toast({ title: "Đã xoá Slide", color: "success" });
      setDeleteTarget(null);
      setSelectedIdState(null);
    } catch (err) {
      toast({
        title: "Xoá thất bại",
        description: err instanceof Error ? err.message : "Vui lòng thử lại",
        color: "danger",
      });
    }
  };

  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  const activeCount = displayedSlides.filter((s) => s.isActive).length;

  return (
    <>
      <div className="space-y-4">
        {/* Page Header */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-text">
              Slide trang chủ &amp; Bài viết chi tiết
            </h1>
            <p className="text-sm text-text-muted">
              Quản lý mặt ngoài Hero và bài viết khi nhấn &ldquo;Tìm hiểu
              thêm&rdquo; trên cùng một màn hình ({activeCount}/
              {displayedSlides.length} Slide đang hiển thị).
            </p>
          </div>

          {canCreate && (
            <AppButton onClick={() => setShowCreateModal(true)}>
              + Thêm Slide mới
            </AppButton>
          )}
        </div>

        {/* ── TOP HORIZONTAL FILMSTRIP (Kéo-thả thứ tự + Bấm Ẩn/Hiện nhanh) ── */}
        <div className="rounded-xl border border-border bg-surface p-3.5 shadow-sm space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-text-muted">
              Dải Slide trang chủ — Kéo `≡` để đổi thứ tự, bấm nút góc phải thẻ
              để Ẩn / Hiện:
            </span>
            <span className="text-xs text-text-muted">
              Slide <strong>#1</strong> đang hiện sẽ mở đầu trang chủ
            </span>
          </div>

          {displayedSlides.length === 0 ? (
            <div className="py-8 text-center text-sm text-text-muted">
              Chưa có Slide nào. Bấm &ldquo;+ Thêm Slide mới&rdquo; để bắt đầu.
            </div>
          ) : (
            <div className="flex items-stretch gap-3 overflow-x-auto pb-1">
              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragEnd={handleFilmstripDragEnd}
              >
                <SortableContext
                  items={displayedSlides.map((s) => s.id)}
                  strategy={horizontalListSortingStrategy}
                >
                  {displayedSlides.map((s, idx) => (
                    <SortableFilmstripCard
                      key={s.id}
                      slide={s}
                      index={idx}
                      isSelected={s.id === selectedSlideId}
                      canUpdate={canUpdate}
                      onSelect={() => setSelectedIdState(s.id)}
                      onQuickToggleActive={(target) =>
                        handleToggleSlideActive(target)
                      }
                    />
                  ))}
                </SortableContext>
              </DndContext>

              {canCreate && (
                <button
                  type="button"
                  onClick={() => setShowCreateModal(true)}
                  className="flex w-36 shrink-0 flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-border bg-surface-muted/30 p-3 text-xs font-semibold text-text-muted transition-colors hover:border-primary hover:text-primary cursor-pointer"
                >
                  <span className="text-lg">+</span>
                  <span>Thêm Slide</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* ── SELECTED SLIDE WORKSPACE ── */}
        {selectedSlide && (
          <div className="rounded-xl border border-border bg-surface p-4 shadow-sm space-y-4">
            {/* Workspace Top Bar with Show/Hide Switch + Sub-Tab Switcher */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3.5">
              <div>
                <div className="text-sm font-bold text-text">
                  Đang chỉnh Slide #{selectedIndex + 1}:{" "}
                  {selectedSlide.title.replace(/\n+/g, " ")}
                </div>
                <div className="text-xs text-text-muted">
                  Chuyển giữa 2 tab bên phải để chỉnh mặt ngoài Hero hoặc soạn
                  bài viết chi tiết của Slide này.
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4">
                <FormSwitch
                  id={`switch-slide-studio-${selectedSlide.id}`}
                  label={
                    selectedSlide.isActive
                      ? "Đang hiện ngoài Landing"
                      : "Đang ẩn khỏi Landing"
                  }
                  checked={selectedSlide.isActive}
                  disabled={!canUpdate || toggleSlideMutation.isPending}
                  onChange={(e) =>
                    handleToggleSlideActive(selectedSlide, e.target.checked)
                  }
                />

                <div className="inline-flex rounded-lg border border-border bg-surface-muted/40 p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setSubTab("hero")}
                    className={`rounded-md px-3.5 py-1.5 font-semibold transition-colors cursor-pointer ${
                      subTab === "hero"
                        ? "bg-primary text-primary-fg shadow-2xs"
                        : "text-text-muted hover:text-text"
                    }`}
                  >
                    1. Mặt ngoài Slide (Hero)
                  </button>
                  <button
                    type="button"
                    onClick={() => setSubTab("article")}
                    className={`rounded-md px-3.5 py-1.5 font-semibold transition-colors cursor-pointer ${
                      subTab === "article"
                        ? "bg-primary text-primary-fg shadow-2xs"
                        : "text-text-muted hover:text-text"
                    }`}
                  >
                    2. Bài viết chi tiết{" "}
                    {selectedSlide.detailBlog
                      ? selectedSlide.detailBlog.isPublished
                        ? "✓"
                        : "(Nháp)"
                      : "(Chưa tạo)"}
                  </button>
                </div>
              </div>
            </div>

            {subTab === "hero" ? (
              <SlideHeroEditorPanel
                key={`${selectedSlide.id}-${selectedSlide.title}-${selectedSlide.imageUrl}-${selectedSlide.ctaUrl ?? ""}`}
                slide={selectedSlide}
                allSlides={displayedSlides}
                canUpdate={canUpdate}
                canDelete={canDelete}
                onOpenArticleTab={() => setSubTab("article")}
                onDeleteRequest={() => setDeleteTarget(selectedSlide)}
              />
            ) : (
              <EmbeddedSlideBlogEditor
                key={selectedSlide.id}
                slide={selectedSlide}
              />
            )}
          </div>
        )}
      </div>

      {/* Create New Slide Modal */}
      <Modal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
      >
        <ModalContent>
          <ModalHeader>Thêm Slide trang chủ mới</ModalHeader>
          <ModalBody className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <FormInput
                label="Tiêu đề Dòng 1"
                value={newLine1}
                onChange={(e) => setNewLine1(e.target.value)}
                placeholder="VD: SỐ HÓA"
              />
              <FormInput
                label="Tiêu đề Dòng 2"
                value={newLine2}
                onChange={(e) => setNewLine2(e.target.value)}
                placeholder="VD: DỮ LIỆU ĐẤT ĐAI"
              />
            </div>

            <FormTextarea
              label="Mô tả ngắn ngoài Hero"
              rows={2}
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder="Mô tả ngắn hiển thị dưới tiêu đề..."
            />

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-text">
                Ảnh nền Slide <span className="text-danger">*</span>
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex cursor-pointer items-center rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-fg">
                  {newUploading ? "Đang tải..." : "Tải ảnh từ máy tính"}
                  <input
                    type="file"
                    accept={MEDIA_ACCEPT}
                    className="hidden"
                    disabled={newUploading}
                    onChange={handleNewSlideFileUpload}
                  />
                </label>
                <button
                  type="button"
                  onClick={() => setShowNewGallery(true)}
                  className="rounded-md border border-border bg-surface px-3 py-1.5 text-xs font-medium text-text hover:bg-surface-muted cursor-pointer"
                >
                  Chọn từ thư viện
                </button>
              </div>
              <FormInput
                value={newImageUrl}
                onChange={(e) => {
                  setNewImageUrl(e.target.value);
                  setNewImageFileId(null);
                }}
                placeholder="Hoặc dán URL ảnh https://ik.imagekit.io/..."
              />
              {newImageUrl && (
                <div className="h-28 overflow-hidden rounded-lg border border-border bg-zinc-900">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <MediaImg
                    src={newImageUrl}
                    alt="Preview"
                    className="h-full w-full object-cover"
                  />
                </div>
              )}
            </div>

            <FormSwitch
              id="switch-create-slide-active"
              label="Hiển thị ngay ngoài trang chủ sau khi tạo"
              checked={newIsActive}
              onChange={(e) => setNewIsActive(e.target.checked)}
            />
          </ModalBody>
          <ModalFooter>
            <AppButton
              variant="ghost"
              onClick={() => setShowCreateModal(false)}
            >
              Huỷ
            </AppButton>
            <AppButton
              onClick={handleCreateSlide}
              isLoading={createSlideMutation.isPending}
              disabled={newUploading}
            >
              Tạo Slide
            </AppButton>
          </ModalFooter>
        </ModalContent>
      </Modal>

      <ImagePickerModal
        allowVideo
        isOpen={showNewGallery}
        onClose={() => setShowNewGallery(false)}
        onSelect={(img) => {
          setNewImageUrl(img.url);
          setNewImageFileId(img.fileId ?? null);
        }}
        defaultFolder="/vdcd/slides"
        uploadFolder="slide"
        title="Chọn ảnh cho Slide mới"
      />

      {/* Delete Slide Modal */}
      <Modal isOpen={!!deleteTarget} onClose={() => setDeleteTarget(null)}>
        <ModalContent>
          <ModalHeader>Xác nhận xoá Slide</ModalHeader>
          <ModalBody>
            <p>
              Bạn có chắc muốn xoá Slide{" "}
              <strong>{deleteTarget?.title.replace(/\n+/g, " ")}</strong> (bao
              gồm cả bài viết chi tiết đính kèm nếu có)?
            </p>
          </ModalBody>
          <ModalFooter>
            <AppButton variant="ghost" onClick={() => setDeleteTarget(null)}>
              Huỷ
            </AppButton>
            <AppButton
              color="danger"
              isLoading={deleteSlideMutation.isPending}
              onClick={handleConfirmDeleteSlide}
            >
              Xoá Slide
            </AppButton>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </>
  );
}

export default function SlidesPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-64 items-center justify-center">
          <Spinner size="lg" />
        </div>
      }
    >
      <SlidesStudioInner />
    </Suspense>
  );
}
