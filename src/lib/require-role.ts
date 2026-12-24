import { NextResponse } from "next/server";
import { getAccessToken } from "@/lib/auth-cookies";
import type { AdminRole } from "@/types/auth";

/**
 * Bảo vệ route handler tự xử lý (không đi qua NestJS).
 * Hỏi backend /auth/me nên token giả, tài khoản bị khoá hoặc hạ quyền đều bị chặn.
 * Trả về null nếu được phép, ngược lại trả về response lỗi.
 */
export async function requireRole(...roles: AdminRole[]) {
  const token = await getAccessToken();
  const res = token
    ? await fetch(`${process.env.API_BASE_URL}/auth/me`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      })
    : null;

  if (!res?.ok) {
    return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  }
  const { data } = await res.json();
  if (!roles.includes(data?.role)) {
    return NextResponse.json({ error: "Bạn không có quyền thực hiện" }, { status: 403 });
  }
  return null;
}
