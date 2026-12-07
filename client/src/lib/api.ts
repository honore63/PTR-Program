import { useQuery } from "@tanstack/react-query";

export class ApiError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message);
    this.name = "ApiError";
  }
}

export const queryKeys = {
  authMe: ["api", "auth", "me"] as const,
  adminOverview: ["api", "admin", "overview"] as const,
  adminDashboardCharts: ["api", "admin", "dashboard-charts"] as const,
  adminRecentUpdates: ["api", "admin", "recent-updates"] as const,
  adminCohorts: ["api", "admin", "cohorts"] as const,
  publicCohorts: ["api", "cohorts"] as const,
  adminStakeholderCategories: ["api", "admin", "stakeholder-categories"] as const,
  adminStakeholders: ["api", "admin", "stakeholders"] as const,
  publicStakeholders: ["api", "stakeholders"] as const,
  adminMentorships: ["api", "admin", "mentorships"] as const,
  adminContent: ["api", "admin", "content"] as const,
  adminMedia: ["api", "admin", "media"] as const,
  adminUsers: ["api", "admin", "users"] as const,
  adminSchools: ["api", "admin", "schools"] as const,
  adminTeachers: ["api", "admin", "teachers"] as const,
  adminAlumni: ["api", "admin", "alumni"] as const,
  adminNews: ["api", "admin", "news"] as const,
  adminGallery: ["api", "admin", "gallery"] as const,
  adminPractices: ["api", "admin", "best-practices"] as const,
  adminPartners: ["api", "admin", "partners"] as const,
  publicPartners: ["api", "partners"] as const,
  adminResources: ["api", "admin", "resources"] as const,
  publicResources: ["api", "resources"] as const,
  adminImpact: ["api", "admin", "impact"] as const,
  publicImpact: ["api", "impact"] as const,
  adminGalleryAlbums: ["api", "admin", "gallery-albums"] as const,
  publicGalleryAlbums: ["api", "gallery-albums"] as const,
  adminCoordinators: ["api", "admin", "coordinators"] as const,
  adminMentors: ["api", "admin", "mentors"] as const,
  publicCoordinators: ["api", "coordinators"] as const,
  publicMentors: ["api", "mentors"] as const,
  adminResidentApplications: ["api", "admin", "resident-applications"] as const,
  adminResidentApplication: (id: number) => ["api", "admin", "resident-applications", id] as const,
  adminPracticeComments: ["api", "admin", "best-practices", "comments"] as const,
  residentPortalStatus: ["api", "resident-portal", "access-status"] as const,
  residentPortalDashboard: ["api", "resident-portal", "dashboard"] as const,
  residentPortalProfile: ["api", "resident-portal", "profile"] as const,
  residentPortalPractices: ["api", "resident-portal", "best-practices"] as const,
  residentPortalNotifications: ["api", "resident-portal", "notifications"] as const,
  publicBestPractices: ["api", "public", "best-practices"] as const,
  publicBestPractice: (id: number) => ["api", "public", "best-practices", id] as const,
  publicContent: (slug: string) => ["api", "content", slug] as const,
  publicPageBanner: (slug: string) => ["api", "banners", slug] as const,
  adminPageBanners: ["api", "admin", "banners"] as const,
  adminSlides: ["api", "admin", "slides"] as const,
  adminAppearance: ["api", "admin", "appearance"] as const,
  publicSchools: ["api", "schools"] as const,
  publicNews: ["api", "news"] as const,
  publicGallery: ["api", "gallery"] as const,
  publicAlumni: ["api", "alumni"] as const,
  publicPractices: ["api", "best-practices"] as const,
  publicSettings: ["api", "settings"] as const,
  publicNavigation: ["api", "navigation"] as const,
  adminNavigation: ["api", "admin", "navigation"] as const,
  adminSettings: ["api", "admin", "settings"] as const,
  socialPlatforms: ["api", "social", "platforms"] as const,
  socialPosts: ["api", "social", "posts"] as const,
  adminSocialAccounts: ["api", "admin", "social", "accounts"] as const,
  adminSocialPosts: ["api", "admin", "social", "posts"] as const,
  adminSocialSyncLogs: ["api", "admin", "social", "sync-logs"] as const,
  adminResidentTeachers: ["api", "admin", "resident-teachers"] as const,
  adminResidentBestPractices: ["api", "admin", "resident-best-practices"] as const,
  publicResidentTeachers: ["api", "resident-teachers"] as const,
  publicResidentTeacher: ["api", "resident-teacher"] as const,
  publicResidentBestPractices: ["api", "resident-best-practices"] as const,
  adminUserStats: ["api", "admin", "user-stats"] as const,
  adminActivityLogs: ["api", "admin", "activity-logs"] as const,
  adminNotifications: ["api", "admin", "notifications"] as const,
  adminContactMessages: ["api", "admin", "contact-messages"] as const,
  adminEmailOverview: ["api", "admin", "email", "overview"] as const,
  adminAnalytics: ["api", "admin", "analytics"] as const,
  myFormSubmissions: ["api", "forms", "my-submissions"] as const,
  adminFormSubmissions: ["api", "admin", "form-submissions"] as const,
  adminFormSubmission: (id: number) => ["api", "admin", "form-submissions", id] as const,
};

