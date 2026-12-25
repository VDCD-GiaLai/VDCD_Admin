// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { TableBlockItem } from "../blocks/TableBlockItem";
import { createTableBlock } from "../model/block-factory";

function Harness() {
  const [block, setBlock] = useState(createTableBlock());
  return <TableBlockItem block={block} onChange={setBlock} />;
}

const size = () => {
  const rows = document.querySelectorAll("tr");
  return `${rows.length}x${rows[0].children.length}`;
};
const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

describe("TableBlockItem", () => {
  afterEach(cleanup);

  it("adds and removes rows and columns", () => {
    render(<Harness />);
    expect(size()).toBe("3x3");
    click("+ Hàng");
    click("+ Cột");
    expect(size()).toBe("4x4");
    click("Xóa hàng");
    click("Xóa cột");
    expect(size()).toBe("3x3");
  });

  it("removes the row of the focused cell", () => {
    render(<Harness />);
    const cell = screen.getByRole("textbox", { name: "Dòng 2, cột 1" });
    fireEvent.focus(cell);
    cell.innerHTML = "giữ";
    fireEvent.input(cell);
    fireEvent.focus(screen.getByRole("textbox", { name: "Dòng 1, cột 1" }));
    click("Xóa hàng");
    expect(screen.getByRole("textbox", { name: "Dòng 1, cột 1" }).innerHTML).toBe("giữ");
  });

  it("toggles the header row", () => {
    render(<Harness />);
    click("Tắt hàng tiêu đề");
    expect(screen.getByRole("button", { name: "Bật hàng tiêu đề" })).toBeTruthy();
  });
});
