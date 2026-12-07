import {
  buildYouTubeEmbedUrl,
  buildYouTubeThumbnailUrl,
  type SocialArchiveCategory,
  type SocialSourcePlatform,
} from "@/components/ptrp/socialHelpers";

export interface VerifiedVideoItem {
  id: string;
  platform: SocialSourcePlatform;
  platformPostId: string;
  title: string;
  description: string;
  channelName: string;
  channelUrl: string;
  postUrl: string;
  embedUrl: string;
  thumbnailUrl: string;
  publishedAt: string;
  category: SocialArchiveCategory;
  tags: string[];
  attribution: string;
  schoolName?: string;
}

export interface VerifiedPublicationItem {
  slug: string;
  platform: SocialSourcePlatform;
  platformPostId: string;
  title: string;
  category: SocialArchiveCategory;
  newsCategory: "Announcements" | "Events" | "Training" | "Success Stories" | "Videos";
  date: string;
  publishedAt: string;
  sourceName: string;
  sourceUrl: string;
  postUrl: string;
  imageUrl: string;
  imageCredit: string;
  excerpt: string;
  body: string[];
  hashtags: string[];
  schoolName?: string;
}

export interface VerifiedSocialPostItem {
  id: string;
  platform: SocialSourcePlatform;
  platformPostId: string;
  authorName: string;
  handle: string;
  title: string;
  message: string;
  mediaType: "image" | "video" | "text";
  thumbnailUrl: string;
  embedUrl?: string;
  postUrl: string;
  publishedAt: string;
  category: SocialArchiveCategory;
  attribution: string;
  tags: string[];
}

export interface OfficialChannelStatus {
  key: string;
  label: string;
  handle: string;
  url: string;
  channelId?: string;
  syncCapability: "atom-and-api" | "oauth-or-manual" | "manual-url-import";
  statusNote: string;
}

export const verifiedVideos: VerifiedVideoItem[] = [
  {
    id: "yt-kDFHWe75e-I",
    platform: "youtube",
    platformPostId: "kDFHWe75e-I",
    title: "Muri Convention Center-Resident Teachers binjiranye ibyishimo",
    description:
      "Published on the official PTRP Alumni Network YouTube channel capturing Primary Teacher Residency Program participants celebrating inside Kigali Convention Center.",
    channelName: "PTRP Alumni Network",
    channelUrl: "https://www.youtube.com/@Resident_teachers",
    postUrl: "https://youtu.be/kDFHWe75e-I",
    embedUrl: buildYouTubeEmbedUrl("kDFHWe75e-I"),
    thumbnailUrl: buildYouTubeThumbnailUrl("kDFHWe75e-I"),
    publishedAt: "2026-11-02",
    category: "Events and Celebrations",
    tags: ["#PTRP", "#ResidentTeachers", "#KigaliConventionCenter"],
    attribution: "Official YouTube: @resident_teachers",
  },
  {
    id: "yt-lC02vVJrMiE",
    platform: "youtube",
    platformPostId: "lC02vVJrMiE",
    title: "PRIMARY TEACHER RESIDENTS' COMMISSIONING CEREMONY",
    description:
      "Official Rwanda Basic Education Board (REB) coverage celebrating the graduation and commissioning of the first cohort of 100 Primary Teacher Residents.",
    channelName: "Rwanda Basic Education Board (REB)",
    channelUrl: "https://www.youtube.com/watch?v=lC02vVJrMiE",
    postUrl: "https://www.youtube.com/watch?v=lC02vVJrMiE",
    embedUrl: buildYouTubeEmbedUrl("lC02vVJrMiE"),
    thumbnailUrl: buildYouTubeThumbnailUrl("lC02vVJrMiE"),
    publishedAt: "2024-08-06",
    category: "Events and Celebrations",
    tags: ["#REB", "#PTRP", "#CommissioningCeremony", "#RwandaEducation"],
    attribution: "Official YouTube: Rwanda Basic Education Board",
  },
  {
    id: "yt-EeTA_WE6Vvs",
    platform: "youtube",
    platformPostId: "EeTA_WE6Vvs",
    title: "Rwanda’s Primary Teacher Residency Program",
    description:
      "Documentation by partner organization Isomo showcasing the Primary Teacher Residency Program focus on English language proficiency, digital literacy, and 21st-century instruction.",
    channelName: "Isomo",
    channelUrl: "https://www.youtube.com/@isomorwanda",
    postUrl: "https://www.youtube.com/watch?v=EeTA_WE6Vvs",
    embedUrl: buildYouTubeEmbedUrl("EeTA_WE6Vvs"),
    thumbnailUrl: buildYouTubeThumbnailUrl("EeTA_WE6Vvs"),
    publishedAt: "2024-02-08",
    category: "Teacher Residency Experiences",
    tags: ["#Isomo", "#PTRP", "#EnglishProficiency", "#DigitalLiteracy"],
    attribution: "Official Partner YouTube: Isomo",
  },
  {
    id: "yt-NtoXkfmJCzo",
    platform: "youtube",
    platformPostId: "NtoXkfmJCzo",
    title: "Rwanda Primary Teaching Residency Pilot Program",
    description:
      "100 Teacher Training Colleges tutors & primary school teachers attended a two-week training delivered by LSI & the Rwandan NGO Inspire, Educate, and Empower in support of the student teachers enrolled in the Rwanda Primary Teaching Residency Pilot Program.",
    channelName: "FSU Learning Systems Institute (LSIFSU)",
    channelUrl: "https://www.youtube.com/watch?v=NtoXkfmJCzo",
    postUrl: "https://www.youtube.com/watch?v=NtoXkfmJCzo",
    embedUrl: buildYouTubeEmbedUrl("NtoXkfmJCzo"),
    thumbnailUrl: buildYouTubeThumbnailUrl("NtoXkfmJCzo"),
    publishedAt: "2023-10-19",
    category: "Professional Development",
    tags: ["#LSIFSU", "#IEE", "#TTC", "#TeacherTraining"],
    attribution: "Official Partner YouTube: FSU Learning Systems Institute",
    schoolName: "TTC Save",
  },
];

