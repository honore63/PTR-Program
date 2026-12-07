export type HeroTransitionEffect = "crossfade" | "zoom" | "slide";
export type HeroThemePreset = "navy-institutional" | "slate-editorial" | "teal-modern" | "warm-academic";

export interface HeroSlideItem {
  id?: number;
  src: string;
  alt: string;
  position: string;
  title?: string;
  caption?: string;
}

export interface PageAppearanceConfig {
  transitionEffect: HeroTransitionEffect;
  intervalMs: number;
  overlayOpacity: number;
  glassBlurPx: number;
  themePreset: HeroThemePreset;
}

export interface PageBannerApiResponse {
  slug: string;
  eyebrow?: string;
  title?: string;
  description?: string;
  imageUrl?: string;
  imageAlt?: string;
  imagePosition?: string;
  isVisible?: boolean | number;
  slides?: Array<{
    id: number;
    pageSlug: string;
    imageUrl: string;
    title?: string;
    caption?: string;
    altText?: string;
    imagePosition?: string;
    sortOrder?: number;
    isEnabled?: boolean | number;
  }>;
  appearance?: Partial<PageAppearanceConfig> | null;
}

export const DEFAULT_APPEARANCE: PageAppearanceConfig = {
  transitionEffect: "crossfade",
  intervalMs: 6500,
  overlayOpacity: 0.72,
  glassBlurPx: 18,
  themePreset: "navy-institutional",
};

export const THEME_PRESET_LABELS: Record<HeroThemePreset, string> = {
  "navy-institutional": "Navy Institutional",
  "slate-editorial": "Slate Editorial",
  "teal-modern": "Teal Modern Education",
  "warm-academic": "Warm Academic Heritage",
};

