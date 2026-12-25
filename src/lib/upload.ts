/**
 * Client-side upload helpers.
 *
 * Small files (< 4 MB): go through BFF proxy `/api/upload/*` → NestJS → ImageKit.
 * Large files (≥ 4 MB): bypass Vercel's 4.5 MB limit by uploading directly
 * to the backend API with a Bearer token.
 *
 * Usage:
 *   const result = await uploadImage(file, "slide");
 *   // result.url → "https://ik.imagekit.io/..."
 *   // result.fileId → "abc123" (for later deletion)
 */

import axios from "axios";
import { ApiError } from "./api-client";

// ─── Types ───────────────────────────────────────────────────

/** Upload result returned by NestJS upload endpoints */
export interface UploadResult {
  url: string;
  fileId: string;
  name: string;
  size: number;
  width?: number;
  height?: number;
  filePath: string;
}

/**
 * Upload folder type — maps to NestJS upload endpoints.
 * - "image" → POST /upload/image (general)
 * - "thumbnail" → POST /upload/image/thumbnail
 * - "slide" → POST /upload/image/slide
 * - "slide-detail-blog" → POST /upload/image/slide-detail-blog
 * - "partner" → POST /upload/image/partner
 * - "project" → POST /upload/image/project
 * - "article" → POST /upload/image/article (under vdcd/articles/<slug>)
 * - "about-us" → POST /upload/image/about-us (under /vdcd/about-us)
 */
export type UploadFolder =
  | "image"
  | "thumbnail"
  | "slide"
  | "slide-detail-blog"
  | "partner"
  | "project"
  | "article"
  | "program"
  | "solution"
  | "about-us";

/** Options for uploading an image */
export interface UploadImageOptions {
  /**
   * Optional subfolder name under the main folder (e.g. "bai-viet", "so-hoa-du-lieu").
   * Supported by "slide", "slide-detail-blog", "article", "program", "solution", and "about-us" endpoints.
   */
  subfolder?: string;
  /**
   * Optional article, program, or solution slug.
   * Supported by "article", "program", and "solution" endpoints.
   */
  slug?: string;
  /**
   * Optional program, article, or solution title to be slugified if slug is not provided.
   */
  title?: string;
  /**
   * Optional temporary stable folder key before slug exists (e.g. "project-a8f31c").
   */
  tempFolderKey?: string;
  /** Chỉ dùng cho clip: % đã gửi lên; 100 nghĩa là máy chủ đang nén */
  onProgress?: (percent: number) => void;
}

// ─── Utilities ───────────────────────────────────────────────

/**
 * Converts Vietnamese text to a URL and folder safe slug.
 * Removes diacritics, spaces to hyphens, and removes non-alphanumeric chars.
 * Example: "Số hoá dữ liệu đất đai" → "so-hoa-du-lieu-dat-dai"
 */
export function slugifyVietnamese(text: string): string {
  if (!text) return "";
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // remove accents
    .replace(/[đĐ]/g, (m) => (m === "đ" ? "d" : "D"))
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-") // non-alphanumeric to hyphens
    .replace(/^-+|-+$/g, "") // trim leading/trailing hyphens
    .slice(0, 100); // keep reasonable length
}

// ─── Constants ───────────────────────────────────────────────

/** Vercel serverless body-size limit is 4.5 MB. Use direct upload for larger files. */
const DIRECT_UPLOAD_THRESHOLD = 4 * 1024 * 1024; // 4 MB (safe margin)

// ─── Upload function ─────────────────────────────────────────

/**
 * Upload an image file.
 *
 * - Files < 4 MB: go through BFF proxy (simple, no CORS needed).
 * - Files ≥ 4 MB: uploaded directly to backend API with Bearer token
 *   to bypass Vercel's 4.5 MB serverless body limit.
 *
 * @param file - The File object to upload
 * @param folder - Target folder (maps to upload endpoint)
 * @param options - Additional upload options like subfolder
 * @returns Upload result with url, fileId, etc.
 * @throws ApiError if upload fails
 */
