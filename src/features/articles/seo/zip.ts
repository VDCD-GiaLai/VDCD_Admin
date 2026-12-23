/** Đọc file .html từ máy người dùng, kể cả nằm trong .zip (dùng DecompressionStream có sẵn). */
export interface HtmlFile {
  name: string;
  html: string;
}

const baseName = (path: string) => path.split("/").pop() ?? path;
const isArticle = (path: string) =>
  /\.html?$/i.test(path) && !path.includes("__MACOSX") && !/^(\.|00-)/.test(baseName(path));

async function inflate(data: Uint8Array<ArrayBuffer>): Promise<string> {
  const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return new Response(stream).text();
}

export async function readZip(buffer: ArrayBuffer): Promise<HtmlFile[]> {
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);
  const utf8 = new TextDecoder();
  // Bản ghi cuối (EOCD) nằm ở đuôi file, sau nó chỉ còn chú thích tối đa 64KB
  let end = bytes.length - 22;
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new Error("File zip hỏng");

  const files: HtmlFile[] = [];
  let p = view.getUint32(end + 16, true);
  for (let i = 0; i < view.getUint16(end + 10, true); i++) {
    const method = view.getUint16(p + 10, true);
    const compressed = view.getUint32(p + 20, true);
    const nameLength = view.getUint16(p + 28, true);
    const local = view.getUint32(p + 42, true);
    const path = utf8.decode(bytes.subarray(p + 46, p + 46 + nameLength));
    p += 46 + nameLength + view.getUint16(p + 30, true) + view.getUint16(p + 32, true);
    if (!isArticle(path)) continue;
    const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
    const data = bytes.slice(start, start + compressed);
    files.push({ name: baseName(path), html: method === 0 ? utf8.decode(data) : await inflate(data) });
  }
  return files;
}

export async function readHtmlFiles(list: File[]): Promise<HtmlFile[]> {
  const files: HtmlFile[] = [];
  for (const file of list) {
    if (/\.zip$/i.test(file.name)) files.push(...(await readZip(await file.arrayBuffer())));
    else if (isArticle(file.name)) files.push({ name: file.name, html: await file.text() });
  }
  return files.sort((a, b) => a.name.localeCompare(b.name));
}

/** Chia lô để mỗi lần gửi nằm dưới giới hạn 100KB của API */
export function batches(files: HtmlFile[], limit = 80_000): HtmlFile[][] {
  const encoder = new TextEncoder();
  const out: HtmlFile[][] = [];
  let size = limit;
  for (const file of files) {
    const next = encoder.encode(JSON.stringify(file)).length;
    if (size + next > limit || out[out.length - 1].length >= 50) {
      out.push([]);
      size = 0;
    }
    out[out.length - 1].push(file);
    size += next;
  }
  return out;
}