export const verifiedPublications: VerifiedPublicationItem[] = [
  {
    slug: "celebrating-excellence-in-teacher-education",
    platform: "youtube",
    platformPostId: "lC02vVJrMiE",
    title: "Celebrating Excellence in Teacher Education: The Success of the Primary Teacher Residency Program (PTRP)",
    category: "Events and Celebrations",
    newsCategory: "Success Stories",
    date: "5 August 2024",
    publishedAt: "2024-08-05",
    sourceName: "PTR Alumni Network & REB",
    sourceUrl: "https://www.youtube.com/watch?v=lC02vVJrMiE",
    postUrl: "https://www.youtube.com/watch?v=lC02vVJrMiE",
    imageUrl: "/gallery/gallery-01.jpg",
    imageCredit: "Photo: MINEDUC / PTRP",
    excerpt:
      "On 5 August 2024, 100 Primary Teacher Residents graduated and were commissioned after completing the one-year Primary Teacher Residency Program across TTC Save, TTC de la Salle Byumba, and 17 model primary schools.",
    body: [
      "On 5 August 2024, a remarkable milestone was celebrated in Rwanda's education sector as 100 Primary Teacher Residents graduated from the one-year Primary Teacher Residency Program.",
      "The commissioning ceremony recognized dedication, resilience, professional growth, and the collective commitment to strengthening primary education across Rwanda.",
      "Behind this achievement stood a coalition uniting MINEDUC, Rwanda Basic Education Board (REB), Rainwater Charitable Foundation, Inspire, Educate and Empower Rwanda (IEE), Bridge2Rwanda, Florida State University Learning Systems Institute, and Isomo.",
    ],
    hashtags: ["#PTRP", "#Commissioning", "#RwandaEducation", "#TeachersMatter"],
  },
  {
    slug: "isomo-completes-first-year-ptrp-pilot",
    platform: "website",
    platformPostId: "isomo-2024-08-02",
    title: "Isomo Completes the First Year of Primary Teacher Residency Program Pilot",
    category: "Alumni Achievements",
    newsCategory: "Success Stories",
    date: "2 August 2024",
    publishedAt: "2024-08-02",
    sourceName: "Isomo Academy",
    sourceUrl: "https://www.isomo-rw.com/teacher-training/isomo-completes-1-year-primary-teacher-residency-program-pilot/",
    postUrl: "https://www.isomo-rw.com/teacher-training/isomo-completes-1-year-primary-teacher-residency-program-pilot/",
    imageUrl: "/gallery/gallery-06.jpg",
    imageCredit: "Photo: PTRP Cohort Archive",
    excerpt:
      "Isomo reported that Primary Teacher Residents advanced an average of four grade levels in English over the pilot year, with 99 of the 100 residents reaching CEFR B1 proficiency or higher.",
    body: [
      "Ahead of the August 2024 commissioning ceremony, Isomo concluded its first-year partnership in the Primary Teacher Residency (PTR) Pilot Program alongside the Ministry of Education.",
      "Published program reporting documented measurable growth in English language proficiency and digital literacy across the 100 resident teachers.",
      "According to Isomo's report, PTR Residents advanced an average of four grade levels in English, and 99 of 100 residents achieved B1 proficiency or higher on the CEFR framework.",
    ],
    hashtags: ["#Isomo", "#EnglishProficiency", "#DigitalLiteracy", "#PTRP"],
  },
  {
    slug: "lsi-encouraging-results",
    platform: "website",
    platformPostId: "fsu-lsi-2024-06-27",
    title: "LSI Reports Encouraging Results From The Primary Teaching Residency Program In Rwanda",
    category: "Educational Innovation",
    newsCategory: "Announcements",
    date: "27 June 2024",
    publishedAt: "2024-06-27",
    sourceName: "FSU Learning Systems Institute",
    sourceUrl: "https://lsi.fsu.edu/article/lsi-reports-encouraging-results-primary-teaching-residency-program-rwanda",
    postUrl: "https://lsi.fsu.edu/article/lsi-reports-encouraging-results-primary-teaching-residency-program-rwanda",
    imageUrl: "/gallery/gallery-04.jpg",
    imageCredit: "Photo: PTRP Archive",
    excerpt:
      "Florida State University's Learning Systems Institute published encouraging term observations showing resident growth in evidence-based pedagogy, literacy, mathematics, science, and classroom confidence.",
    body: [
      "Florida State University's Learning Systems Institute (LSI) reported encouraging implementation outcomes from the Primary Teaching Residency Program pilot in Rwanda.",
      "Observed classroom instruction highlighted strong uptake of learner-centred pedagogy, English fluency, and educational ICT integration supporting Rwanda's Competency-Based Curriculum.",
    ],
    hashtags: ["#FSULSI", "#Research", "#TeacherEducation", "#RwandaEducation"],
  },
  {
    slug: "mineduc-primary-teacher-residency-pilot-launched",
    platform: "website",
    platformPostId: "mineduc-2023-10-04",
    title: "Primary Teacher Residency Pilot Program for TTCs Launched",
    category: "Program Announcements",
    newsCategory: "Events",
    date: "4 October 2023",
    publishedAt: "2023-10-04",
    sourceName: "Ministry of Education (MINEDUC)",
    sourceUrl: "https://www.mineduc.gov.rw/news-detail/primary-teacher-residency-pilot-program-for-ttcs-launched",
    postUrl: "https://www.mineduc.gov.rw/news-detail/primary-teacher-residency-pilot-program-for-ttcs-launched",
    imageUrl: "/storage/ptrp-pilot-launch.jpg",
    imageCredit: "Photo: MINEDUC",
    excerpt:
      "Kigali, 4 October 2023: The Ministry of Education and Rwanda Basic Education Board officially launched the 12-month post-TTC Primary Teacher Residency pilot for 100 graduates.",
    body: [
      "On 4 October 2023 in Kigali, Minister of Education Hon. Gaspard Twagirayezu and REB Director-General Dr. Nelson Mbarushimanana, joined by implementing partners, officially launched the Primary Teacher Residency Program pilot.",
      "Hosted at TTC Save in Gisagara District and TTC de la Salle Byumba in Gicumbi District (50 student teachers at each host college), the pilot structured 40% classroom instruction alongside 60% guided teaching practice in primary demonstration schools.",
    ],
    hashtags: ["#MINEDUC", "#REB", "#PTRPLaunch", "#TTCSave", "#TTCByumba"],
    schoolName: "TTC Save",
  },
  {
    slug: "reb-launch-of-primary-teacher-residency-programs",
    platform: "website",
    platformPostId: "reb-2023-10-04",
    title: "Launch of Primary Teacher Residency Programs Across Host Colleges",
    category: "Partnerships and Collaborations",
    newsCategory: "Training",
    date: "4 October 2023",
    publishedAt: "2023-10-04",
    sourceName: "Rwanda Basic Education Board (REB)",
    sourceUrl: "https://www.reb.gov.rw/news-detail/launch-of-primary-teacher-residency-programs",
    postUrl: "https://www.reb.gov.rw/news-detail/launch-of-primary-teacher-residency-programs",
    imageUrl: "/storage/ptrp-residents-1.jpg",
    imageCredit: "Photo: MINEDUC / REB",
    excerpt:
      "REB detailed the 40% instructional / 60% guided practicum model supporting 100 TTC graduates equipped with laptops and mentorship across 17 demonstration schools.",
    body: [
      "Held at REB headquarters on 4 October 2023, the launch established residency cohorts selected from Rwanda's Teacher Training Colleges.",
      "Each resident teacher received dedicated mentorship from TTC tutors and model school mentors as well as laptops to strengthen digital literacy and Competency-Based Curriculum lesson preparation.",
    ],
    hashtags: ["#REB", "#ModelSchools", "#CompetencyBasedCurriculum"],
    schoolName: "TTC de la Salle Byumba",
  },
  {
    slug: "lsi-receives-grant-teacher-preparedness-rwanda",
    platform: "website",
    platformPostId: "fsu-lsi-2023-09-13",
    title: "LSI Receives Grant To Further Teacher Preparedness In Rwanda",
    category: "Partnerships and Collaborations",
    newsCategory: "Announcements",
    date: "13 September 2023",
    publishedAt: "2023-09-13",
    sourceName: "FSU Learning Systems Institute",
    sourceUrl: "https://lsi.fsu.edu/article/lsi-receives-grant-further-teacher-preparedness-rwanda",
    postUrl: "https://lsi.fsu.edu/article/lsi-receives-grant-further-teacher-preparedness-rwanda",
    imageUrl: "/storage/ptrp-residents-3.jpg",
    imageCredit: "Photo: MINEDUC / PTRP",
    excerpt:
      "Announcement of technical partnership funding enabling FSU Learning Systems Institute to collaborate with Rwandan institutions on the Primary Teacher Residency Program.",
    body: [
      "Florida State University's Learning Systems Institute partnered with Rwanda's Ministry of Education, REB, Inspire, Educate and Empower Rwanda (IEE), Bridge2Rwanda, and the Rainwater Charitable Foundation to design and evaluate the post-TTC residency model.",
    ],
    hashtags: ["#FSULSI", "#RainwaterFoundation", "#IEERwanda", "#Bridge2Rwanda"],
  },
];

