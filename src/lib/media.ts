/** Clip và ảnh dùng chung trường URL, phân biệt bằng đuôi file */
export function isVideoUrl(url?: string | null): boolean {
  return !!url && /\.(webm|mp4)(?=$|[?#])/i.test(url);
}
