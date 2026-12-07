export type AdminBgEntry = {
  tab: string;
  label: string;
  group: string;
  defaultImage: string;
  overlayGradient: string;
  caption: string;
};

/**
 * Custom-generated per-page glassmorphism backgrounds in client/public/admin-bg/.
 * Administrators can override any module background via Appearance Settings (`admin.bg.<tab>`).
 */
export const ADMIN_PAGE_BACKGROUNDS: Record<string, AdminBgEntry> = {
  overview: {
    tab: "overview",
    label: "Dashboard Overview",
    group: "Core Workspace",
    defaultImage: "/admin-bg/dashboard.svg",
    overlayGradient: "linear-gradient(135deg, rgba(4,13,24,0.78) 0%, rgba(7,24,44,0.68) 55%, rgba(6,44,68,0.62) 100%)",
    caption: "Educator collaboration & programme telemetry workspace",
  },
  "teachers-hub": {
    tab: "teachers-hub",
    label: "Teachers & Residents",
    group: "People",
    defaultImage: "/admin-bg/residents.svg",
    overlayGradient: "linear-gradient(135deg, rgba(4,16,28,0.78) 0%, rgba(8,36,48,0.68) 60%, rgba(10,56,58,0.62) 100%)",
    caption: "Resident teachers & primary students in active classroom work",
  },
  "leadership-hub": {
    tab: "leadership-hub",
    label: "Leadership & Mentorship",
    group: "People",
    defaultImage: "/admin-bg/leadership.svg",
    overlayGradient: "linear-gradient(135deg, rgba(5,12,30,0.80) 0%, rgba(15,24,56,0.70) 60%, rgba(28,28,72,0.62) 100%)",
    caption: "Coordinators, mentors, stakeholders & coaching pairs",
  },
  "schools-hub": {
    tab: "schools-hub",
    label: "Schools & Cohorts",
    group: "Program",
    defaultImage: "/admin-bg/schools.svg",
    overlayGradient: "linear-gradient(135deg, rgba(4,18,22,0.80) 0%, rgba(8,40,38,0.68) 60%, rgba(6,42,64,0.62) 100%)",
    caption: "Partner model school campuses & annual residency cohorts",
  },
  "practices-hub": {
    tab: "practices-hub",
    label: "Best Practices & Impact",
    group: "Program",
    defaultImage: "/admin-bg/practices.svg",
    overlayGradient: "linear-gradient(135deg, rgba(5,15,32,0.80) 0%, rgba(10,36,64,0.68) 60%, rgba(8,52,82,0.62) 100%)",
    caption: "Innovative classroom teaching strategies & verified impact",
  },
  "website-hub": {
    tab: "website-hub",
    label: "Website & News",
    group: "Public CMS",
    defaultImage: "/admin-bg/website.svg",
    overlayGradient: "linear-gradient(135deg, rgba(5,15,32,0.80) 0%, rgba(14,34,62,0.68) 60%, rgba(6,48,78,0.62) 100%)",
    caption: "Curriculum guides, news articles, partners & public pages",
  },
  "media-hub": {
    tab: "media-hub",
    label: "Media, Gallery & Social",
    group: "Media Studio",
    defaultImage: "/admin-bg/media.svg",
    overlayGradient: "linear-gradient(135deg, rgba(7,13,30,0.80) 0%, rgba(16,26,58,0.68) 60%, rgba(8,46,74,0.62) 100%)",
    caption: "Batch photo uploads, albums, videos & social curation",
  },
  "admin-hub": {
    tab: "admin-hub",
    label: "Messages, Users & Settings",
    group: "Administration",
    defaultImage: "/admin-bg/system.svg",
    overlayGradient: "linear-gradient(135deg, rgba(4,10,22,0.84) 0%, rgba(7,20,40,0.74) 60%, rgba(8,42,64,0.64) 100%)",
    caption: "Inbox, user permissions, appearance, audit logs & settings",
  },
};

export function resolveAdminBackground(
  tab: string,
  settingsRows: Array<{ settingKey?: string; settingValue?: string }> = [],
): AdminBgEntry & { activeImage: string } {
  const entry = ADMIN_PAGE_BACKGROUNDS[tab] ?? ADMIN_PAGE_BACKGROUNDS.overview;
  const customRow = settingsRows.find((r) => r.settingKey === `admin.bg.${tab}`);
  const customUrl = customRow?.settingValue?.trim();
  return {
    ...entry,
    activeImage: customUrl || entry.defaultImage,
  };
}
