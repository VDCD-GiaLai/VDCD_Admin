"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AppButton, FormInput, Spinner, useToast } from "@/components/ui";
import {
  useAiSettings,
  useSaveAiSettings,
  useTestAiKey,
} from "@/features/settings/api";
import {
  aiSettingsSchema,
  type AiSettingsForm,
} from "@/features/settings/schema";

export default function SettingsPage() {
  const { toast } = useToast();
  const { data, error } = useAiSettings();
  const save = useSaveAiSettings();
  const test = useTestAiKey();
  const {
    register,
    handleSubmit,
    getValues,
    trigger,
    reset,
    formState: { errors, isDirty, dirtyFields },
  } = useForm<AiSettingsForm>({
    resolver: zodResolver(aiSettingsSchema),
    // Ô API key luôn trống: để trống nghĩa là giữ khóa đang dùng
    values: data && {
      apiKey: "",
      model: data.model,
      fallbackModel: data.fallbackModel,
      autoBlogEnabled: data.autoBlogEnabled,
      autoBlogCount: data.autoBlogCount,
      autoBlogCoverUrl: data.autoBlogCoverUrl,
      autoBlogSources: data.autoBlogSources,
    },
  });

  if (error) {
    return <p className="py-6 text-sm text-danger">{error.message}</p>;
  }
  if (!data) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <Spinner />
      </div>
    );
  }

  // Chỉ gửi trường đã đổi để giá trị mặc định từ env không bị ghim vào DB
  const onSave = handleSubmit((values) => {
    const changed = Object.fromEntries(
      Object.entries(values).filter(
        ([key]) => dirtyFields[key as keyof AiSettingsForm],
      ),
    ) as Partial<AiSettingsForm>;
    save.mutate(changed, {
      onSuccess: () => {
        reset({ ...values, apiKey: "" });
        toast({ title: "Đã lưu cấu hình", color: "success" });
      },
      onError: (err) =>
        toast({
          title: "Lỗi cập nhật",
          description: err.message,
          color: "danger",
        }),
    });
  });

  const onTest = async () => {
    if (!(await trigger("apiKey"))) return;
    test.mutate(getValues("apiKey") || undefined, {
      onSuccess: (result) =>
        toast({
          title: result.success
            ? "Kết nối thành công"
            : "Kiểm tra kết nối thất bại",
          description: result.error,
          color: result.success ? "success" : "danger",
        }),
      onError: (err) =>
        toast({
          title: "Kiểm tra kết nối thất bại",
          description: err.message,
          color: "danger",
        }),
    });
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6 py-6">
      <form onSubmit={onSave} className="space-y-6">
        <div>
          <h1 className="text-xl font-bold text-text">Cấu hình hệ thống</h1>
          <p className="mt-1 text-sm text-text-muted">
            Cấu hình AI dùng cho Smart Import và auto blog, lưu trong cơ sở dữ
            liệu và có hiệu lực ngay.
          </p>
        </div>

        <section className="space-y-4 rounded-lg border border-border bg-surface p-5">
          <FormInput
            {...register("apiKey")}
            type="password"
            autoComplete="new-password"
            label="Gemini API key"
            placeholder={
              data.hasApiKey
                ? `Đang dùng ${data.apiKeyHint}. Để trống nếu không đổi`
                : "Chưa cấu hình. Dán khóa vào đây"
            }
            helperText="Khóa được mã hóa khi lưu và không hiển thị lại. Lấy tại aistudio.google.com."
            errorMessage={errors.apiKey?.message}
          />
          <AppButton
            type="button"
            variant="outline"
            isLoading={test.isPending}
            onClick={onTest}
          >
            Kiểm tra kết nối
          </AppButton>
          <FormInput
            {...register("model")}
            label="Model chính"
            errorMessage={errors.model?.message}
          />
          <FormInput
            {...register("fallbackModel")}
            label="Model dự phòng khi model chính quá tải"
            errorMessage={errors.fallbackModel?.message}
          />
        </section>

        <section className="space-y-4 rounded-lg border border-border bg-surface p-5">
          <h2 className="text-base font-semibold text-text">Blog tự động</h2>
          <label className="flex items-center gap-2 text-sm text-text">
            <input type="checkbox" {...register("autoBlogEnabled")} />
            Tự tạo bản nháp lúc 06:00 hằng ngày
          </label>
          <FormInput
            {...register("autoBlogCount", { valueAsNumber: true })}
            type="number"
            min={1}
            max={3}
            label="Số bài mỗi lần (1 đến 3)"
            errorMessage={errors.autoBlogCount?.message}
          />
          <fieldset className="flex flex-col gap-1 text-sm text-text">
            <legend className="mb-1 font-medium">Nguồn tin</legend>
            {data.availableSources.map((name) => (
              <label key={name} className="flex items-center gap-2">
                <input
                  type="checkbox"
                  value={name}
                  {...register("autoBlogSources")}
                />
                {name}
              </label>
            ))}
            {errors.autoBlogSources && (
              <p className="text-xs text-danger">
                {errors.autoBlogSources.message}
              </p>
            )}
          </fieldset>
          <FormInput
            {...register("autoBlogCoverUrl")}
            label="Ảnh nền làm ảnh bìa (link ImageKit)"
            placeholder="Bỏ trống thì bài không có ảnh bìa"
            errorMessage={errors.autoBlogCoverUrl?.message}
          />
        </section>

        <div className="flex justify-end">
          <AppButton
            type="submit"
            disabled={!isDirty}
            isLoading={save.isPending}
          >
            Lưu thay đổi
          </AppButton>
        </div>
      </form>
    </div>
  );
}
