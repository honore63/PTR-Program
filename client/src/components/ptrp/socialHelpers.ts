export const SOCIAL_ARCHIVE_CATEGORIES = [
  "Teacher Residency Experiences",
  "Model Schools",
  "Professional Development",
  "Classroom Activities",
  "Educational Innovation",
  "Community Engagement",
  "Events and Celebrations",
  "Alumni Achievements",
  "Program Announcements",
  "Partnerships and Collaborations",
] as const;

export type SocialArchiveCategory = (typeof SOCIAL_ARCHIVE_CATEGORIES)[number];

export type SocialSourcePlatform = "facebook" | "instagram" | "youtube" | "tiktok" | "x" | "website";

export type WebsiteArchiveSection = "gallery" | "news" | "videos" | "homepage" | "impact" | "schools";

export function extractYouTubeId(url: string | null | undefined): string | null {
  if (!url) return null;
  const match = url.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/i);
  return match?.[1] ?? null;
}

export function buildYouTubeEmbedUrl(videoId: string): string {
  return `https://www.youtube.com/embed/${videoId}?rel=0`;
}

export function buildYouTubeThumbnailUrl(videoId: string): string {
  return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
}

export function detectSocialPlatform(url: string): SocialSourcePlatform {
  try {
    const host = new URL(url).hostname.toLowerCase();
    if (host.includes("youtube.com") || host.includes("youtu.be")) return "youtube";
    if (host.includes("facebook.com") || host.includes("fb.watch") || host.includes("fb.com")) return "facebook";
    if (host.includes("instagram.com")) return "instagram";
    if (host.includes("tiktok.com")) return "tiktok";
    if (host.includes("x.com") || host.includes("twitter.com")) return "x";
  } catch {
    /* ignore malformed URL fallback */
  }
  return "website";
}

export function normalizeSocialKey(
  platform?: string | null,
  postUrl?: string | null,
  platformPostId?: string | null,
): string {
  const ytId = extractYouTubeId(postUrl || platformPostId || "");
  if (ytId) return `youtube:${ytId}`;
  if (postUrl && postUrl.trim()) {
    return `${(platform || "website").toLowerCase()}:${postUrl.trim().replace(/\/+$/, "").toLowerCase()}`;
  }
  return `${(platform || "website").toLowerCase()}:${(platformPostId || "").trim().toLowerCase()}`;
}

export function mergeDeduplicatedArchive<T extends { postUrl?: string | null; platform?: string | null; platformPostId?: string | null }>(
  dbItems: T[],
  fallbackItems: T[],
): T[] {
  const seen = new Set<string>();
  const merged: T[] = [];

  for (const item of dbItems) {
    const key = normalizeSocialKey(item.platform, item.postUrl, item.platformPostId);
    if (key && !seen.has(key)) {
      seen.add(key);
      merged.push(item);
    }
  }

  for (const item of fallbackItems) {
    const key = normalizeSocialKey(item.platform, item.postUrl, item.platformPostId);
    if (!key || !seen.has(key)) {
      if (key) seen.add(key);
      merged.push(item);
    }
  }

  return merged;
}

export function formatArchiveDate(dateStr?: string | null): string {
  if (!dateStr) return "Date pending";
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" });
}
