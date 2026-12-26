"use client";

import { useState } from "react";
import {
  AppButton,
  FormInput,
  FormTextarea,
  Spinner,
  useToast,
} from "@/components/ui";
import {
  useAskChatbot,
  useChatbotSettings,
  useSaveChatbot,
  type ChatbotSettings,
  type ChatbotUpdate,
  type ChatTurn,
} from "./api";

export function ChatbotSection() {
  const { data, error } = useChatbotSettings();
  if (error) return <p className="text-sm text-danger">{error.message}</p>;
  if (!data) return <Spinner />;
  return <ChatbotForm data={data} />;
}

function ChatbotForm({ data }: { data: ChatbotSettings }) {
  const { toast } = useToast();
  const save = useSaveChatbot();
  const ask = useAskChatbot();
  const [draft, setDraft] = useState<ChatbotUpdate>({});
  const [question, setQuestion] = useState("");
  const [history, setHistory] = useState<ChatTurn[]>([]);

  const fail = (title: string) => (err: Error) =>
    toast({ title, description: err.message, color: "danger" });

  const onSave = () =>
    save.mutate(draft, {
      onSuccess: () => {
        setDraft({});
        toast({ title: "Đã lưu cấu hình chatbot", color: "success" });
      },
      onError: fail("Lỗi cập nhật"),
    });

  const copy = (path: string) =>
    navigator.clipboard
      .writeText(path)
      .then(() => toast({ title: "Đã chép", color: "success" }));

  const secret = (
    field: "zaloAppSecret" | "zaloOaSecret" | "zaloRefreshToken",
    label: string,
    saved: boolean,
  ) => (
    <FormInput
      label={label}
      type="password"
      autoComplete="new-password"
      placeholder={saved ? "Đã lưu. Để trống nếu không đổi" : ""}
      value={draft[field] ?? ""}
      onChange={(e) =>
        setDraft({ ...draft, [field]: e.target.value || undefined })
      }
    />
  );

  const onAsk = () => {
    const text = question.trim();
    if (!text || ask.isPending) return;
    ask.mutate(
      { question: text, history: history.slice(-8) },
      {
        onSuccess: (result) => {
          setQuestion("");
          setHistory((turns) => [
            ...turns,
            { role: "user", text },
            { role: "model", text: result.reply },
          ]);
          if (result.handoff) {
            toast({ title: "Câu này bot sẽ chuyển cho nhân viên" });
          }
        },
        onError: fail("Bot không trả lời được"),
      },
    );
  };

  return (
    <section className="space-y-4 rounded-lg border border-border bg-surface p-5">
      {data.chatwootUrl ? (
        <a
          href={data.chatwootUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-block rounded-md bg-primary px-4 py-2 text-sm font-medium text-white"
        >
          Mở hộp thư chat
        </a>
      ) : (
        <p className="text-sm text-text-muted">
          Lưu địa chỉ Chatwoot bên dưới để mở được hộp thư chat.
        </p>
      )}
      <div>
        <h2 className="text-base font-semibold text-text">Chatbot tư vấn</h2>
        <p className="mt-1 text-sm text-text-muted">
          Bot trả lời khách qua Chatwoot, chỉ dùng nội dung đã đăng trên
          website. Cần lưu Gemini API key ở trang Cấu hình hệ thống.
        </p>
      </div>

      <label className="flex items-center gap-2 text-sm text-text">
        <input
          type="checkbox"
          checked={draft.enabled ?? data.enabled}
          onChange={(e) => setDraft({ ...draft, enabled: e.target.checked })}
        />
        Cho bot trả lời. Tắt thì mọi cuộc chat chuyển thẳng cho nhân viên
      </label>
      <FormTextarea
        label="Giọng điệu"
        rows={5}
        maxLength={4000}
        value={draft.tone ?? data.tone}
        onChange={(e) => setDraft({ ...draft, tone: e.target.value })}
      />
      <FormInput
        label="Địa chỉ Chatwoot"
        placeholder="https://chat.tenmien.vn"
        value={draft.chatwootUrl ?? data.chatwootUrl}
        onChange={(e) => setDraft({ ...draft, chatwootUrl: e.target.value })}
      />
      <FormInput
        label="Token của Agent Bot"
        type="password"
        autoComplete="new-password"
        placeholder={
          data.hasBotToken
            ? "Đã lưu. Để trống nếu không đổi"
            : "Dán token lấy từ Chatwoot"
        }
        value={draft.botToken ?? ""}
        onChange={(e) =>
          setDraft({ ...draft, botToken: e.target.value || undefined })
        }
      />
      <div className="text-sm text-text">
        <p className="font-medium">Đường dẫn webhook</p>
        <p className="mt-1 text-text-muted">
          Dán vào Agent Bot trong Chatwoot, đứng sau tên miền của API. Giữ kín
          vì có kèm khóa.
        </p>
        <AppButton
          type="button"
          variant="outline"
          className="mt-2"
          onClick={() => copy(data.webhookPath)}
        >
          Chép đường dẫn
        </AppButton>
      </div>
      <details className="rounded-md border border-border p-3">
        <summary className="cursor-pointer text-sm font-medium text-text">
          Kênh Zalo OA
        </summary>
        <div className="mt-3 space-y-4">
          <p className="text-sm text-text-muted">
            Cần OA đã xác thực và hộp thư kiểu API trong Chatwoot.
          </p>
          <FormInput
            label="App ID"
            inputMode="numeric"
            value={draft.zaloAppId ?? data.zaloAppId}
            onChange={(e) =>
              setDraft({ ...draft, zaloAppId: e.target.value.trim() })
            }
          />
          {secret("zaloAppSecret", "Khóa ứng dụng", data.hasZaloAppSecret)}
          {secret("zaloOaSecret", "OA secret key", data.hasZaloOaSecret)}
          {secret(
            "zaloRefreshToken",
            "Refresh token",
            data.hasZaloRefreshToken,
          )}
          <FormInput
            label="Inbox Identifier của hộp thư Zalo"
            value={draft.zaloInbox ?? data.zaloInbox}
            onChange={(e) =>
              setDraft({ ...draft, zaloInbox: e.target.value.trim() })
            }
          />
          <div className="flex flex-wrap gap-2">
            <AppButton
              type="button"
              variant="outline"
              onClick={() => copy(data.zaloWebhookPath)}
            >
              Chép đường dẫn khai với Zalo
            </AppButton>
            <AppButton
              type="button"
              variant="outline"
              onClick={() => copy(data.zaloOutboundPath)}
            >
              Chép đường dẫn trả lời ra Zalo
            </AppButton>
          </div>
        </div>
      </details>
      <div className="flex justify-end">
        <AppButton
          type="button"
          disabled={!Object.keys(draft).length}
          isLoading={save.isPending}
          onClick={onSave}
        >
          Lưu chatbot
        </AppButton>
      </div>

      <div className="space-y-3 border-t border-border pt-4">
        <p className="text-sm font-medium text-text">
          Hỏi thử (dùng giọng điệu đã lưu)
        </p>
        <ul aria-live="polite" className="space-y-2">
          {history.map((turn, i) => (
            <li
              key={i}
              className={`whitespace-pre-wrap rounded-md border border-border p-3 text-sm text-text ${
                turn.role === "user" ? "ml-8" : "mr-8"
              }`}
            >
              {turn.text}
            </li>
          ))}
        </ul>
        <FormInput
          label="Câu hỏi của khách"
          maxLength={1000}
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              onAsk();
            }
          }}
        />
        <AppButton
          type="button"
          variant="outline"
          isLoading={ask.isPending}
          onClick={onAsk}
        >
          Gửi thử
        </AppButton>
      </div>
    </section>
  );
}
