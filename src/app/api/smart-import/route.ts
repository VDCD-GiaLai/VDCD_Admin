import { NextRequest, NextResponse } from "next/server";
import { getAccessToken } from "@/lib/auth-cookies";
import { requireRole } from "@/lib/require-role";

/** Chuyển tiếp sang backend: khóa AI và prompt chỉ nằm ở server NestJS */
export async function POST(request: NextRequest) {
  const denied = await requireRole("superadmin", "editor");
  if (denied) return denied;

  const { content, mode } = await request.json().catch(() => ({}));
  const res = await fetch(`${process.env.API_BASE_URL}/admin/ai/smart-import`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${await getAccessToken()}`,
    },
    body: JSON.stringify({ content, mode }),
    cache: "no-store",
  }).catch(() => null);

  const payload = await res?.json().catch(() => null);
  if (!res?.ok) {
    const message = payload?.message;
    return NextResponse.json(
      {
        error: Array.isArray(message)
          ? message.join(", ")
          : (message ?? "Lỗi xử lý. Vui lòng thử lại."),
      },
      { status: res?.status ?? 502 },
    );
  }
  return NextResponse.json(payload.data);
}
