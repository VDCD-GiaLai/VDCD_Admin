import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { clientFetch } from "@/lib/api-client";
import type { AiSettingsForm } from "./schema";

/** Server không bao giờ trả API key, chỉ trả 4 ký tự cuối */
export type AiSettings = Omit<AiSettingsForm, "apiKey"> & {
  hasApiKey: boolean;
  apiKeyHint: string;
  availableSources: string[];
};

const KEY = ["ai-settings"];
const PATH = "/api/admin/ai";

export function useAiSettings() {
  return useQuery({
    queryKey: KEY,
    queryFn: () => clientFetch<AiSettings>(`${PATH}/settings`),
  });
}

export function useSaveAiSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: Partial<AiSettingsForm>) =>
      clientFetch<AiSettings>(`${PATH}/settings`, {
        method: "PATCH",
        body: JSON.stringify(body),
      }),
    onSuccess: (data) => queryClient.setQueryData(KEY, data),
  });
}

export function useTestAiKey() {
  return useMutation({
    mutationFn: (apiKey?: string) =>
      clientFetch<{ success: boolean; error?: string }>(`${PATH}/test`, {
        method: "POST",
        body: JSON.stringify(apiKey ? { apiKey } : {}),
      }),
  });
}