export const defaultPageSlidesConfig: Record<string, HeroSlideItem[]> = {
  home: [
    {
      src: "storage/ptrp-residents-2.jpg",
      position: "center 28%",
      title: "Classroom Practice & Peer Dialogue",
      caption: "MINEDUC · PTRP Resident Session",
      alt: "Resident teacher addressing fellow educators during a Primary Teacher Residency Program session",
    },
    {
      src: "storage/ptrp-pilot-launch.jpg",
      position: "center 38%",
      title: "100 Resident Teachers Commissioned",
      caption: "MINEDUC · PTRP Launch Cohort",
      alt: "PTRP resident teachers and institutional partners gathered at the programme launch",
    },
    {
      src: "gallery/gallery-01.jpg",
      position: "center 40%",
      title: "5 August 2024 Commissioning Ceremony",
      caption: "IEE / PTRP · Kigali Commissioning",
      alt: "The commissioned cohort of 100 PTRP resident teachers with education leaders in Kigali",
    },
  ],
  about: [
    {
      src: "storage/ptrp-residents-3.jpg",
      position: "center 35%",
      title: "Collaborative Teacher Residency",
      caption: "MINEDUC · Cohort Learning Workshop",
      alt: "PTRP resident teachers participating in collaborative professional development",
    },
    {
      src: "storage/ptrp-residents-1.jpg",
      position: "center 30%",
      title: "National & International Leadership",
      caption: "MINEDUC · Official Launch Panel",
      alt: "Institutional leaders presenting the Primary Teacher Residency Program framework",
    },
    {
      src: "gallery/gallery-05.jpg",
      position: "center 28%",
      title: "Guided School Placement",
      caption: "REB / MINEDUC · Residency Leadership",
      alt: "Education leaders and Primary Teacher Residency Program cohort members",
    },
  ],
  impact: [
    {
      src: "gallery/gallery-03.jpg",
      position: "center 35%",
      title: "From Residents to Education Leaders",
      caption: "IEE / PTRP · Commissioning Address",
      alt: "Commissioning address celebrating evidence-based pedagogy and the 100 PTRP graduates",
    },
    {
      src: "gallery/gallery-06.jpg",
      position: "center 28%",
      title: "Verified Resident Certification",
      caption: "MINEDUC · Graduate Achievement",
      alt: "Resident teacher receiving official PTRP certificate of completion",
    },
    {
      src: "gallery/gallery-09.jpg",
      position: "center 38%",
      title: "Scaling Proven Classroom Practice",
      caption: "IEE / PTRP · Cohort Outcomes",
      alt: "Cohort of Primary Teacher Residency Program educators collaborating on classroom quality",
    },
  ],
  network: [
    {
      src: "storage/ptrp-pilot-launch.jpg",
      position: "center 40%",
      title: "17 Model Primary Schools",
      caption: "MINEDUC · Demonstration School Network",
      alt: "PTRP resident teachers and institutional partners at the programme launch",
    },
    {
      src: "gallery/gallery-07.jpg",
      position: "center 30%",
      title: "TTC Save & TTC de la Salle Byumba",
      caption: "REB / MINEDUC · Host Teacher Colleges",
      alt: "PTRP graduate holding official residency certification",
    },
    {
      src: "storage/ptrp-residents-3.jpg",
      position: "center 35%",
      title: "Coordinated Mentorship Across Districts",
      caption: "MINEDUC · Model School Practice",
      alt: "Resident educators collaborating on model school instructional delivery",
    },
  ],
  news: [
    {
      src: "gallery/gallery-10.jpg",
      position: "center 32%",
      title: "Workshops, Briefings & Events",
      caption: "IEE / PTRP · Programme Activities",
      alt: "PTRP educators engaged in workshop activities and collaborative peer exchange",
    },
    {
      src: "gallery/gallery-11.jpg",
      position: "center 28%",
      title: "Peer Learning Forums",
      caption: "REB / MINEDUC · Community Exchange",
      alt: "Educators participating in a PTRP network briefing and experience-sharing forum",
    },
    {
      src: "storage/ptrp-residents-2.jpg",
      position: "center 28%",
      title: "Resident Voices & Reports",
      caption: "MINEDUC · Field Insights",
      alt: "Resident teacher speaking during a PTRP workshop and discussion",
    },
  ],
  gallery: [
    {
      src: "gallery/gallery-01.jpg",
      position: "center 42%",
      title: "Commissioned Cohort — Kigali",
      caption: "IEE / PTRP · 5 August 2024",
      alt: "The commissioned cohort of 100 PTRP resident teachers with education leaders in Kigali",
    },
    {
      src: "gallery/gallery-04.jpg",
      position: "center 32%",
      title: "Pedagogical Preparation",
      caption: "IEE / PTRP · Learning Materials",
      alt: "PTRP resident teachers reviewing teaching and learning materials",
    },
    {
      src: "gallery/gallery-08.jpg",
      position: "center 28%",
      title: "Celebration of Excellence",
      caption: "REB / MINEDUC · Graduates",
      alt: "Smiling graduates of the Primary Teacher Residency Program welcoming peers",
    },
  ],
  videos: [
    {
      src: "gallery/gallery-11.jpg",
      position: "center 28%",
      title: "Official Videos & Commissioning Highlights",
      caption: "YouTube · @resident_teachers · REB · Isomo · FSU LSI",
      alt: "Educators gathered during Primary Teacher Residency Program celebrations and briefings",
    },
    {
      src: "gallery/gallery-03.jpg",
      position: "center 35%",
      title: "Commissioning Ceremony Address",
      caption: "Rwanda Basic Education Board · Kigali",
      alt: "Education leader speaking at the PTRP commissioning ceremony",
    },
    {
      src: "storage/ptrp-residents-2.jpg",
      position: "center 28%",
      title: "Resident Voices in Motion",
      caption: "PTRP Alumni Network · Official Channel",
      alt: "Resident teacher addressing colleagues during a PTRP session",
    },
  ],
  alumni: [
    {
      src: "gallery/gallery-02.jpg",
      position: "center 28%",
      title: "Commissioned PTRP Graduates",
      caption: "REB / MINEDUC · Alumni Community",
      alt: "Graduates of the Primary Teacher Residency Program in academic regalia",
    },
    {
      src: "gallery/gallery-08.jpg",
      position: "center 28%",
      title: "Educators Across Rwanda",
      caption: "MINEDUC · Alumni Directory",
      alt: "PTRP alumni smiling after academic commissioning",
    },
    {
      src: "gallery/gallery-06.jpg",
      position: "center 25%",
      title: "Certified Primary Teaching Leaders",
      caption: "IEE / PTRP · Alumni Milestones",
      alt: "Resident teacher receiving PTRP completion certification",
    },
  ],
  resources: [
    {
      src: "gallery/gallery-04.jpg",
      position: "center 32%",
      title: "Classroom Guides & Toolkits",
      caption: "IEE / PTRP · Teaching Materials",
      alt: "PTRP resident teachers reviewing teaching and learning materials",
    },
    {
      src: "gallery/gallery-10.jpg",
      position: "center 30%",
      title: "Lesson Planning & Coaching Guides",
      caption: "MINEDUC · Professional Learning",
      alt: "Educators collaborating over curriculum planning resources",
    },
    {
      src: "storage/ptrp-residents-3.jpg",
      position: "center 35%",
      title: "Open Teacher Community Exchange",
      caption: "PTRP · Shared Practices",
      alt: "Teachers reviewing evidence-based pedagogical materials",
    },
  ],
  partners: [
    {
      src: "storage/ptrp-residents-1.jpg",
      position: "center 30%",
      title: "Institutional Coalition for Primary Teaching",
      caption: "MINEDUC · Official Partner Launch",
      alt: "Institutional partners from MINEDUC, REB, FSU, IEE, Bridge2Rwanda, and Rainwater at the PTRP launch",
    },
    {
      src: "storage/ptrp-pilot-launch.jpg",
      position: "center 40%",
      title: "Global & Rwandan Academic Collaboration",
      caption: "MINEDUC · Joint Commissioning",
      alt: "Partners gathered with the 100 commissioned PTRP resident teachers",
    },
    {
      src: "gallery/gallery-03.jpg",
      position: "center 35%",
      title: "Investing in Resident Preparation",
      caption: "IEE / PTRP · Partner Remarks",
      alt: "Education partner delivering keynote remarks at the PTRP commissioning",
    },
  ],
  contact: [
    {
      src: "gallery/gallery-08.jpg",
      position: "center 28%",
      title: "Connect With the PTR Alumni Network",
      caption: "REB / MINEDUC · Community Desk",
      alt: "Smiling graduates of the Primary Teacher Residency Program welcoming peers",
    },
    {
      src: "gallery/gallery-11.jpg",
      position: "center 28%",
      title: "Submit Inquiries & Membership Forms",
      caption: "MINEDUC · Alumni Administration",
      alt: "Educators participating in a PTR Alumni Network community session",
    },
    {
      src: "storage/ptrp-residents-2.jpg",
      position: "center 28%",
      title: "Dialogue, Media & Partnerships",
      caption: "PTRP · Communication Channel",
      alt: "Resident teacher addressing colleagues during an institutional forum",
    },
  ],
  team: [
    {
      src: "gallery/gallery-05.jpg",
      position: "center 25%",
      title: "Coordinators & School Mentors",
      caption: "REB / MINEDUC · Programme Leadership",
      alt: "Education leaders and Primary Teacher Residency Program cohort members",
    },
    {
      src: "storage/ptrp-residents-1.jpg",
      position: "center 30%",
      title: "Academic Mentorship Governance",
      caption: "MINEDUC · TTC Leadership",
      alt: "Programme directors and institutional partners collaborating",
    },
    {
      src: "gallery/gallery-10.jpg",
      position: "center 30%",
      title: "Dedicated Coaching Across Host Colleges",
      caption: "IEE / PTRP · Mentor Support",
      alt: "Mentors and coordinators working closely with teacher residents",
    },
  ],
  residents: [
    {
      src: "gallery/gallery-09.jpg",
      position: "center 42%",
      title: "Meet the Resident Teachers",
      caption: "IEE / PTRP · Resident Cohort",
      alt: "Cohort of 100 Primary Teacher Residency Program teachers",
    },
    {
      src: "gallery/gallery-02.jpg",
      position: "center 28%",
      title: "Verified Teacher Profiles & Practices",
      caption: "REB / MINEDUC · Cohort Profiles",
      alt: "PTRP teachers in academic regalia",
    },
    {
      src: "storage/ptrp-residents-2.jpg",
      position: "center 28%",
      title: "Pedagogical Leaders Across 17 Schools",
      caption: "MINEDUC · Classroom Practice",
      alt: "Resident teacher presenting instructional reflections",
    },
  ],
  "register-resident": [
    {
      src: "gallery/gallery-06.jpg",
      position: "center 25%",
      title: "Official Resident Teacher Registration",
      caption: "MINEDUC · Resident Certification",
      alt: "Resident teacher receiving official PTRP certificate of completion",
    },
    {
      src: "gallery/gallery-07.jpg",
      position: "center 28%",
      title: "Interactive A4 Registration Record",
      caption: "REB / MINEDUC · Graduate Registry",
      alt: "PTRP graduate holding official residency certification",
    },
    {
      src: "gallery/gallery-01.jpg",
      position: "center 40%",
      title: "Join the Verified Public Directory",
      caption: "IEE / PTRP · Cohort Directory",
      alt: "Commissioned cohort of 100 PTRP resident teachers",
    },
  ],
  "resident-teacher": [
    {
      src: "gallery/gallery-07.jpg",
      position: "center 28%",
      title: "Educator Profile & Best Practice",
      caption: "REB / MINEDUC · PTRP Graduate",
      alt: "PTRP graduate holding official residency certification",
    },
    {
      src: "gallery/gallery-06.jpg",
      position: "center 25%",
      title: "Residency Achievement",
      caption: "MINEDUC · Certification Record",
      alt: "Resident teacher receiving completion certification",
    },
    {
      src: "gallery/gallery-09.jpg",
      position: "center 40%",
      title: "PTRP Community Contribution",
      caption: "IEE / PTRP · Model Schools",
      alt: "Cohort of PTRP resident teachers",
    },
  ],
};

