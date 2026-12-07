import { apiRequest, resolveMediaUrl } from "@/lib/api";
import type { A4Attachment, A4FormStatus } from "./types";

const IMAGE_MIME_TYPES = ["image/jpeg", "image/jpg", "image/png", "image/webp", "image/gif"];
const VIDEO_MIME_TYPES = ["video/mp4", "video/webm", "video/quicktime"];
const DOCUMENT_MIME_TYPES = [
  ...IMAGE_MIME_TYPES,
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "text/plain",
];

export function generateClientReferenceNumber(prefix = "FRM"): string {
  const cleanPrefix = prefix.replace(/[^a-zA-Z0-9]/g, "").toUpperCase().slice(0, 4) || "FRM";
  const year = new Date().getFullYear();
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 6; i += 1) {
    code += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return `PTRP-${cleanPrefix}-${year}-${code}`;
}

export function validateA4UploadFile(
  file: File,
  options: { imagesOnly?: boolean; allowVideo?: boolean; maxMb?: number } = {},
): string | null {
  const maxMb = options.maxMb ?? 8;
  const maxBytes = maxMb * 1024 * 1024;
  const allowed = options.imagesOnly
    ? IMAGE_MIME_TYPES
    : options.allowVideo
      ? [...DOCUMENT_MIME_TYPES, ...VIDEO_MIME_TYPES]
      : DOCUMENT_MIME_TYPES;

  if (!allowed.includes(file.type)) {
    return options.imagesOnly
      ? "Please select a JPG, PNG, WebP, or GIF image."
      : options.allowVideo
        ? "Unsupported file format. Upload PDF, DOCX, JPG, PNG, MP4, or WebM."
        : "Unsupported file format. Upload JPG, PNG, WebP, PDF, DOCX, or TXT.";
  }
  if (file.size <= 0) {
    return "The selected file appears to be empty.";
  }
  if (file.size > maxBytes) {
    return `File size must be ${maxMb} MB or smaller.`;
  }
  return null;
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 1024) return `${Math.max(0, Math.round(bytes || 0))} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function fileToBase64Payload(file: File): Promise<{
  filename: string;
  mimeType: string;
  size: number;
  base64: string;
  dataUrl: string;
}> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Unable to read the selected file."));
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      const commaIndex = dataUrl.indexOf(",");
      if (commaIndex === -1) {
        reject(new Error("Invalid file encoding."));
        return;
      }
      resolve({
        filename: file.name,
        mimeType: file.type === "image/jpg" ? "image/jpeg" : file.type,
        size: file.size,
        base64: dataUrl.slice(commaIndex + 1),
        dataUrl,
      });
    };
    reader.readAsDataURL(file);
  });
}

export function dataUrlToBase64Payload(
  dataUrl: string,
  filename = "signature.png",
): { filename: string; mimeType: string; size: number; base64: string } {
  const [header, base64] = dataUrl.split(",");
  const mimeMatch = header?.match(/^data:([^;]+);base64$/i);
  const mimeType = mimeMatch?.[1] || "image/png";
  const binary = atob(base64 || "");
  return {
    filename,
    mimeType,
    size: binary.length,
    base64: base64 || "",
  };
}

export async function uploadA4Attachment(
  file: File,
  formType: string,
  fieldName: string,
): Promise<A4Attachment> {
  const payload = await fileToBase64Payload(file);
  try {
    const uploaded = await apiRequest<{
      id: number;
      formType: string;
      fieldName: string;
      originalFilename: string;
      url: string;
      mimeType: string;
      size: number;
    }>("forms/upload", {
      method: "POST",
      body: {
        filename: payload.filename,
        mimeType: payload.mimeType,
        size: payload.size,
        base64: payload.base64,
        formType,
        fieldName,
      },
    });
    return {
      ...uploaded,
      previewDataUrl: payload.mimeType.startsWith("image/") ? payload.dataUrl : undefined,
    };
  } catch (err: any) {
    // Allow static/offline preview if API endpoint is unavailable (status 0 or 404 on static build)
    if (err?.status === 0 || err?.status === 404) {
      return {
        fieldName,
        originalFilename: payload.filename,
        url: payload.mimeType.startsWith("image/") ? payload.dataUrl : `local:${payload.filename}`,
        mimeType: payload.mimeType,
        size: payload.size,
        previewDataUrl: payload.mimeType.startsWith("image/") ? payload.dataUrl : undefined,
        isLocalOnly: true,
      };
    }
    throw err;
  }
}

export async function uploadA4SignatureDataUrl(
  dataUrl: string,
  formType: string,
): Promise<A4Attachment> {
  const payload = dataUrlToBase64Payload(dataUrl, `signature-${Date.now()}.png`);
  try {
    const uploaded = await apiRequest<{
      id: number;
      formType: string;
      fieldName: string;
      originalFilename: string;
      url: string;
      mimeType: string;
      size: number;
    }>("forms/upload", {
      method: "POST",
      body: {
        filename: payload.filename,
        mimeType: payload.mimeType,
        size: payload.size,
        base64: payload.base64,
        formType,
        fieldName: "signature",
      },
    });
    return { ...uploaded, previewDataUrl: dataUrl };
  } catch (err: any) {
    if (err?.status === 0 || err?.status === 404) {
      return {
        fieldName: "signature",
        originalFilename: payload.filename,
        url: dataUrl,
        mimeType: payload.mimeType,
        size: payload.size,
        previewDataUrl: dataUrl,
        isLocalOnly: true,
      };
    }
    throw err;
  }
}

export function getA4StatusMeta(status: A4FormStatus): {
  label: string;
  badgeClass: string;
  rgb: [number, number, number];
} {
  switch (status) {
    case "submitted":
      return {
        label: "SUBMITTED",
        badgeClass: "border-sky-200 bg-sky-50 text-sky-800",
        rgb: [2, 132, 199],
      };
    case "under_review":
      return {
        label: "UNDER REVIEW",
        badgeClass: "border-amber-200 bg-amber-50 text-amber-800",
        rgb: [217, 119, 6],
      };
    case "approved":
      return {
        label: "APPROVED",
        badgeClass: "border-emerald-200 bg-emerald-50 text-emerald-800",
        rgb: [5, 150, 105],
      };
    case "rejected":
      return {
        label: "REJECTED",
        badgeClass: "border-rose-200 bg-rose-50 text-rose-800",
        rgb: [225, 29, 72],
      };
    case "draft":
    default:
      return {
        label: "DRAFT COPY",
        badgeClass: "border-slate-300 bg-slate-100 text-slate-700",
        rgb: [71, 85, 105],
      };
  }
}

export function getA4AttachmentPreviewSrc(att: A4Attachment): string | null {
  if (att.previewDataUrl) return att.previewDataUrl;
  if (att.url.startsWith("data:")) return att.url;
  if (att.url.startsWith("local:")) return null;
  return resolveMediaUrl(att.url);
}

export function saveLocalDraft(key: string, data: unknown): void {
  try {
    localStorage.setItem(`ptrp:a4draft:${key}`, JSON.stringify(data));
  } catch {
    // ignore quota errors
  }
}

export function loadLocalDraft<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(`ptrp:a4draft:${key}`);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function clearLocalDraft(key: string): void {
  try {
    localStorage.removeItem(`ptrp:a4draft:${key}`);
  } catch {
    // ignore storage errors
  }
}
