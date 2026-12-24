import React from "react";
import type { WidgetBlock } from "../../model/document.types";
import "../widget-block.css";

/** Độ sáng tương đối của mã #rrggbb, dùng để chọn chữ trắng hay chữ tối. */
function isDarkHex(hex: string): boolean {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 0.2;
}

/** Cùng markup với website; không gắn link để bấm trong trình soạn không rời trang. */
export function WidgetBlockRenderer({ block }: { block: WidgetBlock }) {
  const custom = block.background.startsWith("#");
  const plain = block.background === "white" || block.background === "none";
  const center = block.align === "center";
  const style = {
    "--rest": Math.max(block.items.length - 1, 1),
    ...(custom ? { "--bg": block.background } : {}),
  } as React.CSSProperties;

  return (
    <section
      className="vw"
      style={style}
      data-variant={block.variant}
      data-surface={custom ? "custom" : plain ? block.background : block.tone}
      data-color={custom || plain ? undefined : block.background}
      data-ink={custom ? (isDarkHex(block.background) ? "white" : "dark") : undefined}
      data-accent={block.accent}
      data-radius={block.radius}
      data-images={block.showImage ? "on" : "off"}
      // Canh trái: ít mục hơn số cột thì các mục giãn ra lấp đầy hàng.
      data-columns={center ? block.columns : Math.min(block.columns, block.items.length)}
      data-count={block.items.length}
      data-align={center ? "center" : "left"}
    >
      {(block.kicker || block.title) && (
        <div className="vw-head">
          {block.kicker && <p className="vw-kicker">{block.kicker}</p>}
          {block.title && <h3 className="vw-title">{block.title}</h3>}
        </div>
      )}
      <div className="vw-items">
        {block.items.map((item, index) => (
          <div key={item.id} className="vw-item">
            <span className="vw-num">{index + 1}</span>
            <span className="vw-thumb">
              {item.imageUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={item.imageUrl} alt="" />
              )}
            </span>
            <span className="vw-body">
              <span className="vw-t">{item.title || "Tiêu đề mục"}</span>
              {item.description && <span className="vw-d">{item.description}</span>}
              <span className="vw-go">Xem chi tiết →</span>
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}