export function normalizeAppearance(raw?: Partial<PageAppearanceConfig> | null): PageAppearanceConfig {
  const effect: HeroTransitionEffect =
    raw?.transitionEffect === "zoom" || raw?.transitionEffect === "slide" ? raw.transitionEffect : "crossfade";
  const intervalMs = Math.max(2500, Math.min(20000, Number(raw?.intervalMs) || DEFAULT_APPEARANCE.intervalMs));
  const overlayOpacity = Math.max(0.2, Math.min(0.95, Number(raw?.overlayOpacity ?? DEFAULT_APPEARANCE.overlayOpacity)));
  const glassBlurPx = Math.max(0, Math.min(32, Number(raw?.glassBlurPx ?? DEFAULT_APPEARANCE.glassBlurPx)));
  const themePreset: HeroThemePreset =
    raw?.themePreset === "slate-editorial" ||
    raw?.themePreset === "teal-modern" ||
    raw?.themePreset === "warm-academic"
      ? raw.themePreset
      : "navy-institutional";

  return { transitionEffect: effect, intervalMs, overlayOpacity, glassBlurPx, themePreset };
}

export function resolveHeroSlides(
  slug: string,
  banner?: PageBannerApiResponse | null,
  fallbackImage?: string,
  fallbackAlt?: string,
  fallbackPosition?: string,
): HeroSlideItem[] {
  const enabledDbSlides = (banner?.slides ?? [])
    .filter((s) => Boolean(Number(s.isEnabled ?? 1)) && Boolean(s.imageUrl?.trim()))
    .map((s) => ({
      id: s.id,
      src: s.imageUrl,
      alt: s.altText || s.title || `${slug} slide`,
      position: s.imagePosition || "center",
      title: s.title || undefined,
      caption: s.caption || undefined,
    }));

  if (enabledDbSlides.length > 0) {
    return enabledDbSlides;
  }

  if (banner?.imageUrl?.trim()) {
    return [
      {
        src: banner.imageUrl,
        alt: banner.imageAlt || fallbackAlt || `${slug} banner`,
        position: banner.imagePosition || fallbackPosition || "center",
      },
    ];
  }

  const defaults = defaultPageSlidesConfig[slug] ?? defaultPageSlidesConfig.about;
  if (fallbackImage && !defaults.some((d) => d.src === fallbackImage)) {
    return [
      {
        src: fallbackImage,
        alt: fallbackAlt || `${slug} featured photography`,
        position: fallbackPosition || "center 35%",
      },
      ...defaults,
    ];
  }
  return defaults;
}

export function getThemeOverlayGradient(preset: HeroThemePreset, opacity: number): string {
  const o1 = Math.min(0.97, Math.max(0.3, opacity + 0.18)).toFixed(2);
  const o2 = Math.min(0.9, Math.max(0.2, opacity)).toFixed(2);
  const o3 = Math.max(0.15, opacity * 0.55).toFixed(2);

  switch (preset) {
    case "slate-editorial":
      return `linear-gradient(108deg, rgba(15,23,42,${o1}) 0%, rgba(30,41,59,${o2}) 52%, rgba(15,23,42,${o3}) 100%)`;
    case "teal-modern":
      return `linear-gradient(108deg, rgba(5,32,48,${o1}) 0%, rgba(12,68,84,${o2}) 52%, rgba(8,47,73,${o3}) 100%)`;
    case "warm-academic":
      return `linear-gradient(108deg, rgba(28,18,12,${o1}) 0%, rgba(21,36,64,${o2}) 54%, rgba(6,20,46,${o3}) 100%)`;
    case "navy-institutional":
    default:
      return `linear-gradient(104deg, rgba(6,20,46,${o1}) 0%, rgba(11,35,71,${o2}) 50%, rgba(7,25,53,${o3}) 100%)`;
  }
}