export const verifiedSocialPosts: VerifiedSocialPostItem[] = [
  {
    id: "social-yt-convention-center",
    platform: "youtube",
    platformPostId: "kDFHWe75e-I",
    authorName: "PTRP Alumni Network",
    handle: "@resident_teachers",
    title: "Muri Convention Center-Resident Teachers binjiranye ibyishimo",
    message:
      "Official video shared on the PTRP Alumni Network YouTube channel capturing resident teachers celebrating together at Kigali Convention Center.",
    mediaType: "video",
    thumbnailUrl: buildYouTubeThumbnailUrl("kDFHWe75e-I"),
    embedUrl: buildYouTubeEmbedUrl("kDFHWe75e-I"),
    postUrl: "https://youtu.be/kDFHWe75e-I",
    publishedAt: "2026-11-02",
    category: "Events and Celebrations",
    attribution: "Official YouTube: @resident_teachers",
    tags: ["#PTRP", "#ConventionCenter", "#YouTube"],
  },
  {
    id: "social-x-2117248052180500696",
    platform: "x",
    platformPostId: "2117248052180500696",
    authorName: "PTR Alumni Network",
    handle: "@teacheresidents",
    title: "First Cohort Building Education Together",
    message:
      "The first cohort of Primary Teacher Resident Program @NESA_Rwanda @REBRwanda, we are pleasured to build our education system together with everyone.",
    mediaType: "image",
    thumbnailUrl: "/gallery/gallery-09.jpg",
    postUrl: "https://x.com/teacheresidents/status/2117248052180500696",
    publishedAt: "2026-11-02",
    category: "Community Engagement",
    attribution: "Official X Account: @teacheresidents",
    tags: ["#NESA_Rwanda", "#REBRwanda", "#PTRP"],
  },
  {
    id: "social-tiktok-resident-teachers",
    platform: "tiktok",
    platformPostId: "resident_teachers_profile",
    authorName: "PTR Alumni Network",
    handle: "@resident_teachers",
    title: "Official PTR Alumni Network TikTok Channel",
    message:
      "Founded in 2023 · Led by @rwanda_edu · 100 Resident Teachers · 12-months journey — sharing resident teacher reflections and classroom moments.",
    mediaType: "image",
    thumbnailUrl: "/storage/ptrp-residents-2.jpg",
    postUrl: "https://www.tiktok.com/@resident_teachers",
    publishedAt: "2026-11-02",
    category: "Teacher Residency Experiences",
    attribution: "Official TikTok: @resident_teachers",
    tags: ["#rwanda_edu", "#100ResidentTeachers", "#TikTok"],
  },
];

