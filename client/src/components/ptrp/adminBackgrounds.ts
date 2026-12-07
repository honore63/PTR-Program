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
    overlayGradient: "linear-gradient(135deg, rgba(5,19,41,0.42) 0%, rgba(11,40,82,0.28) 55%, rgba(2,132,199,0.22) 100%)",
    caption: "Educator collaboration & programme telemetry workspace",
  },
  "teachers-hub": {
    tab: "teachers-hub",
    label: "Teachers & Residents",
    group: "People",
    defaultImage: "/admin-bg/residents.svg",
    overlayGradient: "linear-gradient(135deg, rgba(6,34,56,0.42) 0%, rgba(14,74,94,0.28) 60%, rgba(15,118,110,0.22) 100%)",
    caption: "Resident teachers & primary students in active classroom work",
  },
  "leadership-hub": {
    tab: "leadership-hub",
    label: "Leadership & Mentorship",
    group: "People",
    defaultImage: "/admin-bg/leadership.svg",
    overlayGradient: "linear-gradient(135deg, rgba(9,21,52,0.42) 0%, rgba(30,41,91,0.30) 60%, rgba(55,48,163,0.22) 100%)",
    caption: "Coordinators, mentors, stakeholders & coaching pairs",
  },
  "schools-hub": {
    tab: "schools-hub",
    label: "Schools & Cohorts",
    group: "Program",
    defaultImage: "/admin-bg/schools.svg",
    overlayGradient: "linear-gradient(135deg, rgba(6,40,34,0.42) 0%, rgba(12,74,62,0.28) 60%, rgba(2,132,199,0.22) 100%)",
    caption: "Partner model school campuses & annual residency cohorts",
  },
  "practices-hub": {
    tab: "practices-hub",
    label: "Best Practices & Impact",
    group: "Program",
    defaultImage: "/admin-bg/practices.svg",
    overlayGradient: "linear-gradient(135deg, rgba(7,30,61,0.42) 0%, rgba(15,61,104,0.28) 60%, rgba(2,132,199,0.22) 100%)",
    caption: "Innovative classroom teaching strategies & verified impact",
  },
  "website-hub": {
    tab: "website-hub",
    label: "Website & News",
    group: "Public CMS",
    defaultImage: "/admin-bg/website.svg",
    overlayGradient: "linear-gradient(135deg, rgba(9,26,54,0.42) 0%, rgba(23,58,102,0.30) 60%, rgba(3,105,161,0.22) 100%)",
    caption: "Curriculum guides, news articles, partners & public pages",
  },
  "media-hub": {
    tab: "media-hub",
    label: "Media, Gallery & Social",
    group: "Media Studio",
    defaultImage: "/admin-bg/media.svg",
    overlayGradient: "linear-gradient(135deg, rgba(12,21,50,0.42) 0%, rgba(30,42,90,0.30) 60%, rgba(2,132,199,0.22) 100%)",
    caption: "Batch photo uploads, albums, videos & social curation",
  },
  "admin-hub": {
    tab: "admin-hub",
    label: "Messages, Users & Settings",
    group: "Administration",
    defaultImage: "/admin-bg/system.svg",
    overlayGradient: "linear-gradient(135deg, rgba(4,13,31,0.46) 0%, rgba(9,29,59,0.32) 60%, rgba(12,74,110,0.24) 100%)",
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
