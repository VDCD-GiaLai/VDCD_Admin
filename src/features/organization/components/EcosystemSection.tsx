"use client";

import { MediaImg } from "@/components/shared/MediaImg";
import { isVideoUrl } from "@/lib/media";
import { ContentPickerField } from "@/components/shared/ContentPickerModal";
import React, { useState } from "react";
import type {
  UseFormRegister,
  UseFormSetValue,
  Control,
  FieldErrors,
} from "react-hook-form";
import { useFieldArray, useFormState, useWatch } from "react-hook-form";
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
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Card, CardContent, CardHeader, CardTitle } from "@heroui/react";
import {
  FormInput,
  FormTextarea,
  AppButton,
} from "@/components/ui";
import { useToast } from "@/components/ui";
import { ImagePickerModal } from "@/components/shared";
import { getUnitSlug } from "../member-units";
import { useSolutions } from "@/features/solutions/api";
import type { Solution } from "@/types/solution";
import type { OrganizationFormData } from "../schema";

/** 12 trung tâm thành viên, theo đúng slug bài viết Giải pháp trên website */
const MEMBER_SLUGS = [
  "trung-tam-ban-do-so",
  "vien-thiet-ke-so",
  "trung-tam-giam-sat-so",
  "trung-tam-du-lieu-sieu-may-tinh-va-dao-tao-ai",
  "vien-nghien-cuu-cong-nghe-khong-gian-va-duoi-nuoc",
  "trung-tam-phan-mem-vdcd-soft",
  "trung-tam-doi-moi-sang-tao-tinh",
  "trung-tam-chuyen-giao-cong-nghe",
  "may-bay-viet",
  "trung-tam-phat-trien-robot-ai",
  "trung-tam-san-xuat-phim",
  "trung-tam-nghien-cuu-va-phat-trien-san-pham-rd",
];

function toMember(solution: Solution, order: number) {
  return {
    id: solution.slug,
    title: solution.title,
    slug: solution.slug,
    description: solution.shortDescription ?? "",
    imageUrl: solution.thumbnail ?? "",
    websiteUrl: `/solution/${solution.slug}`,
    order,
  };
}

function SortableRow({
  id,
  children,
}: {
  id: string;
  children: (handle: React.ReactNode) => React.ReactNode;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });

  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Translate.toString(transform),
        transition,
        opacity: isDragging ? 0.6 : 1,
      }}
      className="flex items-start gap-3 rounded-xl border border-border bg-surface-muted/30 p-4 transition-colors focus-within:border-primary/50 focus-within:shadow-sm hover:border-border-strong"
    >
      {children(
        <button
          type="button"
          {...attributes}
          {...listeners}
          title="Kéo thả để đổi thứ tự"
          aria-label="Kéo thả để đổi thứ tự"
          className="h-8 w-8 cursor-grab touch-none select-none rounded-md text-base hover:bg-surface-muted active:cursor-grabbing"
        >
          ≡
        </button>,
      )}
    </div>
  );
}

interface EcosystemSectionProps {
  register: UseFormRegister<OrganizationFormData>;
  setValue: UseFormSetValue<OrganizationFormData>;
  control: Control<OrganizationFormData>;
  errors: FieldErrors<OrganizationFormData>;
}