export async function uploadImage(
  file: File,
  folder: UploadFolder = "image",
  options?: UploadImageOptions,
): Promise<UploadResult> {
  if (isVideoFile(file)) return uploadVideo(file, folder, options);

  const apiPath =
    folder === "image" ? "/upload/image" : `/upload/image/${folder}`;

  const formData = new FormData();
  formData.append("file", file);

  const subfolder = options?.subfolder?.trim();
  const slug =
    options?.slug?.trim() ||
    (folder === "article" ||
    folder === "program" ||
    folder === "solution" ||
    folder === "project"
      ? subfolder
      : undefined);
  const title = options?.title?.trim();
  const tempFolderKey = options?.tempFolderKey?.trim();
  if (subfolder) {
    formData.append("subfolder", subfolder);
  }
  if (slug) {
    formData.append("slug", slug);
  }
  if (title) {
    formData.append("title", title);
  }
  if (tempFolderKey) {
    formData.append("tempFolderKey", tempFolderKey);
  }

  const params: Record<string, string> = {};
  if (subfolder) params.subfolder = subfolder;
  if (slug) params.slug = slug;
  if (title) params.title = title;
  if (tempFolderKey) params.tempFolderKey = tempFolderKey;
  const queryParams = Object.keys(params).length > 0 ? params : undefined;

  try {
    // Large files → direct to backend API (bypass Vercel 4.5 MB limit)
    if (file.size >= DIRECT_UPLOAD_THRESHOLD) {
      return await uploadDirect(apiPath, formData, queryParams);
    }

    // Small files → through BFF proxy (do NOT set Content-Type header so browser/axios sets multipart boundary)
    let res;
    try {
      res = await axios.post(`/api${apiPath}`, formData, {
        params: queryParams,
      });
    } catch (postErr) {
      if (axios.isAxiosError(postErr) && postErr.response?.status === 401) {
        const refreshed = await tryRefreshAuth();
        if (refreshed) {
          res = await axios.post(`/api${apiPath}`, formData, {
            params: queryParams,
          });
        } else {
          throw postErr;
        }
      } else {
        throw postErr;
      }
    }

    // NestJS wraps in { statusCode, data }
    return res.data?.data ?? res.data;
  } catch (err) {
    if (axios.isAxiosError(err) && err.response) {
      const body = err.response.data as {
        message?: string | string[];
        statusCode?: number;
      };
      const msg =
        typeof body?.message === "string"
          ? body.message
          : Array.isArray(body?.message)
            ? body.message.join(", ")
            : "Upload thất bại";
      throw new ApiError(err.response.status, msg, body);
    }
    throw err;
  }
}

/** Helper to attempt auth refresh if access token expired */
async function tryRefreshAuth(): Promise<boolean> {
  try {
    const res = await axios.post("/api/auth/refresh");
    return res.status === 200;
  } catch {
    return false;
  }
}

// ─── Direct upload (bypass Vercel) ───────────────────────────

/**
 * Upload directly to the backend API using a Bearer token.
 * 1. GET /api/upload/token → retrieves access token from HttpOnly cookie via BFF
 * 2. POST directly to backend API with Authorization: Bearer header
 */
async function uploadDirect<T = UploadResult>(
  apiPath: string,
  formData: FormData,
  params?: Record<string, string>,
  onProgress?: (percent: number) => void,
): Promise<T> {
  // Step 1: Get access token from BFF (tiny JSON response, no body limit issue)
  let tokenRes;
  try {
    tokenRes = await axios.get("/api/upload/token");
  } catch (err) {
    if (axios.isAxiosError(err) && err.response?.status === 401) {
      await tryRefreshAuth();
      tokenRes = await axios.get("/api/upload/token");
    } else {
      throw err;
    }
  }
  const token = tokenRes?.data?.token;
  if (!token) {
    throw new ApiError(401, "Không thể lấy token upload. Vui lòng đăng nhập lại.");
  }

  // Step 2: Build direct backend URL
  // Use window.location.origin to determine the API URL pattern
  // Production: admin.domain → api.domain
  // Local: same origin (falls back to BFF which won't happen for large files in dev)
  const backendUrl = getBackendApiUrl();
  const url = new URL(`${backendUrl}/api/v1${apiPath}`);
  if (params) {
    Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
  }

  // Step 3: Upload directly with Bearer token (no manual Content-Type to preserve boundary)
  const res = await axios.post(url.toString(), formData, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
    onUploadProgress: onProgress
      ? (e) => onProgress(e.total ? Math.round((e.loaded / e.total) * 100) : 0)
      : undefined,
  });

  return res.data?.data ?? res.data;
}

/**
 * Determines the backend API URL based on the current origin.
 * - Production: replaces "admin." with "api." in the hostname
 * - Local dev: uses the same origin (backend runs on localhost:3001)
 */
function getBackendApiUrl(): string {
  if (typeof window === "undefined") return "";

  const origin = window.location.origin;

  // Local development
  if (origin.includes("localhost") || origin.includes("127.0.0.1")) {
    return "http://localhost:3001";
  }

  // Production: admin.doimoisangtaogialai.vn → api.doimoisangtaogialai.vn
  try {
    const url = new URL(origin);
    url.hostname = url.hostname.replace(/^admin\./, "api.");
    return url.origin;
  } catch {
    return origin;
  }
}

// ─── Validation helpers ──────────────────────────────────────

/** Max image file size: 10MB (matches BE validation) */
export const IMAGE_MAX_SIZE = 10 * 1024 * 1024;

/** Allowed image MIME types (matches BE validation) */
export const ALLOWED_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
] as const;

/**
 * Validate a file before uploading — checks type and size.
 * Returns an error message string if invalid, or null if valid.
 */
export function validateImageFile(file: File): string | null {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type as (typeof ALLOWED_IMAGE_TYPES)[number])) {
    return "Chỉ chấp nhận file ảnh JPG, PNG, WebP, GIF";
  }
  if (file.size > IMAGE_MAX_SIZE) {
    return `File không được vượt quá 10MB. Hiện tại: ${(file.size / 1024 / 1024).toFixed(2)}MB`;
  }
  return null;
}

// ─── ImageKit Deletion helper ────────────────────────────────

