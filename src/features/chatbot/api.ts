import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { clientFetch } from "@/lib/api-client";

/** Server không trả token bot, chỉ cho biết đã có hay chưa */
export interface ChatbotSettings {
  enabled: boolean;
  tone: string;
  chatwootUrl: string;
  hasBotToken: boolean;
  webhookPath: string;
  zaloAppId: string;
  zaloInbox: string;
  hasZaloAppSecret: boolean;
  hasZaloOaSecret: boolean;
  hasZaloRefreshToken: boolean;
  zaloWebhookPath: string;
  zaloOutboundPath: string;
}

export interface ChatbotUpdate {
  enabled?: boolean;
  tone?: string;
  chatwootUrl?: string;
  botToken?: string;
  zaloAppId?: string;
  zaloAppSecret?: string;
  zaloOaSecret?: string;
  zaloRefreshToken?: string;
  zaloInbox?: string;
}

export interface ChatTurn {
  role: "user" | "model";
  text: string;
}

const KEY = ["chatbot-settings"];
const PATH = "/api/admin/chatbot";

export function useChatbotSettings() {
  return useQuery({
    queryKey: KEY,
    queryFn: () => clientFetch<ChatbotSettings>(`${PATH}/settings`),
  });
}

export function useSaveChatbot() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: ChatbotUpdate) =>
      clientFetch<ChatbotSettings>(`${PATH}/settings`, {
        method: "PATCH",
        body: JSON.stringify(body),
      }),
    onSuccess: (data) => queryClient.setQueryData(KEY, data),
  });
}

export function useAskChatbot() {
  return useMutation({
    mutationFn: (body: { question: string; history: ChatTurn[] }) =>
      clientFetch<{ reply: string; handoff: boolean; phone: string }>(
        `${PATH}/ask`,
        { method: "POST", body: JSON.stringify(body) },
      ),
  });
}