export function EcosystemSection({
  register,
  setValue,
  control,
  errors,
}: EcosystemSectionProps) {
  const { toast } = useToast();
  const router = useRouter();
  const { isDirty } = useFormState({ control });
  const [pickerIndex, setPickerIndex] = useState<number | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  // Carousel slide index in Live Preview (shows 2 cards per view)
  const [carouselIndex, setCarouselIndex] = useState(0);

  const {
    fields: memberFields,
    append: appendMember,
    remove: removeMember,
    move: moveMember,
    update: updateMember,
    replace: replaceMembers,
  } = useFieldArray({
    control,
    name: "ecosystemMembersArray",
  });

  // Realtime values for preview
  const watchedCapabilities = useWatch({
    control,
    name: "ecosystemCapabilities",
  });
  const watchedMembers = useWatch({
    control,
    name: "ecosystemMembersArray",
  });

  const totalMembers = watchedMembers?.length || 0;

  const { data: solutionsData } = useSolutions({ limit: 100 });
  const solutions = solutionsData?.items ?? [];

  const handleLoadMembers = () => {
    const found = MEMBER_SLUGS.map((slug) =>
      solutions.find((s) => s.slug === slug),
    ).filter((s): s is Solution => Boolean(s));
    if (found.length === 0) {
      toast({
        title: "Không tìm thấy bài Giải pháp nào của các trung tâm",
        color: "danger",
      });
      return;
    }
    replaceMembers(found.map((s, i) => toMember(s, i + 1)));
    toast({
      title: `Đã gắn ${found.length}/${MEMBER_SLUGS.length} đơn vị từ bài Giải pháp`,
      description: "Bấm “Lưu thay đổi” để cập nhật lên website.",
      color: found.length === MEMBER_SLUGS.length ? "success" : "warning",
    });
  };

  const handlePickSolution = (index: number, slug: string) => {
    const solution = solutions.find((s) => s.slug === slug);
    if (solution) updateMember(index, toMember(solution, index + 1));
  };

  const handleNextSlide = () => {
    if (totalMembers <= 2) return;
    setCarouselIndex((prev) => (prev + 1 >= totalMembers - 1 ? 0 : prev + 1));
  };

  const handlePrevSlide = () => {
    if (totalMembers <= 2) return;
    setCarouselIndex((prev) => (prev - 1 < 0 ? totalMembers - 2 : prev - 1));
  };

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const from = memberFields.findIndex((f) => f.id === active.id);
    const to = memberFields.findIndex((f) => f.id === over.id);
    if (from !== -1 && to !== -1) moveMember(from, to);
  };

  const openArticle = (solutionId: string) => {
    if (
      isDirty &&
      !window.confirm("Có thay đổi chưa lưu, rời trang sẽ mất. Tiếp tục?")
    )
      return;
    router.push(`/organization/units/${solutionId}`);
  };

  return (
    <div className="space-y-8">
      {/* ════════════════════════════════════════════════════════════════════════
          KHỐI 1: NĂNG LỰC KẾ THỪA & THÔNG ĐIỆP HỆ SINH THÁI
      ════════════════════════════════════════════════════════════════════════ */}
      <Card className="border border-border bg-surface shadow-sm">
        <CardHeader className="border-b border-border px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-sm font-bold text-primary">
              01
            </span>
            <div>
              <CardTitle className="text-base font-semibold text-text">
                Thông điệp & Năng lực kế thừa từ VDCD Group
              </CardTitle>
              <p className="text-xs text-text-muted">
                Đoạn văn khái quát hiển thị dưới tiêu đề &ldquo;Sức mạnh từ Hệ
                sinh thái&rdquo; trên trang Về chúng tôi.
              </p>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4 p-6">
          <FormTextarea
            label="Mô tả năng lực kế thừa hệ sinh thái"
            rows={3}
            placeholder="Trung tâm kế thừa năng lực công nghệ, đội ngũ chuyên gia và mạng lưới triển khai của hệ sinh thái VDCD Group trong các lĩnh vực khảo sát, dữ liệu không gian..."
            errorMessage={errors.ecosystemCapabilities?.message}
            {...register("ecosystemCapabilities")}
          />
        </CardContent>
      </Card>

      {/* ════════════════════════════════════════════════════════════════════════
          KHỐI 2: DANH SÁCH 12 ĐƠN VỊ THÀNH VIÊN
      ════════════════════════════════════════════════════════════════════════ */}
      <Card className="border border-border bg-surface shadow-sm">
        <CardHeader className="border-b border-border px-6 py-4">
          <div className="flex w-full items-center justify-between">
            <div className="flex items-center gap-3">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-sm font-bold text-primary">
                02
              </span>
              <div>
                <CardTitle className="text-base font-semibold text-text">
                  Danh sách Đơn vị Thành viên Hệ sinh thái (
                  {memberFields.length})
                </CardTitle>
                <p className="text-xs text-text-muted">
                  Hiển thị dạng thẻ trượt (Carousel) trên trang Về chúng tôi kèm
                  ảnh thực địa, mô tả và liên kết tìm hiểu thêm.
                </p>
              </div>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              <AppButton
                type="button"
                variant="outline"
                size="sm"
                disabled={solutions.length === 0}
                onClick={handleLoadMembers}
              >
                Lấy 12 đơn vị từ bài Giải pháp
              </AppButton>
              <AppButton
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  appendMember({
                    title: "",
                    slug: "",
                    description: "",
                    imageUrl: "",
                    websiteUrl: "",
                    order: memberFields.length + 1,
                  })
                }
              >
                + Thêm đơn vị
              </AppButton>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-6 p-6">
          {memberFields.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border p-8 text-center">
              <p className="text-sm text-text-muted">
                Chưa có đơn vị thành viên nào. Bấm &ldquo;+ Thêm đơn vị thành
                viên&rdquo; ở góc trên bên phải để bắt đầu thêm.
              </p>
            </div>
          ) : (
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={handleDragEnd}
            >
              <SortableContext
                items={memberFields.map((f) => f.id)}
                strategy={verticalListSortingStrategy}
              >
                <div className="space-y-3">
                  {memberFields.map((field, index) => {
                    const imageUrl = watchedMembers?.[index]?.imageUrl;
                    const unitSlug = getUnitSlug(
                      watchedMembers?.[index]?.websiteUrl,
                    );
                    const article = solutions.find((s) => s.slug === unitSlug);
                    return (
                      <SortableRow key={field.id} id={field.id}>
                        {(dragHandle) => (
                          <>
                            <div className="flex min-w-[32px] flex-col items-center gap-1 pt-1 text-sm font-bold text-text-muted">
                              <span>
                                {(index + 1).toString().padStart(2, "0")}
                              </span>
                              {dragHandle}
                            </div>

                            <div className="w-28 shrink-0 space-y-2">
                              {isVideoUrl(imageUrl) ? (
                                <MediaImg
                                  src={imageUrl}
                                  alt=""
                                  className="aspect-[4/3] w-full rounded-lg border border-border object-cover"
                                />
                              ) : (
                                <div
                                  className="aspect-[4/3] rounded-lg border border-border bg-surface-muted bg-cover bg-center"
                                  style={
                                    imageUrl
                                      ? { backgroundImage: `url("${imageUrl}")` }
                                      : undefined
                                  }
                                />
                              )}
                              <button
                                type="button"
                                onClick={() => setPickerIndex(index)}
                                className="block w-full cursor-pointer rounded-lg border border-border bg-surface px-2 py-1.5 text-center text-xs font-medium text-text hover:bg-surface-muted"
                              >
                                Đổi ảnh
                              </button>
                              {article && (
                                <button
                                  type="button"
                                  onClick={() => openArticle(article.id)}
                                  className="block w-full cursor-pointer rounded-lg border border-primary/40 bg-surface px-2 py-1.5 text-center text-xs font-semibold text-primary hover:bg-primary/10"
                                >
                                  Sửa bài chi tiết
                                </button>
                              )}
                            </div>

                            <div className="grid flex-1 grid-cols-1 gap-4 md:grid-cols-12">
                              <div className="md:col-span-12">
                                <p className="mb-1 text-xs font-medium text-text">
                                  Lấy nội dung từ bài Giải pháp
                                </p>
                                <ContentPickerField
                                  type="solutions"
                                  valueKey="slug"
                                  value={article?.slug ?? ""}
                                  placeholder="Chọn bài viết..."
                                  clearable={false}
                                  onChange={(slug) => handlePickSolution(index, slug)}
                                />
                              </div>
                              <div className="md:col-span-5">
                                <FormInput
                                  label="Tên đơn vị thành viên"
                                  isRequired
                                  placeholder="VD: Trung tâm Bản đồ số"
                                  errorMessage={
                                    errors.ecosystemMembersArray?.[index]?.title
                                      ?.message
                                  }
                                  {...register(
                                    `ecosystemMembersArray.${index}.title`,
                                  )}
                                />
                              </div>
                              <div className="md:col-span-7">
                                <FormTextarea
                                  label="Mô tả"
                                  rows={2}
                                  placeholder="Mô tả dịch vụ và giải pháp..."
                                  errorMessage={
                                    errors.ecosystemMembersArray?.[index]
                                      ?.description?.message
                                  }
                                  {...register(
                                    `ecosystemMembersArray.${index}.description`,
                                  )}
                                />
                              </div>
                              <div className="md:col-span-5">
                                <FormInput
                                  label="Liên kết Tìm hiểu thêm"
                                  placeholder="/solution/trung-tam-ban-do-so"
                                  {...register(
                                    `ecosystemMembersArray.${index}.websiteUrl`,
                                  )}
                                />
                              </div>
                              <div className="md:col-span-7">
                                <FormInput
                                  label="Hình ảnh (URL)"
                                  placeholder="https://..."
                                  {...register(
                                    `ecosystemMembersArray.${index}.imageUrl`,
                                  )}
                                />
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => removeMember(index)}
                              className="mt-1 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-danger transition-colors hover:bg-danger/10"
                              title="Xoá đơn vị này"
                              aria-label="Xoá đơn vị này"
                            >
                              ✕
                            </button>
                          </>
                        )}
                      </SortableRow>
                    );
                  })}
                </div>
              </SortableContext>
            </DndContext>
          )}

          <ImagePickerModal
            allowVideo
            isOpen={pickerIndex !== null}
            onClose={() => setPickerIndex(null)}
            onSelect={(image) => {
              if (pickerIndex !== null) {
                setValue(
                  `ecosystemMembersArray.${pickerIndex}.imageUrl`,
                  image.url,
                  { shouldDirty: true },
                );
              }
              setPickerIndex(null);
            }}
            defaultFolder="/vdcd/about-us"
            uploadFolder="about-us"
            title="Chọn ảnh đơn vị thành viên"
          />

          {/* ════════════════════════════════════════════════════════════════════
              KHỐI 3: LIVE PREVIEW CHUẨN 100% GIAO DIỆN FRONTEND (NHƯ ẢNH GỬI)
          ════════════════════════════════════════════════════════════════════ */}
          <div className="mt-10 rounded-2xl border border-border bg-surface-muted/40 p-5 sm:p-8">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="relative flex h-2.5 w-2.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500"></span>
                </span>
                <span className="text-xs font-semibold tracking-wider text-text-muted uppercase">
                  Live Preview: Sức mạnh từ Hệ sinh thái VDCD
                </span>
              </div>
              <span className="text-[11px] text-text-muted">
                (Khớp 100% bố cục trang thực tế)
              </span>
            </div>

            {/* Khung mô phỏng Frontend Section */}
            <div className="overflow-hidden rounded-2xl border border-border/80 bg-white p-6 shadow-sm dark:bg-zinc-950 sm:p-10">
              {/* Header Top: Tag, H2, Description & VDCD Logo */}
              <div className="mb-10 flex flex-col justify-between gap-6 lg:flex-row lg:items-start">
                <div className="max-w-2xl space-y-3">
                  <div className="text-xs font-black tracking-widest text-red-600 uppercase">
                    VDCD GROUP
                  </div>
                  <h3 className="text-3xl font-black tracking-tight text-text sm:text-4xl">
                    Sức mạnh từ Hệ sinh thái
                  </h3>
                  <p className="text-sm leading-relaxed text-zinc-600 dark:text-zinc-400 sm:text-base">
                    {watchedCapabilities ||
                      "Trung tâm kế thừa năng lực công nghệ, đội ngũ chuyên gia và mạng lưới triển khai của hệ sinh thái VDCD Group trong các lĩnh vực khảo sát, dữ liệu không gian, trí tuệ nhân tạo, mô hình thông tin công trình, hạ tầng dữ liệu và phần mềm quản lý."}
                  </p>
                </div>

                {/* Logo VDCD Group chuẩn phong cách thương hiệu */}
                <div className="flex shrink-0 items-center justify-start lg:justify-end">
                  <div className="flex flex-col items-center select-none">
                    <div className="flex items-center font-sans text-4xl font-black tracking-tight sm:text-5xl">
                      <span className="font-extrabold italic text-red-600">
                        V
                      </span>
                      <span className="text-zinc-950 dark:text-white">DCD</span>
                    </div>
                    <span className="mt-1 text-[10px] font-black tracking-[0.45em] text-zinc-800 uppercase dark:text-zinc-200 sm:text-xs">
                      G R O U P
                    </span>
                  </div>
                </div>
              </div>

              {/* Slider / Carousel Container */}
              <div className="relative">
                {watchedMembers && watchedMembers.length > 0 ? (
                  <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                    {/* Render 2 cards starting from carouselIndex */}
                    {[0, 1].map((offset) => {
                      const idx =
                        (carouselIndex + offset) % watchedMembers.length;
                      const member = watchedMembers[idx];
                      if (!member) return null;

                      return (
                        <div
                          key={idx}
                          className="relative flex h-[380px] w-full flex-col justify-between overflow-hidden rounded-2xl bg-zinc-900 shadow-md transition-all duration-300 sm:h-[420px]"
                          style={{
                            backgroundImage: member.imageUrl
                              ? `url(${member.imageUrl})`
                              : "none",
                            backgroundSize: "cover",
                            backgroundPosition: "center",
                          }}
                        >
                          {isVideoUrl(member.imageUrl) && (
                            <MediaImg
                              src={member.imageUrl}
                              alt=""
                              className="absolute inset-0 h-full w-full object-cover"
                            />
                          )}

                          {/* Fallback pattern if no image */}
                          {!member.imageUrl && (
                            <div className="absolute inset-0 bg-gradient-to-br from-zinc-800 to-zinc-950" />
                          )}

                          {/* Gradient overlay for readability */}
                          <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/50 to-black/30" />

                          {/* Badge Number Top Left */}
                          <div className="relative z-10 p-5">
                            <div className="inline-flex h-9 w-12 items-center justify-center rounded-lg bg-black/60 text-sm font-black text-white backdrop-blur-md">
                              {(idx + 1).toString().padStart(2, "0")}
                            </div>
                          </div>

                          {/* Content Bottom */}
                          <div className="relative z-10 p-6 text-white sm:p-7">
                            <h4 className="text-xl font-black tracking-wide sm:text-2xl">
                              {member.title || "Tên đơn vị thành viên"}
                            </h4>
                            <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-zinc-300 sm:text-sm">
                              {member.description ||
                                "Mô tả năng lực, dịch vụ và các giải pháp triển khai..."}
                            </p>

                            <div className="mt-4 flex items-center gap-1.5 text-xs font-black tracking-wider text-red-600 uppercase transition-colors hover:text-red-500">
                              <span>TÌM HIỂU THÊM</span>
                              <svg
                                xmlns="http://www.w3.org/2000/svg"
                                viewBox="0 0 20 20"
                                fill="currentColor"
                                className="h-4 w-4"
                              >
                                <path
                                  fillRule="evenodd"
                                  d="M5.22 14.78a.75.75 0 001.06 0l7.22-7.22v5.69a.75.75 0 001.5 0v-7.5a.75.75 0 00-.75-.75h-7.5a.75.75 0 000 1.5h5.69l-7.22 7.22a.75.75 0 000 1.06z"
                                  clipRule="evenodd"
                                />
                              </svg>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="rounded-2xl border border-dashed border-border py-12 text-center text-sm text-text-muted">
                    Bấm &ldquo;Lấy 12 đơn vị từ bài Giải pháp&rdquo; ở trên để
                    xem preview ngay.
                  </div>
                )}

                {/* Slider Navigation Buttons (Next / Prev) */}
                {totalMembers > 2 && (
                  <div className="mt-6 flex items-center justify-between">
                    <div className="text-xs font-medium text-text-muted">
                      Đang hiển thị #{carouselIndex + 1} - #
                      {((carouselIndex + 1) % totalMembers) + 1} /{" "}
                      {totalMembers} đơn vị thành viên
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handlePrevSlide}
                        className="flex h-10 w-10 items-center justify-center rounded-full bg-zinc-900 text-white shadow-md transition-transform hover:scale-105 active:scale-95 dark:bg-zinc-100 dark:text-zinc-900"
                        title="Xem đơn vị trước"
                      >
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          viewBox="0 0 20 20"
                          fill="currentColor"
                          className="h-5 w-5"
                        >
                          <path
                            fillRule="evenodd"
                            d="M12.79 5.23a.75.75 0 01-.02 1.06L8.832 10l3.938 3.71a.75.75 0 11-1.04 1.08l-4.5-4.25a.75.75 0 010-1.08l4.5-4.25a.75.75 0 011.06.02z"
                            clipRule="evenodd"
                          />
                        </svg>
                      </button>

                      <button
                        type="button"
                        onClick={handleNextSlide}
                        className="flex h-10 w-10 items-center justify-center rounded-full bg-zinc-900 text-white shadow-md transition-transform hover:scale-105 active:scale-95 dark:bg-zinc-100 dark:text-zinc-900"
                        title="Xem đơn vị tiếp theo"
                      >
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          viewBox="0 0 20 20"
                          fill="currentColor"
                          className="h-5 w-5"
                        >
                          <path
                            fillRule="evenodd"
                            d="M7.21 14.77a.75.75 0 01.02-1.06L11.168 10 7.23 6.29a.75.75 0 111.04-1.08l4.5 4.25a.75.75 0 010 1.08l-4.5 4.25a.75.75 0 01-1.06-.02z"
                            clipRule="evenodd"
                          />
                        </svg>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
