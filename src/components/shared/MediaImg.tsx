/* eslint-disable @next/next/no-img-element */
import type { ImgHTMLAttributes } from "react";
import { isVideoUrl } from "@/lib/media";

/** <img> biết phát clip: URL là video thì render <video> */
export function MediaImg({
  src,
  alt,
  ...rest
}: ImgHTMLAttributes<HTMLImageElement>) {
  if (typeof src === "string" && isVideoUrl(src)) {
    const { className, style, onClick, title } = rest;
    return (
      <video
        src={src}
        aria-label={alt}
        title={title}
        className={className}
        style={style}
        onClick={onClick as React.MouseEventHandler | undefined}
        controls
        muted
        playsInline
        preload="metadata"
      />
    );
  }
  return <img src={src} alt={alt} {...rest} />;
}
