import { render, screen, fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ContentPickerModal, fold } from "../ContentPickerModal";

const { list } = vi.hoisted(() => ({ list: (items: unknown[]) => () => ({ data: { items }, isLoading: false }) }));
vi.mock("@/features/articles/api", () => ({
  useArticles: list([
    { id: "a1", slug: "dong-thap", title: "Đồng Tháp số", isPublished: true, category: "Sự kiện" },
    { id: "a2", slug: "nhap", title: "Bài nháp", isPublished: false },
  ]),
}));
vi.mock("@/features/solutions/api", () => ({
  useSolutions: list([{ id: "s1", slug: "uav", title: "Giải pháp UAV", isPublished: true, field: { name: "Bản đồ" } }]),
}));
vi.mock("@/features/programs/api", () => ({ usePrograms: list([]) }));
vi.mock("@/features/projects/api", () => ({ useProjects: list([]) }));
vi.mock("@/features/slide-detail-blogs/api", () => ({ useSlideDetailBlogs: list([]) }));

describe("ContentPickerModal", () => {
  it("bỏ dấu tiếng Việt khi so khớp", () => {
    expect(fold("Đồng Tháp")).toBe("dong thap");
  });

  it("tìm không dấu, ẩn bản nháp và chọn một bài", () => {
    const onConfirm = vi.fn();
    render(<ContentPickerModal publishedOnly onClose={() => {}} onConfirm={onConfirm} />);
    expect(screen.queryByText("Bài nháp")).toBeNull();
    fireEvent.change(screen.getByLabelText("Tìm theo tiêu đề"), { target: { value: "dong thap" } });
    expect(screen.queryByText("Giải pháp UAV")).toBeNull();
    fireEvent.click(screen.getByText("Đồng Tháp số"));
    expect(onConfirm).toHaveBeenCalledWith([expect.objectContaining({ id: "a1", url: "/news/dong-thap" })]);
  });

  it("lọc theo loại và trả về nhiều bài theo thứ tự đã chọn", () => {
    const onConfirm = vi.fn();
    render(<ContentPickerModal multiple onClose={() => {}} onConfirm={onConfirm} />);
    fireEvent.click(screen.getByText("Đồng Tháp số"));
    fireEvent.click(screen.getByRole("button", { name: /^Giải pháp\s*1$/ }));
    expect(screen.queryByText("Đồng Tháp số")).toBeNull();
    fireEvent.click(screen.getByText("Giải pháp UAV"));
    fireEvent.click(screen.getByText("Xác nhận"));
    expect(onConfirm.mock.calls[0][0].map((i: { id: string }) => i.id)).toEqual(["a1", "s1"]);
  });
});
