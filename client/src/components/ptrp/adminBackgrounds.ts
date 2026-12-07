export type AdminBgEntry = {
  tab: string;
  label: string;
  group: string;
  defaultImage: string;
  overlayGradient: string;
  caption: string;
};

/**
 * Curated PTRP activity photographs assigned per admin module.
 * Each image corresponds to an authentic asset in client/public and can be
 * overridden anytime via Website Settings (`admin.bg.<tab>`).
 */
export const ADMIN_PAGE_BACKGROUNDS: Record<string, AdminBgEntry> = {
  overview: {
    tab: "overview",
    label: "Executive Dashboard",
    group: "Overview",
    defaultImage: "/storage/ptrp-pilot-launch.jpg",
    overlayGradient: "linear-gradient(135deg, rgba(7,25,53,0.72) 0%, rgba(11,35,71,0.58) 55%, rgba(2,132,199,0.45) 100%)",
    caption: "PTRP educators & school leaders collaborating",
  },
  "resident-teachers": {
    tab: "resident-teachers",
    label: "Residents & Applications",
    group: "People & Community",
    defaultImage: "/storage/ptrp-residents-1.jpg",
    overlayGradient: "linear-gradient(135deg, rgba(7,25,53,0.75) 0%, rgba(14,50,92,0.62) 60%, rgba(13,148,136,0.42) 100%)",
    caption: "Resident teachers in professional development",
  },
  coordinators: {
    tab: "coordinators",
    label: "Programme Coordinators",
    group: "People & Community",
    defaultImage: "/gallery/gallery-02.jpg",
    overlayGradient: "linear-gradient(135deg, rgba(7,25,53,0.76) 0%, rgba(15,43,82,0.62) 65%, rgba(2,132,199,0.44) 100%)",
    caption: "TTC De La Salle Byumba & TTC Save leadership",
  },
  mentors: {
    tab: "mentors",
    label: "Programme Mentors",
    group: "People & Community",
    defaultImage: "/storage/ptrp-residents-2.jpg",
    overlayGradient: "linear-gradient(135deg, rgba(7,25,53,0.74) 0%, rgba(15,61,80,0.62) 65%, rgba(20,184,166,0.40) 100%)",
    caption: "Experienced teachers mentoring resident colleagues",
  },
  stakeholders: {
    tab: "stakeholders",
    label: "Leadership & Stakeholders",
    group: "People & Community",
    defaultImage: "/gallery/gallery-03.jpg",
    overlayGradient: "linear-gradient(135deg, rgba(7,25,53,0.76) 0%, rgba(30,58,95,0.62) 60%, rgba(245,158,11,0.34) 100%)",
    caption: "Institutional leadership, headteachers & facilitators",
  },
  alumni: {
    tab: "alumni",
    label: "Alumni Directory",
    group: "People & Community",
    defaultImage: "/storage/ptrp-residents-3.jpg",
    overlayGradient: "linear-gradient(135deg, rgba(7,25,53,0.74) 0%, rgba(14,50,92,0.60) 60%, rgba(2,132,199,0.44) 100%)",
    caption: "PTR Alumni Network graduate educators",
  },
  teachers: {
    tab: "teachers",
    label: "Faculty & Staff Roster",
    group: "People & Community",
    defaultImage: "/gallery/gallery-04.jpg",
    overlayGradient: "linear-gradient(135deg, rgba(7,25,53,0.75) 0%, rgba(15,43,82,0.62) 60%, rgba(2,132,199,0.42) 100%)",
    caption: "Model school teachers & TTC faculty",
  },
  schools: {
    tab: "schools",
    label: "Model Schools",
    group: "Program Management",
    defaultImage: "/gallery/gallery-05.jpg",
    overlayGradient: "linear-gradient(135deg, rgba(7,25,53,0.76) 0%, rgba(11,45,78,0.60) 60%, rgba(16,185,129,0.38) 100%)",
    caption: "Partner demonstration primary schools in Rwanda",
  },
  cohorts: {
    tab: "cohorts",
    label: "Residency Cohorts",
    group: "Program Management",
    defaultImage: "/gallery/gallery-06.jpg",
    overlayGradient: "linear-gradient(135deg, rgba(7,25,53,0.76) 0%, rgba(14,50,92,0.62) 60%, rgba(2,132,199,0.45) 100%)",
    caption: "Annual PTRP residency cohorts & TTC intakes",
  },
  "resident-best-practices": {
    tab: "resident-best-practices",
    label: "Best Practices Moderation",
    group: "Program Management",
    defaultImage: "/gallery/gallery-07.jpg",
    overlayGradient: "linear-gradient(135deg, rgba(7,25,53,0.74) 0%, rgba(16,58,92,0.60) 60%, rgba(14,165,233,0.42) 100%)",
    caption: "Innovative classroom teaching methodologies",
  },
  mentorships: {
    tab: "mentorships",
    label: "Mentorship Assignments",
    group: "Program Management",
    defaultImage: "/gallery/gallery-08.jpg",
    overlayGradient: "linear-gradient(135deg, rgba(7,25,53,0.75) 0%, rgba(15,61,80,0.60) 60%, rgba(20,184,166,0.42) 100%)",
    caption: "Mentor-to-resident classroom coaching pairings",
  },
  practices: {
    tab: "practices",
    label: "Published Practices",
    group: "Program Management",
    defaultImage: "/gallery/gallery-09.jpg",
    overlayGradient: "linear-gradient(135deg, rgba(7,25,53,0.74) 0%, rgba(14,50,92,0.60) 60%, rgba(2,132,199,0.40) 100%)",
    caption: "Curated pedagogical exemplars across Rwanda",
  },
  news: {
    tab: "news",
    label: "News & Announcements",
    group: "Website Content",
    defaultImage: "/gallery/gallery-10.jpg",
    overlayGradient: "linear-gradient(135deg, rgba(7,25,53,0.75) 0%, rgba(15,43,82,0.62) 60%, rgba(2,132,199,0.44) 100%)",
    caption: "Educational events, ceremonies & announcements",
  },
  gallery: {
    tab: "gallery",
    label: "Photo Gallery & Albums",
    group: "Website Content",
    defaultImage: "/gallery/gallery-11.jpg",
    overlayGradient: "linear-gradient(135deg, rgba(7,25,53,0.74) 0%, rgba(14,50,92,0.58) 60%, rgba(2,132,199,0.42) 100%)",
    caption: "PTRP fieldwork and classroom photography",
  },
  social: {
    tab: "social",
    label: "Videos & Social Feeds",
    group: "Website Content",
    defaultImage: "/gallery/gallery-01.jpg",
    overlayGradient: "linear-gradient(135deg, rgba(7,25,53,0.76) 0%, rgba(17,45,86,0.64) 60%, rgba(14,165,233,0.40) 100%)",
    caption: "Documentary reels, model lessons & social channels",
  },
  impact: {
    tab: "impact",
    label: "Impact & Achievements",
    group: "Website Content",
    defaultImage: "/gallery/gallery-09.jpg",
    overlayGradient: "linear-gradient(135deg, rgba(7,25,53,0.75) 0%, rgba(14,50,92,0.60) 60%, rgba(16,185,129,0.38) 100%)",
    caption: "Verified PTRP programme milestones & outcomes",
  },
  resources: {
    tab: "resources",
    label: "Resources & Curriculum",
    group: "Website Content",
    defaultImage: "/gallery/gallery-04.jpg",
    overlayGradient: "linear-gradient(135deg, rgba(7,25,53,0.76) 0%, rgba(15,52,92,0.64) 60%, rgba(2,132,199,0.42) 100%)",
    caption: "Professional learning materials and toolkits",
  },
  partners: {
    tab: "partners",
    label: "Institutional Partners",
    group: "Website Content",
    defaultImage: "/storage/ptrp-pilot-launch.jpg",
    overlayGradient: "linear-gradient(135deg, rgba(7,25,53,0.76) 0%, rgba(14,50,92,0.62) 60%, rgba(2,132,199,0.40) 100%)",
    caption: "National and global educational partners",
  },
  content: {
    tab: "content",
    label: "Pages & Sections",
    group: "Website Content",
    defaultImage: "/gallery/gallery-02.jpg",
    overlayGradient: "linear-gradient(135deg, rgba(7,25,53,0.75) 0%, rgba(14,50,92,0.62) 60%, rgba(2,132,199,0.42) 100%)",
    caption: "Structured CMS sections across public pages",
  },
  banners: {
    tab: "banners",
    label: "Homepage & Page Banners",
    group: "Website Content",
    defaultImage: "/storage/ptrp-residents-1.jpg",
    overlayGradient: "linear-gradient(135deg, rgba(7,25,53,0.74) 0%, rgba(14,50,92,0.60) 60%, rgba(2,132,199,0.44) 100%)",
    caption: "Homepage & page hero visual banners",
  },
  navigation: {
    tab: "navigation",
    label: "Navigation Menus",
    group: "Website Content",
    defaultImage: "/gallery/gallery-06.jpg",
    overlayGradient: "linear-gradient(135deg, rgba(7,25,53,0.76) 0%, rgba(14,50,92,0.62) 60%, rgba(2,132,199,0.42) 100%)",
    caption: "Public header and footer link structure",
  },
  "contact-messages": {
    tab: "contact-messages",
    label: "Contact Messages",
    group: "Communication",
    defaultImage: "/gallery/gallery-08.jpg",
    overlayGradient: "linear-gradient(135deg, rgba(7,25,53,0.76) 0%, rgba(14,50,92,0.64) 60%, rgba(2,132,199,0.42) 100%)",
    caption: "Community inquiries & alumni correspondence",
  },
  notifications: {
    tab: "notifications",
    label: "Portal Notifications",
    group: "Communication",
    defaultImage: "/gallery/gallery-09.jpg",
    overlayGradient: "linear-gradient(135deg, rgba(7,25,53,0.76) 0%, rgba(14,50,92,0.64) 60%, rgba(2,132,199,0.40) 100%)",
    caption: "System alerts, submissions & moderation events",
  },
  uploads: {
    tab: "uploads",
    label: "Media Library",
    group: "System",
    defaultImage: "/gallery/gallery-11.jpg",
    overlayGradient: "linear-gradient(135deg, rgba(7,25,53,0.75) 0%, rgba(14,50,92,0.60) 60%, rgba(2,132,199,0.42) 100%)",
    caption: "Centralized photo, slide & document asset repository",
  },
  analytics: {
    tab: "analytics",
    label: "Reports & Analytics",
    group: "System",
    defaultImage: "/storage/ptrp-pilot-launch.jpg",
    overlayGradient: "linear-gradient(135deg, rgba(7,25,53,0.76) 0%, rgba(14,50,92,0.64) 60%, rgba(2,132,199,0.44) 100%)",
    caption: "Data telemetry & programme outreach insights",
  },
  appearance: {
    tab: "appearance",
    label: "Appearance & Backgrounds",
    group: "System",
    defaultImage: "/storage/ptrp-residents-2.jpg",
    overlayGradient: "linear-gradient(135deg, rgba(7,25,53,0.75) 0%, rgba(14,50,92,0.62) 60%, rgba(2,132,199,0.44) 100%)",
    caption: "Public page slideshows & admin glassmorphism themes",
  },
  users: {
    tab: "users",
    label: "User Roles & Permissions",
    group: "System",
    defaultImage: "/gallery/gallery-03.jpg",
    overlayGradient: "linear-gradient(135deg, rgba(7,25,53,0.78) 0%, rgba(14,50,92,0.66) 60%, rgba(2,132,199,0.40) 100%)",
    caption: "Role-based access control & portal user accounts",
  },
  settings: {
    tab: "settings",
    label: "General Settings",
    group: "System",
    defaultImage: "/gallery/gallery-05.jpg",
    overlayGradient: "linear-gradient(135deg, rgba(7,25,53,0.78) 0%, rgba(14,50,92,0.65) 60%, rgba(2,132,199,0.40) 100%)",
    caption: "Global website metadata, contacts & platform configuration",
  },
  "audit-logs": {
    tab: "audit-logs",
    label: "Audit Logs",
    group: "System",
    defaultImage: "/gallery/gallery-07.jpg",
    overlayGradient: "linear-gradient(135deg, rgba(7,25,53,0.78) 0%, rgba(14,50,92,0.66) 60%, rgba(2,132,199,0.40) 100%)",
    caption: "Immutable security & CMS modification ledger",
  },
  "form-submissions": {
    tab: "form-submissions",
    label: "A4 Form Archive",
    group: "System",
    defaultImage: "/gallery/gallery-10.jpg",
    overlayGradient: "linear-gradient(135deg, rgba(7,25,53,0.76) 0%, rgba(14,50,92,0.64) 60%, rgba(2,132,199,0.40) 100%)",
    caption: "Structured A4 record snapshots & printable documentation",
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
