import { z } from "zod";

const MODEL = /^(gemini-[a-z0-9.-]{1,60})?$/;

export const aiSettingsSchema = z.object({
  apiKey: z
    .string()
    .regex(/^([\w.-]{20,200})?$/, "API key không hợp lệ"),
  model: z.string().regex(MODEL, "Tên model có dạng gemini-..."),
  fallbackModel: z.string().regex(MODEL, "Tên model có dạng gemini-..."),
  autoBlogEnabled: z.boolean(),
  autoBlogCount: z.number().int().min(1).max(3),
  autoBlogSources: z.array(z.string()).min(1, "Chọn ít nhất một nguồn tin"),
  autoBlogCoverUrl: z
    .string()
    .regex(/^(https:\/\/ik\.imagekit\.io\/[\w\-./%]+)?$/, "Dùng link ảnh https://ik.imagekit.io/..."),
});

export type AiSettingsForm = z.infer<typeof aiSettingsSchema>;