/**
 * Delete an uploaded file from ImageKit by its unique file ID.
 * Request goes through the BFF proxy: DELETE /api/upload/:fileId -> NestJS DELETE /upload/:fileId.
 *
 * @param fileId - ImageKit file ID
 * @throws ApiError if deletion fails
 */
export async function deleteUploadedImage(fileId: string): Promise<void> {
  if (!fileId || typeof fileId !== "string" || !fileId.trim()) return;

  try {
    try {
      await axios.delete(`/api/upload/${encodeURIComponent(fileId.trim())}`);
    } catch (delErr) {
      if (axios.isAxiosError(delErr) && delErr.response?.status === 401) {
        const refreshed = await tryRefreshAuth();
        if (refreshed) {
          await axios.delete(`/api/upload/${encodeURIComponent(fileId.trim())}`);
          return;
        }
      }
      throw delErr;
    }
  } catch (err) {
    if (axios.isAxiosError(err) && err.response) {
      const body = err.response.data as {
        message?: string | string[];
        statusCode?: number;
      };
      const msg =
        typeof body?.message === "string"
          ? body.message
          : Array.isArray(body?.message)
            ? body.message.join(", ")
            : "Xóa ảnh thất bại";
      throw new ApiError(err.response.status, msg, body);
    }
    throw err;
  }
}

// ─── Video ───────────────────────────────────────────────────

/** Khớp giới hạn ở backend (VIDEO_MAX_SIZE) */
export const VIDEO_MAX_SIZE = 200 * 1024 * 1024;

/** Giá trị `accept` cho ô nhận cả ảnh lẫn clip */
export const MEDIA_ACCEPT =
  "image/jpeg,image/png,image/webp,image/gif,video/mp4,video/quicktime,video/webm,video/x-matroska,video/x-msvideo";

const VIDEO_POLL_MS = 3000;
const VIDEO_WAIT_MS = 60 * 60 * 1000;

const VIDEO_ROOTS: Record<UploadFolder, string> = {
  image: "images",
  thumbnail: "images",
  partner: "images",
  slide: "slides",
  "slide-detail-blog": "slides/detail-blogs",
  project: "projects",
  article: "articles",
  program: "programs",
  solution: "solutions",
  "about-us": "about-us",
};

export function isVideoFile(file: File): boolean {
  if (file.type.startsWith("video/")) return true;
  // Một số máy không nhận ra MOV/MKV/AVI nên để trống loại tệp; backend vẫn kiểm bằng ffprobe
  return (
    (!file.type || file.type === "application/octet-stream") &&
    /\.(mp4|mov|webm|mkv|avi)$/i.test(file.name)
  );
}

/** Như validateImageFile nhưng cho phép thêm clip */
export function validateMediaFile(file: File): string | null {
  if (!isVideoFile(file)) return validateImageFile(file);
  if (file.size > VIDEO_MAX_SIZE) {
    return `Clip không được vượt quá 200MB. Hiện tại: ${(file.size / 1024 / 1024).toFixed(0)}MB`;
  }
  return null;
}

interface VideoJob {
  id: string;
  status: "processing" | "done" | "error";
  result?: UploadResult;
  error?: string;
}

/** Gửi clip lên backend rồi chờ nén WebM xong */
async function uploadVideo(
  file: File,
  folder: UploadFolder,
  options?: UploadImageOptions,
): Promise<UploadResult> {
  const sub =
    options?.slug?.trim() ||
    options?.subfolder?.trim() ||
    options?.tempFolderKey?.trim();
  const target = [VIDEO_ROOTS[folder], sub].filter(Boolean).join("/");

  const formData = new FormData();
  formData.append("file", file);

  try {
    // Gửi thẳng tới backend vì clip vượt giới hạn body của BFF
    let job = await uploadDirect<VideoJob>(
      "/upload/video",
      formData,
      { folder: target },
      options?.onProgress,
    );
    options?.onProgress?.(100);

    const deadline = Date.now() + VIDEO_WAIT_MS;
    while (job.status === "processing") {
      if (Date.now() > deadline) {
        throw new ApiError(504, "Xử lý clip quá lâu, vui lòng thử lại");
      }
      await new Promise((resolve) => setTimeout(resolve, VIDEO_POLL_MS));
      const url = `/api/upload/video/jobs/${encodeURIComponent(job.id)}`;
      let res;
      try {
        res = await axios.get(url);
      } catch (err) {
        if (
          !axios.isAxiosError(err) ||
          err.response?.status !== 401 ||
          !(await tryRefreshAuth())
        ) {
          throw err;
        }
        res = await axios.get(url);
      }
      job = res.data?.data ?? res.data;
    }

    if (job.status === "error" || !job.result) {
      throw new ApiError(500, job.error || "Xử lý clip thất bại");
    }
    return job.result;
  } catch (err) {
    if (axios.isAxiosError(err) && err.response) {
      const body = err.response.data as { message?: string | string[] };
      const msg = Array.isArray(body?.message)
        ? body.message.join(", ")
        : body?.message || "Upload clip thất bại";
      throw new ApiError(err.response.status, msg, body);
    }
    throw err;
  }
}
