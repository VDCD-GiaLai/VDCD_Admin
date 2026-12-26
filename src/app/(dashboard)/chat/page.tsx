import { ChatbotSection } from "@/features/chatbot/ChatbotSection";

export default function ChatPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-text">Chat khách hàng</h1>
        <p className="mt-1 text-sm text-text-muted">
          Tin nhắn từ website, email, Zalo, Facebook, TikTok gom về một hộp thư.
          Ở đây cấu hình bot; đọc và trả lời khách trong hộp thư.
        </p>
      </div>
      <ChatbotSection />
    </div>
  );
}
