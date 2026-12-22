"use client";

import { MediaImg } from "@/components/shared/MediaImg";
import { useState, useRef, useCallback } from "react";
import { useForm, Controller, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Card, CardContent, CardHeader, CardTitle } from "@heroui/react";
import {
  FormInput,
  FormTextarea,
  AppButton,
  Spinner,
  Modal,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  useToast,
} from "@/components/ui";
import {
  ImagePickerModal,
  PublishToggle,
  SidebarConfigPanel,
  type ImagePickerResult,
} from "@/components/shared";
import {
  useCreateSlideDetailBlog,
  useUpdateSlideDetailBlog,
  usePublishSlideDetailBlog,
  useDeleteSlideDetailBlog,
  useSlideDetailBlogs,
  useSlideDetailBlogBySlide,
} from "@/features/slide-detail-blogs/api";
import {
  slideDetailBlogSchema,
  type SlideDetailBlogFormData,
} from "@/features/slide-detail-blogs/schema";
import {
  BlockEditor,
  BlockFormatToolbar,
} from "@/features/slide-detail-blogs/components/BlockEditor";
import { BlogPreviewContainer } from "@/features/slide-detail-blogs/components/BlogPreview";
import { VisualEditorCanvas } from "@/features/slide-detail-blogs/components/VisualEditor";
import { SlideDetailBlogUploadProvider } from "@/features/slide-detail-blogs/context/SlideDetailBlogUploadContext";
import { useHtmlShortcuts } from "@/features/slide-detail-blogs/hooks/useHtmlShortcuts";
import { normalizeSlideDetailBlogContent } from "@/features/slide-detail-blogs/utils/blog-content";
import { uploadImage, slugifyVietnamese, deleteUploadedImage, validateMediaFile, MEDIA_ACCEPT } from "@/lib/upload";
import { usePermission } from "@/hooks/usePermission";
import { useQueryClient } from "@tanstack/react-query";
import { slideKeys, useUpdateSlide } from "./api";
import { useSolutions } from "@/features/solutions/api";
import { usePrograms } from "@/features/programs/api";
import { useProjects } from "@/features/projects/api";
import { useArticles } from "@/features/articles/api";
import type { Slide } from "@/types/slide";
import type {
  SlideDetailBlog,
  SlideDetailBlogContent,
  HeroMeta,
} from "@/types/slide-detail-blog";
import type { SidebarConfig } from "@/types/sidebar-config";

type BlogEditorTab = "editor" | "visual" | "reader";