function getApiBaseUrl(): string {
  const envApiBaseUrl = import.meta.env.VITE_API_BASE_URL;
  return envApiBaseUrl
    ? (envApiBaseUrl.endsWith("/") ? envApiBaseUrl : `${envApiBaseUrl}/`)
    : (window.__PTRP_CONFIG__?.apiBaseUrl ?? window.__MANUS_CONFIG__?.apiBaseUrl ?? `${import.meta.env.BASE_URL}api/`);
}

export function resolveMediaUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  if (/^https?:\/\//i.test(url)) return url;
  const uploadPath = url.match(/(?:^|\/)uploads\/([^?#]*)([?#].*)?$/i);
  if (uploadPath) {
    const apiOrigin = new URL(getApiBaseUrl(), window.location.href).origin;
    return new URL(`/uploads/${uploadPath[1]}${uploadPath[2] ?? ""}`, apiOrigin).href;
  }
  return url;
}

export async function apiRequest<T>(
  path: string,
  options: Omit<RequestInit, "body"> & { body?: unknown } = {},
): Promise<T> {
  const { body, headers, ...requestOptions } = options;
  const isFormData = typeof FormData !== "undefined" && body instanceof FormData;
  const apiBaseUrl = getApiBaseUrl();
  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl}${path}`, {
      ...requestOptions,
      credentials: "include",
      headers: {
        ...(body !== undefined && !isFormData ? { "Content-Type": "application/json" } : {}),
        ...headers,
      },
      body: body === undefined ? undefined : isFormData || typeof body === "string" ? body : JSON.stringify(body),
    });
  } catch {
    throw new ApiError("PTRP services are temporarily unreachable. Please try again later.", 0);
  }
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status >= 500) {
      throw new ApiError(
        response.status === 503
          ? "PTRP services are temporarily unavailable. Please try again later."
          : "The request could not be completed. Please try again later.",
        response.status,
      );
    }
    throw new ApiError(payload?.error || `Request failed (${response.status})`, response.status);
  }
  return payload as T;
}

const CACHE_PREFIX = "ptrp_cache_v1:";
const PUBLIC_CACHE_TTL_MS = 15 * 60 * 1000;

function isCacheablePublicPath(path: string): boolean {
  return (
    !path.startsWith("admin/") &&
    !path.startsWith("resident-portal/") &&
    !path.startsWith("auth/") &&
    !path.startsWith("forms/")
  );
}

function readCachedResponse<T>(path: string): { data: T; updatedAt: number } | null {
  if (typeof window === "undefined" || !isCacheablePublicPath(path)) return null;
  try {
    const raw = window.localStorage.getItem(`${CACHE_PREFIX}${path}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { data?: T; updatedAt?: number };
    if (!parsed || typeof parsed.updatedAt !== "number" || !("data" in parsed)) return null;
    if (Date.now() - parsed.updatedAt > PUBLIC_CACHE_TTL_MS) return null;
    return { data: parsed.data as T, updatedAt: parsed.updatedAt };
  } catch {
    return null;
  }
}

function writeCachedResponse<T>(path: string, data: T): void {
  if (typeof window === "undefined" || !isCacheablePublicPath(path)) return;
  try {
    window.localStorage.setItem(
      `${CACHE_PREFIX}${path}`,
      JSON.stringify({ data, updatedAt: Date.now() }),
    );
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function useApiQuery<T>(key: readonly unknown[], path: string, enabled = true) {
  const cached = isCacheablePublicPath(path) ? readCachedResponse<T>(path) : null;
  return useQuery<T>({
    queryKey: key,
    queryFn: async () => {
      const data = await apiRequest<T>(path);
      writeCachedResponse(path, data);
      return data;
    },
    initialData: cached?.data,
    initialDataUpdatedAt: cached?.updatedAt,
    staleTime: isCacheablePublicPath(path) ? 5 * 60 * 1000 : 60 * 1000,
    enabled,
  });
}