export const officialChannelsStatus: OfficialChannelStatus[] = [
  {
    key: "youtube",
    label: "YouTube",
    handle: "@resident_teachers",
    url: "https://youtube.com/@resident_teachers?si=87azMkfJPLWUEH4j",
    channelId: "UClCmCc9jSmFdkmw52hXUpSg",
    syncCapability: "atom-and-api",
    statusNote: "Public channel RSS / Atom feed and official YouTube Data API v3 sync enabled.",
  },
  {
    key: "facebook",
    label: "Facebook",
    handle: "facebook.com/resident.teachers",
    url: "https://facebook.com/resident.teachers",
    syncCapability: "oauth-or-manual",
    statusNote: "Requires Meta Graph API Page Token or manual URL import (unauthenticated requests are restricted by Facebook).",
  },
  {
    key: "instagram",
    label: "Instagram",
    handle: "@resident_teachers",
    url: "https://www.instagram.com/resident_teachers?rpxt=c2JodHowYnAwM2Rj",
    syncCapability: "oauth-or-manual",
    statusNote: "Requires Meta Instagram Graph OAuth token or manual URL import.",
  },
  {
    key: "x",
    label: "X (Twitter)",
    handle: "@teacheresidents",
    url: "https://x.com/teacheresidents/status/2117248052180500696?a=nhTm0_1GgrXAOnCVb1U&s=46",
    syncCapability: "manual-url-import",
    statusNote: "Official status verified; X restricts unauthenticated scraping, so new posts use Admin URL Import.",
  },
  {
    key: "tiktok",
    label: "TikTok",
    handle: "@resident_teachers",
    url: "https://vm.tiktok.com/ZS9ysnRnYFJEb-4sRbQ/",
    syncCapability: "manual-url-import",
    statusNote: "Official handle verified; requires TikTok Display/Business API approval or manual URL import.",
  },
  {
    key: "threads",
    label: "Threads",
    handle: "@resident_teachers",
    url: "https://www.threads.com/@resident_teachers?invite=0",
    syncCapability: "manual-url-import",
    statusNote: "Linked officially; new highlights can be added via Admin URL Import.",
  },
  {
    key: "linkedin",
    label: "LinkedIn",
    handle: "PTR Alumni Network",
    url: "https://shorturl.at/HIfYJ",
    syncCapability: "manual-url-import",
    statusNote: "Linked officially; verified articles can be added via Admin URL Import.",
  },
];
