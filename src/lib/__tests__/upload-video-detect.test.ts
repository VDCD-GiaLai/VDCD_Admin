import { describe, expect, it } from "vitest";
import { isVideoFile } from "../upload";

const file = (name: string, type: string) => new File(["x"], name, { type });

describe("isVideoFile", () => {
  it("nhận clip cả khi trình duyệt không biết loại tệp", () => {
    expect(isVideoFile(file("a.mp4", "video/mp4"))).toBe(true);
    expect(isVideoFile(file("a.MOV", ""))).toBe(true);
    expect(isVideoFile(file("a.mkv", "application/octet-stream"))).toBe(true);
  });

  it("không coi tệp khác là clip", () => {
    expect(isVideoFile(file("a.png", "image/png"))).toBe(false);
    expect(isVideoFile(file("a.pdf", ""))).toBe(false);
  });
});