function InnerBlogForm({
  slide,
  existingBlog,
}: {
  slide: Slide;
  existingBlog: SlideDetailBlog | null;
}) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const canDelete = usePermission("slide-detail-blogs:delete");

  const createMutation = useCreateSlideDetailBlog();
  const updateMutation = useUpdateSlideDetailBlog(existingBlog?.id ?? "");
  const publishMutation = usePublishSlideDetailBlog();
  const deleteMutation = useDeleteSlideDetailBlog();
  const updateSlideMutation = useUpdateSlide(slide.id);

  const { data: allSolutionsData } = useSolutions({ limit: 100 });
  const { data: programsData } = usePrograms({ limit: 100 });
  const { data: projectsData } = useProjects({ limit: 100 });
  const { data: articlesData } = useArticles({ limit: 100 });
  const { data: slideBlogsData } = useSlideDetailBlogs({ limit: 100 });

  const cleanSlideTitle = slide.title.replace(/\n+/g, " ").trim();
  const defaultSlug =
    existingBlog?.slug || slugifyVietnamese(cleanSlideTitle) || "slide-chi-tiet";

  const initialContent: SlideDetailBlogContent = existingBlog?.content
    ? normalizeSlideDetailBlogContent(existingBlog.content)
    : { version: 1, blocks: [] };

  const initialSidebarConfig: SidebarConfig =
    (existingBlog as unknown as { sidebarConfig?: SidebarConfig })
      ?.sidebarConfig ??
    ((existingBlog?.content as unknown as { sidebarConfig?: SidebarConfig })
      ?.sidebarConfig ?? { mode: "auto" });

  const [activeTab, setActiveTab] = useState<BlogEditorTab>("editor");
  const [showSeo, setShowSeo] = useState(false);
  const [showGallery, setShowGallery] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [uploadingHero, setUploadingHero] = useState(false);
  const [failedHeroUrl, setFailedHeroUrl] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const {
    register,
    handleSubmit,
    setValue,
    getValues,
    reset,
    control,
    formState: { errors, isDirty },
  } = useForm<SlideDetailBlogFormData>({
    resolver: zodResolver(slideDetailBlogSchema),
    defaultValues: {
      slideId: slide.id,
      title: existingBlog?.title ?? cleanSlideTitle,
      subtitle: existingBlog?.subtitle ?? slide.subtitle ?? "",
      slug: defaultSlug,
      excerpt: existingBlog?.excerpt ?? slide.description ?? "",
      heroImageUrl: existingBlog?.heroImageUrl ?? null,
      heroImageFileId: existingBlog?.heroImageFileId ?? null,
      seoTitle: existingBlog?.seoTitle ?? "",
      metaDescription: existingBlog?.metaDescription ?? "",
      content: initialContent,
      sidebarConfig: initialSidebarConfig,
      isPublished: existingBlog?.isPublished ?? false,
    },
  });

  const watchedSlug = useWatch({ control, name: "slug" });
  const watchedHeroUrl = useWatch({ control, name: "heroImageUrl" });
  const watchedTitle = useWatch({ control, name: "title" });
  const watchedSubtitle = useWatch({ control, name: "subtitle" });
  const watchedExcerpt = useWatch({ control, name: "excerpt" });
  const watchedContent = useWatch({ control, name: "content" });
  const watchedSidebarConfig = useWatch({
    control,
    name: "sidebarConfig" as never,
  }) as SidebarConfig | null | undefined;

  const effectivePreviewImage = watchedHeroUrl || slide.imageUrl || null;
  const isUsingSlideFallbackImage = !watchedHeroUrl && Boolean(slide.imageUrl);
  const isHeroLoadError = Boolean(
    effectivePreviewImage && failedHeroUrl === effectivePreviewImage,
  );

  const currentSubfolder =
    watchedSlug?.trim() || slugifyVietnamese(watchedTitle || cleanSlideTitle) || "detail-blogs";

  const titleInputRef = useRef<HTMLInputElement>(null);
  const subtitleInputRef = useRef<HTMLInputElement>(null);
  const excerptInputRef = useRef<HTMLTextAreaElement>(null);

  const { applyFormat: applyTitleFormat } = useHtmlShortcuts((val) =>
    setValue("title", val, { shouldDirty: true, shouldValidate: true }),
  );
  const { applyFormat: applySubtitleFormat } = useHtmlShortcuts((val) =>
    setValue("subtitle", val, { shouldDirty: true }),
  );
  const { applyFormat: applyExcerptFormat } = useHtmlShortcuts((val) =>
    setValue("excerpt", val, { shouldDirty: true }),
  );

  const handleHeroFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const err = validateMediaFile(file);
    if (err) {
      toast({ title: "File không hợp lệ", description: err, color: "danger" });
      return;
    }

    setUploadingHero(true);
    try {
      const uploaded = await uploadImage(file, "slide-detail-blog", {
        subfolder: currentSubfolder,
        slug: currentSubfolder,
      });
      setFailedHeroUrl(null);
      setValue("heroImageUrl", uploaded.url, {
        shouldDirty: true,
        shouldValidate: true,
      });
      setValue("heroImageFileId", uploaded.fileId, { shouldDirty: true });
      toast({ title: "Đã tải ảnh bìa bài viết lên", color: "success" });
    } catch (uploadErr) {
      toast({
        title: "Tải ảnh thất bại",
        description:
          uploadErr instanceof Error ? uploadErr.message : "Vui lòng thử lại",
        color: "danger",
      });
    } finally {
      setUploadingHero(false);
      e.target.value = "";
    }
  };

  const handleGallerySelect = (image: ImagePickerResult) => {
    setFailedHeroUrl(null);
    setValue("heroImageUrl", image.url, {
      shouldValidate: true,
      shouldDirty: true,
    });
    setValue("heroImageFileId", image.fileId ?? null, { shouldDirty: true });
    toast({ title: "Đã chọn ảnh từ thư viện", color: "success" });
  };

  const handleClearCustomHeroImage = () => {
    const prevId = getValues("heroImageFileId");
    if (prevId && prevId !== existingBlog?.heroImageFileId) {
      deleteUploadedImage(prevId).catch(() => {});
    }
    setFailedHeroUrl(null);
    setValue("heroImageUrl", null, { shouldDirty: true });
    setValue("heroImageFileId", null, { shouldDirty: true });
  };

  const saveBlog = useCallback(
    async (data: SlideDetailBlogFormData, forcePublish?: boolean) => {
      const finalSlug =
        data.slug?.trim() ||
        slugifyVietnamese(data.title || cleanSlideTitle) ||
        `slide-${Date.now()}`;

      try {
        if (!existingBlog) {
          const shouldPublish =
            forcePublish !== undefined ? forcePublish : Boolean(data.isPublished);
          const created = await createMutation.mutateAsync({
            ...data,
            slideId: slide.id,
            slug: finalSlug,
            isPublished: shouldPublish,
          });
          // Ensure parent slide points to this blog
          await updateSlideMutation.mutateAsync({
            ctaUrl: `/slides/${created.slug}`,
            ctaText: slide.ctaText || "Tìm hiểu thêm",
          });
          await queryClient.invalidateQueries({ queryKey: slideKeys.all });
          reset({
            ...data,
            slug: created.slug,
            isPublished: created.isPublished,
          });
          toast({
            title: shouldPublish
              ? "Đã tạo & xuất bản bài viết Slide"
              : "Đã tạo bản nháp bài viết Slide",
            color: "success",
          });
        } else {
          const { slideId: _omitSlideId, ...patchPayload } = data;
          void _omitSlideId;
          const updated = await updateMutation.mutateAsync({
            ...patchPayload,
            slug: finalSlug,
          });
          if (
            forcePublish !== undefined &&
            forcePublish !== existingBlog.isPublished
          ) {
            await publishMutation.mutateAsync({
              id: existingBlog.id,
              isPublished: forcePublish,
            });
          }
          if (
            !slide.ctaUrl ||
            slide.ctaUrl === "__blog__" ||
            slide.ctaUrl.startsWith("/slides/")
          ) {
            await updateSlideMutation.mutateAsync({
              ctaUrl: `/slides/${updated.slug}`,
            });
          }
          await queryClient.invalidateQueries({ queryKey: slideKeys.all });
          reset({
            ...data,
            slug: updated.slug,
            isPublished:
              forcePublish !== undefined
                ? forcePublish
                : existingBlog.isPublished,
          });
          toast({
            title: "Đã lưu bài viết chi tiết & đồng bộ Landing",
            color: "success",
          });
        }
      } catch (err) {
        toast({
          title: "Lưu bài viết thất bại",
          description:
            err instanceof Error ? err.message : "Vui lòng kiểm tra lại dữ liệu",
          color: "danger",
        });
      }
    },
    [
      cleanSlideTitle,
      createMutation,
      existingBlog,
      publishMutation,
      queryClient,
      reset,
      slide.ctaText,
      slide.ctaUrl,
      slide.id,
      toast,
      updateMutation,
      updateSlideMutation,
    ],
  );

  const handleQuickTogglePublish = async (nextPublished: boolean) => {
    if (!existingBlog) return;
    try {
      await publishMutation.mutateAsync({
        id: existingBlog.id,
        isPublished: nextPublished,
      });
      await queryClient.invalidateQueries({ queryKey: slideKeys.all });
      toast({
        title: nextPublished
          ? "Đã xuất bản bài viết (Nút Tìm hiểu thêm đã bật ngoài Landing)"
          : "Đã chuyển về bản nháp (Tạm ẩn nút Tìm hiểu thêm ngoài Landing)",
        color: "success",
      });
    } catch (err) {
      toast({
        title: "Không thể đổi trạng thái xuất bản",
        description: err instanceof Error ? err.message : "Vui lòng thử lại",
        color: "danger",
      });
    }
  };

  const handleDeleteBlog = async () => {
    if (!existingBlog) return;
    try {
      await deleteMutation.mutateAsync({
        id: existingBlog.id,
        slideId: slide.id,
      });
      await queryClient.invalidateQueries({ queryKey: slideKeys.all });
      setShowDeleteModal(false);
      toast({ title: "Đã xoá bài viết chi tiết của Slide", color: "success" });
    } catch (err) {
      toast({
        title: "Xoá thất bại",
        description: err instanceof Error ? err.message : "Vui lòng thử lại",
        color: "danger",
      });
    }
  };

  const isSaving =
    createMutation.isPending ||
    updateMutation.isPending ||
    publishMutation.isPending;

  return (
    <SlideDetailBlogUploadProvider subfolder={currentSubfolder}>
      <div className="space-y-5">
        {/* Status & Editor Mode Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface-muted/40 p-3.5">
          <div className="space-y-0.5 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-text">
                Đường dẫn bài viết khi bấm &ldquo;Tìm hiểu thêm&rdquo;:
              </span>
              <code className="rounded border border-border bg-surface px-2 py-0.5 text-primary font-semibold">
                /slides/{watchedSlug || defaultSlug}
              </code>
              {existingBlog ? (
                <PublishToggle
                  isPublished={existingBlog.isPublished}
                  onToggle={handleQuickTogglePublish}
                  isLoading={publishMutation.isPending}
                />
              ) : (
                <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700">
                  Chưa tạo bài viết (Bấm Lưu &amp; Xuất bản bên phải để kích hoạt)
                </span>
              )}
            </div>
            <p className="text-[11px] text-text-muted">
              Khi bài viết ở trạng thái <strong>Đã xuất bản</strong>, nút
              &ldquo;Tìm hiểu thêm&rdquo; ngoài trang chủ tự động hiện và dẫn
              vào đúng đường dẫn này.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border border-border bg-surface p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setActiveTab("editor")}
                className={`rounded-md px-3 py-1.5 font-semibold transition-colors cursor-pointer ${
                  activeTab === "editor"
                    ? "bg-primary text-primary-fg"
                    : "text-text-muted hover:text-text"
                }`}
              >
                Soạn thảo Block
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("visual")}
                className={`rounded-md px-3 py-1.5 font-semibold transition-colors cursor-pointer ${
                  activeTab === "visual"
                    ? "bg-primary text-primary-fg"
                    : "text-text-muted hover:text-text"
                }`}
              >
                Trực quan
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("reader")}
                className={`rounded-md px-3 py-1.5 font-semibold transition-colors cursor-pointer ${
                  activeTab === "reader"
                    ? "bg-primary text-primary-fg"
                    : "text-text-muted hover:text-text"
                }`}
              >
                Xem trước bài đọc
              </button>
            </div>

            {!existingBlog || !existingBlog.isPublished ? (
              <>
                <AppButton
                  size="sm"
                  variant="outline"
                  isLoading={isSaving}
                  disabled={uploadingHero}
                  onClick={handleSubmit((d) => saveBlog(d, false))}
                >
                  Lưu nháp
                </AppButton>
                <AppButton
                  size="sm"
                  isLoading={isSaving}
                  disabled={uploadingHero}
                  onClick={handleSubmit((d) => saveBlog(d, true))}
                >
                  Lưu &amp; Xuất bản
                </AppButton>
              </>
            ) : (
              <AppButton
                size="sm"
                isLoading={isSaving}
                disabled={uploadingHero || !isDirty}
                onClick={handleSubmit((d) => saveBlog(d))}
              >
                Lưu bài viết
              </AppButton>
            )}
          </div>
        </div>

        {/* Reader Preview Mode */}
        {activeTab === "reader" && (
          <BlogPreviewContainer
            title={watchedTitle ?? ""}
            subtitle={watchedSubtitle}
            excerpt={watchedExcerpt}
            heroImageUrl={effectivePreviewImage}
            content={
              (watchedContent as SlideDetailBlogContent) ?? {
                version: 1,
                blocks: [],
              }
            }
          />
        )}

        {/* Visual Canvas Mode */}
        {activeTab === "visual" && (
          <VisualEditorCanvas
            title={watchedTitle ?? ""}
            subtitle={watchedSubtitle}
            excerpt={watchedExcerpt}
            heroImageUrl={effectivePreviewImage}
            content={
              (watchedContent as SlideDetailBlogContent) ?? {
                version: 1,
                blocks: [],
              }
            }
            onContentChange={(c) =>
              setValue("content", c, { shouldDirty: true })
            }
            onTitleChange={(t) => setValue("title", t, { shouldDirty: true })}
            onSubtitleChange={(s) =>
              setValue("subtitle", s, { shouldDirty: true })
            }
            onExcerptChange={(e) =>
              setValue("excerpt", e, { shouldDirty: true })
            }
            onHeroImageChange={(url, fileId) => {
              setValue("heroImageUrl", url, {
                shouldValidate: true,
                shouldDirty: true,
              });
              setValue("heroImageFileId", fileId ?? null, {
                shouldDirty: true,
              });
              setFailedHeroUrl(null);
            }}
            onHeroImageDelete={handleClearCustomHeroImage}
          />
        )}

        {/* Standard Block Form Mode */}
        <form
          onSubmit={handleSubmit((d) => saveBlog(d))}
          className={`space-y-5 ${activeTab !== "editor" ? "hidden" : ""}`}
        >
          <Card className="border border-border bg-surface shadow-xs">
            <CardHeader className="border-b border-border px-5 py-3">
              <CardTitle className="text-sm font-semibold text-text">
                1. Thông tin mở đầu bài viết
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 p-5">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-semibold text-text">
                      Tiêu đề bài viết (H1){" "}
                      <span className="text-danger">*</span>
                    </label>
                    <BlockFormatToolbar
                      onApply={(action) =>
                        applyTitleFormat(titleInputRef.current, action)
                      }
                      size="xs"
                    />
                  </div>
                  <FormInput
                    {...register("title")}
                    ref={(e) => {
                      register("title").ref(e);
                      titleInputRef.current = e;
                    }}
                    errorMessage={errors.title?.message}
                    placeholder="Nhập tiêu đề bài viết..."
                  />
                </div>

                <FormInput
                  label="Đường dẫn (Slug)"
                  {...register("slug")}
                  errorMessage={errors.slug?.message}
                  placeholder="so-hoa-du-lieu-dat-dai"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-text">
                    Phụ đề (Subtitle — tuỳ chọn)
                  </label>
                  <BlockFormatToolbar
                    onApply={(action) =>
                      applySubtitleFormat(subtitleInputRef.current, action)
                    }
                    size="xs"
                  />
                </div>
                <FormInput
                  {...register("subtitle")}
                  ref={(e) => {
                    register("subtitle").ref(e);
                    subtitleInputRef.current = e;
                  }}
                  placeholder="VD: Trung tâm Đổi mới Sáng tạo Gia Lai | VDCD Gia Lai"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-text">
                    Đoạn tóm tắt mở đầu (Excerpt)
                  </label>
                  <BlockFormatToolbar
                    onApply={(action) =>
                      applyExcerptFormat(excerptInputRef.current, action)
                    }
                    size="xs"
                  />
                </div>
                <FormTextarea
                  rows={2}
                  {...register("excerpt")}
                  ref={(e) => {
                    register("excerpt").ref(e);
                    excerptInputRef.current = e;
                  }}
                  placeholder="Tóm tắt ngắn hiển thị ở đầu bài viết..."
                />
              </div>

              {/* Hero Image (auto-inherits Slide background image by default!) */}
              <div className="space-y-2 pt-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-text">
                    Ảnh bìa bài viết{" "}
                    {isUsingSlideFallbackImage && (
                      <span className="ml-1 rounded bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                        Đang dùng chung Ảnh nền của Slide
                      </span>
                    )}
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 py-1 text-xs font-medium text-text hover:bg-surface-muted">
                      {uploadingHero
                        ? "Đang tải..."
                        : watchedHeroUrl
                          ? "Đổi ảnh bìa riêng"
                          : "Tải ảnh bìa riêng (nếu muốn khác Slide)"}
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept={MEDIA_ACCEPT}
                        className="hidden"
                        onChange={handleHeroFileChange}
                        disabled={uploadingHero}
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowGallery(true)}
                      className="rounded-md border border-border bg-surface px-2.5 py-1 text-xs font-medium text-text hover:bg-surface-muted cursor-pointer"
                    >
                      Chọn từ thư viện
                    </button>
                    {watchedHeroUrl && (
                      <button
                        type="button"
                        onClick={handleClearCustomHeroImage}
                        className="rounded-md border border-border px-2.5 py-1 text-xs font-medium text-danger hover:bg-danger/10 cursor-pointer"
                      >
                        Dùng lại ảnh của Slide
                      </button>
                    )}
                  </div>
                </div>

                {effectivePreviewImage && !isHeroLoadError && (
                  <div className="space-y-2">
                    <div className="overflow-hidden rounded-lg border border-border bg-surface-muted">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <MediaImg
                        src={effectivePreviewImage}
                        alt="Ảnh bìa bài viết"
                        className="h-40 w-full object-cover"
                        onError={() => setFailedHeroUrl(effectivePreviewImage)}
                        onLoad={() => setFailedHeroUrl(null)}
                      />
                    </div>
                    <FormInput
                      placeholder="Chú thích dưới ảnh bìa (tuỳ chọn)..."
                      value={
                        (watchedContent as SlideDetailBlogContent)?.heroMeta
                          ?.caption ?? ""
                      }
                      onChange={(e) => {
                        const cur = getValues(
                          "content",
                        ) as SlideDetailBlogContent;
                        setValue(
                          "content",
                          {
                            ...cur,
                            heroMeta: {
                              ...cur?.heroMeta,
                              caption: e.target.value,
                            } as HeroMeta,
                          },
                          { shouldDirty: true },
                        );
                      }}
                    />
                  </div>
                )}

                <ImagePickerModal
                  allowVideo
                  isOpen={showGallery}
                  onClose={() => setShowGallery(false)}
                  onSelect={handleGallerySelect}
                  defaultFolder="/vdcd/slides"
                  uploadFolder="slide-detail-blog"
                  uploadOptions={{
                    subfolder: currentSubfolder,
                    slug: currentSubfolder,
                  }}
                  title="Chọn ảnh bìa bài viết"
                />
              </div>

              {/* Optional SEO */}
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => setShowSeo((s) => !s)}
                  className="text-xs font-semibold text-primary hover:underline cursor-pointer"
                >
                  {showSeo
                    ? "▼ Thu gọn cấu hình SEO"
                    : "▶ Mở rộng cấu hình SEO (tuỳ chọn)"}
                </button>
                {showSeo && (
                  <div className="mt-2.5 grid grid-cols-1 gap-3 rounded-lg border border-border bg-surface-muted/40 p-3.5 md:grid-cols-2">
                    <FormInput
                      label="SEO Title"
                      maxLength={255}
                      {...register("seoTitle")}
                      placeholder="VD: Số hoá dữ liệu đất đai | VDCD Gia Lai"
                    />
                    <FormInput
                      label="SEO Meta Description"
                      maxLength={500}
                      {...register("metaDescription")}
                      placeholder="Mô tả hiển thị trên Google..."
                    />
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Block Editor */}
          <Card className="border border-border bg-surface shadow-xs">
            <CardHeader className="border-b border-border px-5 py-3">
              <CardTitle className="text-sm font-semibold text-text">
                2. Nội dung bài viết chi tiết
              </CardTitle>
            </CardHeader>
            <CardContent className="p-5">
              <Controller
                control={control}
                name="content"
                render={({ field }) => (
                  <BlockEditor
                    value={field.value as SlideDetailBlogContent}
                    onChange={field.onChange}
                  />
                )}
              />
            </CardContent>
          </Card>

          {/* Sidebar Config */}
          <Card className="border border-border bg-surface shadow-xs">
            <CardHeader className="border-b border-border px-5 py-3">
              <CardTitle className="text-sm font-semibold text-text">
                3. Cấu hình Sidebar bên phải bài viết
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 p-5">
              <SidebarConfigPanel
                value={watchedSidebarConfig}
                onChange={(cfg) =>
                  setValue("sidebarConfig" as never, cfg as never, {
                    shouldDirty: true,
                  })
                }
                solutions={
                  allSolutionsData?.items?.map((s) => ({
                    id: s.id,
                    slug: s.slug,
                    title: s.title,
                  })) ?? []
                }
                articles={
                  articlesData?.items?.map((a) => ({
                    id: a.id,
                    slug: a.slug,
                    title: a.title,
                  })) ?? []
                }
                programs={
                  programsData?.items?.map((p) => ({
                    id: p.id,
                    slug: p.slug,
                    title: p.title,
                  })) ?? []
                }
                projects={
                  projectsData?.items?.map((p) => ({
                    id: p.id,
                    slug: p.slug,
                    title: p.title,
                  })) ?? []
                }
                slides={
                  slideBlogsData?.items
                    ?.filter((s) => s.id !== existingBlog?.id)
                    .map((s) => ({ id: s.id, slug: s.slug, title: s.title })) ??
                  []
                }
              />
            </CardContent>
          </Card>

          {/* Bottom Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div>
              {existingBlog && canDelete && (
                <AppButton
                  type="button"
                  variant="ghost"
                  color="danger"
                  onClick={() => setShowDeleteModal(true)}
                >
                  Xoá bài viết chi tiết này
                </AppButton>
              )}
            </div>
            <div className="flex items-center gap-2">
              {!existingBlog || !existingBlog.isPublished ? (
                <>
                  <AppButton
                    type="button"
                    variant="outline"
                    isLoading={isSaving}
                    disabled={uploadingHero}
                    onClick={handleSubmit((d) => saveBlog(d, false))}
                  >
                    Lưu nháp
                  </AppButton>
                  <AppButton
                    type="button"
                    isLoading={isSaving}
                    disabled={uploadingHero}
                    onClick={handleSubmit((d) => saveBlog(d, true))}
                  >
                    Lưu &amp; Xuất bản bài viết
                  </AppButton>
                </>
              ) : (
                <AppButton
                  type="submit"
                  isLoading={isSaving}
                  disabled={uploadingHero || !isDirty}
                >
                  Lưu thay đổi bài viết
                </AppButton>
              )}
            </div>
          </div>
        </form>

        <Modal
          isOpen={showDeleteModal}
          onClose={() => setShowDeleteModal(false)}
        >
          <ModalContent>
            <ModalHeader>Xác nhận xoá bài viết chi tiết</ModalHeader>
            <ModalBody>
              <p>
                Bạn có chắc muốn xoá bài viết chi tiết của Slide{" "}
                <strong>{cleanSlideTitle}</strong>? (Slide ngoài trang chủ vẫn
                được giữ nguyên).
              </p>
            </ModalBody>
            <ModalFooter>
              <AppButton
                variant="ghost"
                onClick={() => setShowDeleteModal(false)}
              >
                Huỷ
              </AppButton>
              <AppButton
                color="danger"
                isLoading={deleteMutation.isPending}
                onClick={handleDeleteBlog}
              >
                Xoá bài viết
              </AppButton>
            </ModalFooter>
          </ModalContent>
        </Modal>
      </div>
    </SlideDetailBlogUploadProvider>
  );
}

export function EmbeddedSlideBlogEditor({ slide }: { slide: Slide }) {
  const { data: blog, isLoading } = useSlideDetailBlogBySlide(slide.id);

  if (isLoading) {
    return (
      <div className="flex h-52 items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  return (
    <InnerBlogForm
      key={`${slide.id}-${blog?.id ?? "new"}-${blog?.updatedAt ?? ""}`}
      slide={slide}
      existingBlog={blog ?? null}
    />
  );
}
