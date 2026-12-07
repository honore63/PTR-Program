import {
  Activity,
  BookOpen,
  Camera,
  ChartNoAxesCombined,
  Globe2,
  Handshake,
  HeartHandshake,
  Lightbulb,
  MapPinned,
  MessageCircle,
  NotebookTabs,
  School,
  Sparkles,
  UsersRound,
  UserRound,
  Mail,
  Phone,
  Building2,
  Target,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { resolveMediaUrl } from "@/lib/api";

export type Language = "en" | "rw" | "fr";

export const languageOptions: Array<{ code: Language; label: string; shortLabel: string }> = [
  { code: "en", label: "English", shortLabel: "EN" },
  { code: "rw", label: "Ikinyarwanda", shortLabel: "RW" },
  { code: "fr", label: "Français", shortLabel: "FR" },
];

export const brand = {
  name: "PTR Alumni Network",
  shortName: "PTR",
  program: "Primary Teacher Residency Program",
  programShort: "PTRP",
  tagline: "Inspire, Educate and Empower.",
  subtitle: "Connecting Resident Teachers, Inspiring Educational Excellence",
};

export const navItems = [
  { href: "/", label: "Home" },
  { href: "/about", label: "About" },
  { href: "/network", label: "Model Schools" },
  { href: "/impact", label: "Impact" },
  { href: "/news", label: "News & Activities" },
  { href: "/gallery", label: "Gallery" },
  { href: "/videos", label: "Videos" },
  { href: "/alumni", label: "Alumni" },
  { href: "/residents", label: "Resident Teachers" },
  { href: "/team", label: "Program Team" },
  { href: "/practices", label: "Best Practices" },
  { href: "/resources", label: "Resources" },
  { href: "/partners", label: "Partners" },
  { href: "/contact", label: "Join & Contact" },
];

export const socialLinks = [
  { key: "instagram", label: "Instagram", href: "https://www.instagram.com/resident_teachers?rpxt=c2JodHowYnAwM2Rj", icon: "instagram" },
  { key: "facebook", label: "Facebook", href: "https://facebook.com/resident.teachers", icon: "facebook" },
  { key: "threads", label: "Threads", href: "https://www.threads.com/@resident_teachers?invite=0", icon: "threads" },
  { key: "youtube", label: "YouTube", href: "https://youtube.com/@resident_teachers?si=87azMkfJPLWUEH4j", icon: "youtube" },
  { key: "linkedin", label: "LinkedIn", href: "https://shorturl.at/HIfYJ", icon: "linkedin" },
  { key: "x", label: "X", href: "https://x.com/teacheresidents/status/2117248052180500696?a=nhTm0_1GgrXAOnCVb1U&s=46", icon: "x" },
  { key: "tiktok", label: "TikTok", href: "https://vm.tiktok.com/ZS9ysnRnYFJEb-4sRbQ/", icon: "tiktok" },
];

export const officialPilot = {
  title: "Primary Teacher Residency pilot launched in Rwanda",
  date: "Kigali · 4 October 2023",
  body: "The official launch introduced a 12-month post-TTC residency for 100 selected graduates. The pilot focused on evidence-based pedagogy, 21st-century skills including English and digital literacy, and teaching practicum through demonstration schools.",
  partners: "Ministry of Education · REB · Rainwater Charitable Foundation · IEE Rwanda · Florida State University · Bridge 2 Rwanda",
  locations: "TTC Save in Gisagara District and TTC de la Salle Byumba in Gicumbi District, with 50 student teachers hosted at each institution.",
  sourceUrl: "https://www.mineduc.gov.rw/news-detail/primary-teacher-residency-pilot-program-for-ttcs-launched",
  image: "/storage/ptrp-pilot-launch.jpg",
  imageCredit: "Photo: MINEDUC",
};

export const officialSocialVideo = {
  title: "Muri Convention Center-Resident Teachers binjiranye ibyishimo",
  channel: "PTR Alumni Network",
  date: "2 November 2026",
  videoUrl: "https://youtu.be/kDFHWe75e-I",
  embedUrl: "https://www.youtube.com/embed/kDFHWe75e-I?rel=0",
};

export const socialProfileEvidence = {
  displayName: "PTR Alumni Network",
  handle: "resident_teachers",
  tiktokBio: "Founded in 2023 · Led by @rwanda_edu · 100 Resident Teachers · 12-months journey",
  tiktokUrl: "https://www.tiktok.com/@resident_teachers",
  xText: "The first cohort of Primary Teacher Resident Program @NESA_Rwanda @REBRwanda, we are pleasured to build our education system together with everyone",
  xUrl: "https://x.com/teacheresidents/status/2117248052180500696",
  xDate: "2 November 2026",
};

export const homeContent = {
  eyebrow: "PTR Alumni Network · Rwanda",
  headline: "Celebrating Excellence in Teacher Education",
  subheadline: "The alumni network of the Primary Teacher Residency Program (PTRP), working together for quality primary education in Rwanda.",
  intro: "The Primary Teacher Residency Program (PTRP) prepared 100 graduates of Teacher Training Colleges through a 12-month residency of classroom learning and guided practice in model schools. Today, these teachers are part of a growing alumni network that shares experience, supports one another, and shows the impact of investing in teachers.",
  buttons: {
    primary: "Join the Network",
    secondary: "Watch Our Story",
  },
  quote: "A nation that invests in its teachers invests in the future of its children.",
};

export const keyNumbers = [
  { value: 100, suffix: "", label: "Teacher Residents graduated", detail: "Cohort commissioned on 5 August 2024", icon: UsersRound, tone: "blue" },
  { value: 12, suffix: "", label: "Months of residency", detail: "Classroom learning and guided practice", icon: BookOpen, tone: "green" },
  { value: 17, suffix: "", label: "Model schools", detail: "Primary demonstration schools nationwide", icon: School, tone: "orange" },
  { value: 2, suffix: "", label: "Host TTCs", detail: "TTC Save and TTC de la Salle Byumba", icon: MapPinned, tone: "blue" },
  { value: 5, suffix: "", label: "Partner organizations", detail: "Plus the RAINWATER Foundation as supporting partner", icon: Handshake, tone: "green" },
];

export const programOverview = {
  title: "Primary Teacher Residency Program",
  whatIs: "PTRP is a 12-month program for graduates of Teacher Training Colleges (TTCs). It strengthens practical classroom skills and the implementation of Rwanda's Competency-Based Curriculum (CBC). It was launched as a pilot to show the value of investing in teachers and giving them the knowledge, practical skills, and confidence to respond to the diverse learning needs of pupils.",
  howItWorked: [
    { title: "40% classroom instruction", body: "Structured learning on teaching methods and professional skills." },
    { title: "60% guided teaching practice", body: "Hands-on teaching in primary demonstration (model) schools, with support from mentors." },
  ],
  learned: [
    { title: "Evidence-based pedagogy", body: "Student-centred learning, inquiry-based teaching, and differentiation to meet the needs of every pupil." },
    { title: "21st-century skills", body: "A strong focus on English language proficiency and digital literacy." },
    { title: "Intensive teaching practicums", body: "Real classroom experience under guidance." },
  ],
  received: [
    "Mentorship from tutors and mentors",
    "Dedicated laptops",
    "Guided practice in model schools",
  ],
  locations: [
    { name: "TTC Save", district: "Gisagara District", detail: "One of the two colleges that hosted the 100 residents." },
    { name: "TTC de la Salle Byumba", district: "Gicumbi District", detail: "The second host college for the residency year." },
  ],
  launchedBy: "The pilot was launched by the Ministry of Education together with the Rwanda Basic Education Board (REB), Florida State University's Learning Systems Institute (LSI), Inspire, Educate and Empower Rwanda (IEE), and Bridge2Rwanda, with the RAINWATER Foundation as a supporting partner.",
  timeline: [
    { date: "2023", title: "Residents begin the program", body: "The pilot launched in 2023. The exact start date is to be confirmed by program administrators." },
    { date: "12-month residency", title: "Classroom learning and guided practice", body: "Residents learn at TTC Save, TTC de la Salle Byumba, and the 17 model schools." },
    { date: "5 August 2024", title: "100 Primary Teacher Residents graduate", body: "The cohort is commissioned and begins teaching in schools across Rwanda." },
    { date: "Today", title: "Alumni support one another", body: "PTRP graduates teach in schools and continue to grow through the PTR Alumni Network." },
  ],
};

export const visionMission = {
  vision: "Quality education for every child in Rwanda, driven by well-prepared, professional, and passionate teachers.",
  mission: "To unite PTRP alumni so we can share best practices, support one another's professional growth, show the impact of the residency model, and keep improving learning outcomes for pupils.",
  objectives: [
    "Connect PTRP alumni across all districts.",
    "Share teaching practices, lesson ideas, and resources.",
    "Support continuous professional development.",
    "Document and share the story and impact of PTRP.",
    "Work with partners to strengthen teacher education in Rwanda.",
  ],
  values: [
    { title: "Dedication", body: "We commit fully to every learner." },
    { title: "Resilience", body: "We keep going and keep improving." },
    { title: "Professionalism", body: "We teach with skill and integrity." },
    { title: "Passion", body: "We love teaching and what it can change." },
    { title: "Collaboration", body: "We grow stronger together." },
  ],
  motto: "Inspire, Educate and Empower.",
};

export const impactContent = {
  headline: "From Residents to Education Leaders",
  paragraphs: [
    "On 5 August 2024, 100 Primary Teacher Residents graduated from PTRP. The commissioning ceremony was more than a graduation. It recognized dedication, resilience, professional growth, and a shared commitment to transforming the quality of primary education in Rwanda.",
    "The pilot showed why investing in teachers matters: when teachers are equipped with strong professional skills and confidence, they can respond better to the diverse needs of the pupils in their classrooms. For the graduates, this was not the end of a one-year program. It was the beginning of a greater journey toward educational excellence.",
  ],
  focusAreas: [
    { title: "Better teaching practice", body: "Student-centred, inquiry-based lessons and differentiation for pupils with different needs." },
    { title: "Stronger English", body: "Teachers with improved English language proficiency." },
    { title: "Digital skills", body: "Teachers able to use technology in learning." },
    { title: "Professional confidence", body: "Teachers ready for the realities of the classroom." },
  ],
  whereAlumniWork: {
    title: "Where our alumni work now",
    pending: true,
    body: "Schools and districts will be published here as alumni profiles are verified and approved.",
  },
  classroomResults: {
    title: "Results in classrooms",
    pending: true,
    body: "Data, examples, awards, and evidence of pupil progress will be published once verified by program administrators.",
  },
  stories: [
    { label: "Alumni story", title: "A photo and quote will appear here", body: "Each story will include the alumnus's name, school, district, and a short quote or video about how the residency changed their teaching." },
    { label: "Alumni story", title: "A photo and quote will appear here", body: "Alumni can submit their story through the network. The administrator reviews every submission before it is published." },
    { label: "Alumni story", title: "A photo and quote will appear here", body: "Stories will show the human impact of the residency model across Rwanda's primary schools." },
  ],
};

export type ModelSchool = {
  id: number;
  name: string;
  district: string;
  position: [number, number];
  mapQuery: string;
  address: string;
  locationIsApproximate: boolean;
  note?: string;
};

export const modelSchools: ModelSchool[] = [
  { id: 1, name: "GS Matimba", district: "Nyagatare", position: [-1.1192116, 30.4293638], mapQuery: "GS Matimba Nyagatare Rwanda", address: "Matimba, Nyagatare", locationIsApproximate: true },
  { id: 2, name: "GS Jean de la Mennais Kirambo", district: "Burera", position: [-1.5078282, 29.843203], mapQuery: "GS Jean de la Mennais Kirambo Burera Rwanda", address: "FRRV+V78, Unnamed Road, Kirambo", locationIsApproximate: false },
  { id: 3, name: "GS Byumba Catholique", district: "Gicumbi", position: [-1.5739545, 30.0547538], mapQuery: "GS Byumba Catholique Gicumbi Rwanda", address: "EPA Byumba, Byumba", locationIsApproximate: true },
  { id: 4, name: "GS Bihinga", district: "Gatsibo", position: [-1.6119493, 30.3823329], mapQuery: "GS Bihinga Gatsibo Rwanda", address: "99QJ+6WG, Kabarore", locationIsApproximate: true },
  { id: 5, name: "GS Akanzu", district: "Rwamagana", position: [-2.0310475, 30.3336315], mapQuery: "GS Akanzu Rwamagana Rwanda", address: "Akanzu Secondary School, Rwamagana", locationIsApproximate: true },
  { id: 6, name: "Rukara Model School", district: "Kayonza", position: [-1.8007845, 30.5034396], mapQuery: "Rukara Model School Kayonza Rwanda", address: "Rukara, Kayonza", locationIsApproximate: true },
  { id: 7, name: "GS Zaza A", district: "Ngoma", position: [-2.1547942, 30.4303954], mapQuery: "GS Zaza A Ngoma Rwanda", address: "Zaza, Ngoma", locationIsApproximate: false },
  { id: 8, name: "GS Mayange A", district: "Bugesera", position: [-2.1857909, 30.0958743], mapQuery: "GS Mayange A Bugesera Rwanda", address: "Mayange, Bugesera", locationIsApproximate: false },
  { id: 9, name: "GS St Jean Paul II", district: "Gisagara", position: [-2.6529852, 29.8352303], mapQuery: "ES Save Gisagara Rwanda", address: "Save, Gisagara", note: "Recently called ES Save", locationIsApproximate: true },
  { id: 10, name: "GS St Laurent Cyahinda", district: "Nyaruguru", position: [-2.7426028, 29.6127451], mapQuery: "GS St Laurent Cyahinda Nyaruguru Rwanda", address: "7J47+X35, Unnamed Road, Nyakizu", locationIsApproximate: false },
  { id: 11, name: "GS Mururu", district: "Rusizi", position: [-2.5067736, 28.8952211], mapQuery: "GS Mururu Rusizi Rwanda", address: "Mururu, Rusizi", locationIsApproximate: true },
  { id: 12, name: "GS Uwinkomo", district: "Nyamagabe", position: [-2.5028998, 29.4770416], mapQuery: "GS Uwinkomo Nyamagabe Rwanda", address: "Winkomo, Nyamagabe", locationIsApproximate: false },
  { id: 13, name: "GS Rubengera I", district: "Karongi", position: [-2.0424556, 29.4126085], mapQuery: "GS Rubengera I Karongi Rwanda", address: "Rubengera, Karongi", locationIsApproximate: false },
  { id: 14, name: "GS Muramba B", district: "Ngororero", position: [-1.7638062, 29.6151639], mapQuery: "GS Muramba B Ngororero Rwanda", address: "Muramba, Ngororero", locationIsApproximate: false },
  { id: 15, name: "GS St Etienne", district: "Muhanga", position: [-2.129946, 29.7774184], mapQuery: "GS St Etienne Muhanga Rwanda", address: "Shyogwe, Muhanga", locationIsApproximate: false },
  { id: 16, name: "G.S Umubano I", district: "Rubavu", position: [-1.681955, 29.253744], mapQuery: "GS Umubano I Rubavu Rwanda", address: "Umubano I, Rubavu", locationIsApproximate: false },
  { id: 17, name: "GS Nyarusange", district: "Rwamagana", position: [-1.9335036, 30.452974], mapQuery: "GS Nyarusange Rwanda", address: "3F83+H5X, Rwamagana", note: "Google Maps identifies Nyarusange Secondary School in Rwamagana; confirm this is the PTRP school.", locationIsApproximate: true },
];

export const hostColleges = [
  { name: "TTC Save", district: "Gisagara District", body: "One of the two colleges that hosted the residents." },
  { name: "TTC de la Salle Byumba", district: "Gicumbi District", body: "The second host college for the residency year." },
];

export const partners = [
  { name: "Ministry of Education", shortName: "MINEDUC", role: "Launched the pilot with partners", body: "Provided national leadership and coordination for the PTRP pilot.", url: "https://www.mineduc.gov.rw", logo: "/partners/mineduc.png" },
  { name: "Rwanda Basic Education Board", shortName: "REB", role: "National education partner and co-launcher of the pilot", body: "Supported curriculum alignment, school coordination, and quality assurance.", url: "https://www.reb.gov.rw", logo: "/partners/reb.png" },
  { name: "Florida State University, Learning Systems Institute", shortName: "FSU · LSI", role: "Academic and technical partner", body: "Contributed academic expertise, research, and technical support for the residency model.", url: "https://lsi.fsu.edu", logo: "/partners/fsu.png" },
  { name: "Inspire, Educate and Empower Rwanda", shortName: "IEE", role: "Implementing partner", body: "Supported implementation, training, and school-level delivery of the program.", url: "https://ieerwanda.org", logo: "/partners/iee.png" },
  { name: "Bridge2Rwanda", shortName: "B2R", role: "Program partner", body: "Contributed program development and partnership support.", url: "https://bridge2rwanda.org", logo: "/partners/bridge2rwanda.png" },
  { name: "RAINWATER Foundation", shortName: "RAINWATER", role: "Supporting partner", body: "Provided supporting funding and partnership for the pilot.", url: "https://rainwatercharitablefoundation.org", logo: "/partners/rainwater.png" },
];

export const newsPosts = [
  {
    slug: "celebrating-excellence-in-teacher-education",
    category: "Success Stories",
    date: "5 August 2024",
    title: "Celebrating Excellence in Teacher Education: The Success of the Primary Teacher Residency Program (PTRP)",
    imageUrl: "/gallery/gallery-01.jpg",
    imageCredit: "Photo: MINEDUC / PTRP",
    sourceName: "PTR Alumni Network & REB",
    sourceUrl: "https://www.youtube.com/watch?v=lC02vVJrMiE",
    excerpt: "On 5 August 2024, a remarkable milestone was celebrated in Rwanda's education sector as 100 Primary Teacher Residents graduated from the one-year Primary Teacher Residency Program.",
    body: [
      "On 5 August 2024, a remarkable milestone was celebrated in Rwanda's education sector as 100 Primary Teacher Residents graduated from the one-year Primary Teacher Residency Program.",
      "The commissioning ceremony was more than a celebration of graduation. It was a recognition of dedication, resilience, professional growth, and the collective commitment to transforming the quality of primary education in Rwanda.",
      "The successful completion of this pilot showed the importance of investing in teachers, strengthening professional competencies, and equipping educators with the knowledge, practical skills, and confidence to respond effectively to the diverse learning needs of pupils.",
      "Behind this achievement was a strong partnership involving the RAINWATER Foundation, Rwanda Basic Education Board (REB), Inspire, Educate and Empower Rwanda (IEE), Bridge2Rwanda, and Florida State University.",
      "Special recognition goes to the Teacher Residents, tutors, mentors, implementing partners, and all stakeholders. A nation that invests in its teachers invests in the future of its children. Together, let us continue to Inspire, Educate and Empower!",
    ],
    hashtags: ["#PTRP", "#PrimaryTeacherResidencyProgram", "#TeacherEducation", "#QualityEducation", "#TeacherProfessionalDevelopment", "#RwandaEducation", "#InvestInTeachers", "#TeachersMatter"],
  },
  {
    slug: "lsi-encouraging-results",
    category: "Announcements",
    date: "27 June 2024",
    title: "LSI reports encouraging results from the Primary Teacher Residency Program",
    imageUrl: "/gallery/gallery-04.jpg",
    imageCredit: "Photo: PTRP Archive",
    sourceName: "FSU Learning Systems Institute",
    sourceUrl: "https://lsi.fsu.edu/article/lsi-reports-encouraging-results-primary-teaching-residency-program-rwanda",
    excerpt: "Florida State University's Learning Systems Institute reported positive outcomes from the PTRP pilot, including strong performance in observed lessons and growth in literacy, mathematics, and science.",
    body: [
      "Florida State University's Learning Systems Institute reported encouraging results from the Primary Teacher Residency Program in Rwanda.",
      "More than 80 teacher residents received a performance rating of meets or exceeds expectations in all three observed lessons during term two.",
      "Residents continued to grow in literacy, mathematics, and science knowledge, skills, and attitudes, with increased confidence in teaching, English literacy, and ICT use.",
    ],
    hashtags: ["#PTRP", "#Research", "#TeacherEducation", "#RwandaEducation"],
  },
  {
    slug: "commissioning-ceremony-in-pictures",
    category: "Videos",
    date: "6 August 2024",
    title: "Commissioning ceremony in pictures and video",
    imageUrl: "/gallery/gallery-03.jpg",
    imageCredit: "Official Video: REB Rwanda",
    sourceName: "Rwanda Basic Education Board (REB)",
    sourceUrl: "https://www.youtube.com/watch?v=lC02vVJrMiE",
    excerpt: "Watch the official commissioning ceremony highlights as 100 Teacher Residents mark the end of their residency year and the beginning of their journey as PTRP alumni.",
    body: [
      "The commissioning ceremony brought together residents, tutors, mentors, partners, and education leaders to celebrate the first PTRP cohort.",
      "Official video coverage from Rwanda Basic Education Board and verified cohort photography are featured across the Videos and Gallery sections.",
    ],
    hashtags: ["#PTRP", "#Commissioning", "#Alumni", "#TeachersMatter"],
  },
];

export const newsCategories = ["All", "Events", "Training", "Success Stories", "Announcements", "Videos"];

export const newsIdeas = [
  "Alumni meetings and regional meet-ups",
  "Classroom success stories",
  "Workshops and professional learning",
  "School visits and peer learning",
  "New members joining the network",
  "Partner news and announcements",
  "Teaching tips and practical resources",
];

export const galleryAlbums = [
  {
    title: "Graduation and Commissioning",
    category: "Events and Celebrations",
    location: "Kigali",
    date: "5 August 2024",
    body: "The first PTRP cohort celebrates the completion of the 12-month residency year alongside MINEDUC, REB, and partners.",
    image: "/gallery/gallery-01.jpg",
    albumPhotos: [
      { src: "/gallery/gallery-01.jpg", alt: "Commissioned cohort of 100 PTRP resident teachers in Kigali" },
      { src: "/gallery/gallery-02.jpg", alt: "PTRP graduates in academic regalia on commissioning day" },
      { src: "/gallery/gallery-03.jpg", alt: "Commissioning keynote address celebrating PTRP residents" },
      { src: "/gallery/gallery-06.jpg", alt: "Resident teacher receiving PTRP completion certificate" },
      { src: "/gallery/gallery-07.jpg", alt: "PTRP graduate displaying official completion certificate" },
      { src: "/gallery/gallery-08.jpg", alt: "PTRP alumni smiling following the commissioning celebration" },
    ],
    videoUrl: "https://www.youtube.com/watch?v=lC02vVJrMiE",
    credit: "Photo: MINEDUC / REB Video",
    gradient: "from-[#0d2b55] via-[#1e5aa3] to-[#7bc2a3]",
  },
  {
    title: "Official Pilot Launch",
    category: "Program Announcements",
    location: "Kigali · REB Headquarters",
    date: "4 October 2023",
    body: "Launch of the post-TTC residency program led by MINEDUC and REB with national and international partners.",
    image: "/storage/ptrp-pilot-launch.jpg",
    albumPhotos: [
      { src: "/storage/ptrp-pilot-launch.jpg", alt: "Official PTRP pilot launch assembly in Kigali" },
      { src: "/storage/ptrp-residents-1.jpg", alt: "MINEDUC, REB, and partner representatives at the launch panel" },
    ],
    videoUrl: "https://www.youtube.com/watch?v=NtoXkfmJCzo",
    credit: "Photo: MINEDUC",
    gradient: "from-[#122b49] via-[#315f6a] to-[#e0a74e]",
  },
  {
    title: "Residency at TTC Save",
    category: "Teacher Residency Experiences",
    location: "TTC Save · Gisagara District",
    date: "2023 – 2024",
    body: "Classroom learning, English proficiency development, and guided practice hosted at TTC Save for 50 resident teachers.",
    image: "/storage/ptrp-residents-1.jpg",
    albumPhotos: [
      { src: "/storage/ptrp-residents-1.jpg", alt: "PTRP cohort sessions and launch briefings" },
      { src: "/gallery/gallery-05.jpg", alt: "Education leaders and TTC coordinators with residents" },
    ],
    credit: "Photo: MINEDUC",
    gradient: "from-[#122b49] via-[#315f6a] to-[#e0a74e]",
  },
  {
    title: "Residency at TTC de la Salle Byumba",
    category: "Teacher Residency Experiences",
    location: "TTC de la Salle Byumba · Gicumbi District",
    date: "2023 – 2024",
    body: "Residents learn and teach alongside TTC tutors and mentors in Gicumbi District.",
    image: "/storage/ptrp-residents-2.jpg",
    albumPhotos: [
      { src: "/storage/ptrp-residents-2.jpg", alt: "Resident teacher addressing colleagues during a residency workshop" },
      { src: "/gallery/gallery-04.jpg", alt: "PTRP resident teachers reviewing pedagogical guides" },
    ],
    credit: "Photo: MINEDUC",
    gradient: "from-[#0d2b55] via-[#5c3d75] to-[#e7834c]",
  },
  {
    title: "Model School Practice",
    category: "Model Schools",
    location: "17 Model Primary Schools",
    date: "2023 – 2024",
    body: "60% guided teaching practicum across primary demonstration classrooms with mentor coaching.",
    image: "/storage/ptrp-residents-3.jpg",
    albumPhotos: [
      { src: "/storage/ptrp-residents-3.jpg", alt: "PTRP cohort collaborating on classroom instructional practice" },
      { src: "/gallery/gallery-09.jpg", alt: "Primary Teacher Residency cohort group portrait" },
    ],
    videoUrl: "https://www.youtube.com/watch?v=EeTA_WE6Vvs",
    credit: "Photo: MINEDUC / Isomo",
    gradient: "from-[#183c55] via-[#1f7c70] to-[#8cc7a6]",
  },
  {
    title: "Training and Workshops",
    category: "Professional Development",
    location: "TTC Save & TTC Byumba",
    date: "Residency Year",
    body: "Two-week tutor trainings and continuous workshops in pedagogy, English literacy, digital skills, and CBC delivery.",
    image: "/gallery/gallery-10.jpg",
    albumPhotos: [
      { src: "/gallery/gallery-10.jpg", alt: "PTRP educators participating in interactive workshop sessions" },
      { src: "/gallery/gallery-11.jpg", alt: "Educators engaged in peer learning briefings" },
    ],
    credit: "Photo: PTRP / IEE Archive",
    gradient: "from-[#0d2b55] via-[#1e5aa3] to-[#7bc2a3]",
  },
  {
    title: "Official Video Stories",
    category: "Community Engagement",
    location: "YouTube · @resident_teachers",
    date: "2023 – 2026",
    body: "Verified cohort celebrations, commissioning remarks, and partner documentaries hosted on official YouTube channels.",
    image: "/gallery/gallery-11.jpg",
    albumPhotos: [
      { src: "/gallery/gallery-11.jpg", alt: "PTRP educators celebrating milestones together" },
    ],
    videoUrl: "https://youtu.be/kDFHWe75e-I",
    credit: "Video: @resident_teachers · REB · Isomo · LSIFSU",
    gradient: "from-[#0d2b55] via-[#5c3d75] to-[#e7834c]",
  },
];

export const galleryRules = [
  "Only upload content you have permission to share.",
  "Get consent before posting photos of pupils.",
  "Include a title, date, and school with every upload.",
  "All submissions are reviewed and approved by an administrator.",
];

export const alumniFields = [
  "Name",
  "Photo",
  "Host TTC",
  "Model school",
  "District",
  "Graduation year",
  "Short bio",
  "Optional contact link",
];

export const resourceCategories = [
  "Lesson plans and teaching materials",
  "English language and digital literacy",
  "Student-centred and inquiry-based teaching",
  "Program documents and reports",
  "Alumni newsletters",
];

export const resources = [
  { title: "Learner-Centred Lesson Plan Template", type: "Lesson Plan", category: "Lesson plans and teaching materials", file: "TXT · planning template", href: "/resources/lesson-plan-template.txt" },
  { title: "Competency-Based Curriculum Quick Guide", type: "Guide", category: "Program documents and reports", file: "TXT · quick guide", href: "/resources/cbc-quick-guide.txt" },
  { title: "English Language in the Primary Classroom", type: "Guide", category: "English language and digital literacy", file: "TXT · classroom guide", href: "/resources/english-in-the-classroom.txt" },
  { title: "ICT Integration Quick Start Guide", type: "Guide", category: "English language and digital literacy", file: "TXT · quick start", href: "/resources/ict-quick-start.txt" },
  { title: "Inquiry-Based Teaching Toolkit", type: "Toolkit", category: "Student-centred and inquiry-based teaching", file: "TXT · practical toolkit", href: "/resources/inquiry-based-teaching.txt" },
  { title: "Inclusive Education Strategies", type: "Guide", category: "Student-centred and inquiry-based teaching", file: "TXT · inclusion guide", href: "/resources/inclusive-education.txt" },
  { title: "Mentor Teacher Handbook", type: "Handbook", category: "Program documents and reports", file: "TXT · mentor handbook", href: "/resources/mentor-handbook.txt" },
  { title: "PTR Alumni Network Newsletter · Issue 1", type: "Newsletter", category: "Alumni newsletters", file: "TXT · network newsletter", href: "/resources/alumni-newsletter-1.txt" },
];

export const joinContent = {
  headline: "Join the PTR Alumni Network",
  intro: "Are you a graduate of the Primary Teacher Residency Program? Join your fellow alumni to share ideas, find support, and be part of the story of improving education in Rwanda.",
  fields: [
    "Full name",
    "Phone",
    "Email",
    "Host TTC (Save or de la Salle Byumba)",
    "Model school",
    "District",
    "Graduation year",
    "Short bio",
    "Photo (optional)",
    "Consent to appear in the directory",
  ],
  contact: {
    email: "info@ptr.rw",
    phone: "Phone to be confirmed",
    address: "Kigali, Rwanda · Office location to be confirmed",
    note: "Email is the confirmed contact channel. Phone and office details will be published after verification. Social media links are live below.",
  },
};

export const copy = {
  en: {
    nav: {
      login: "Portal Sign In",
      menu: "Open navigation",
      close: "Close navigation",
      languageNote: "Navigation, home hero, and footer copy are available in English, Kinyarwanda, and French.",
    },
    hero: {
      eyebrow: "PTR Alumni Network · Rwanda",
      title: "Celebrating Excellence in Teacher Education",
      body: "The alumni network of the Primary Teacher Residency Program (PTRP), working together for quality primary education in Rwanda.",
      primary: "Join the Network",
      secondary: "Watch Our Story",
      note: "Inspire, Educate and Empower.",
    },
    footer: {
      description: "The alumni network of the Primary Teacher Residency Program (PTRP), connecting resident teachers and model schools across Rwanda.",
      privacy: "Privacy policy",
      terms: "Terms of use",
      copyright: "© PTR Alumni Network · Inspire, Educate and Empower.",
    },
  },
  rw: {
    nav: {
      login: "Injira muri Portal",
      menu: "Fungura ibikubiyemo",
      close: "Funga ibikubiyemo",
      languageNote: "Ibice by'ibanze (ibikubiyemo, intangiriro n'impera y'urubuga) biri mu Kinyarwanda; ibindi bice biri mu Cyongereza.",
    },
    hero: {
      eyebrow: "PTR Alumni Network · Rwanda",
      title: "Kwizihiza Ubuhanga mu Burezi bw'Abarimu",
      body: "Urusobe rw'abarangije Gahunda y'Abarezi bigisha mu mashuri (PTRP), bakorana mu guteza imbere ireme ry'uburezi bw'ibanze mu Rwanda.",
      primary: "Injira mu Rusobe",
      secondary: "Reba Inkuru Yacu",
      note: "Inspire, Educate and Empower.",
    },
    footer: {
      description: "Urusobe rw'abarangije Gahunda y'Abarezi bigisha mu mashuri (PTRP), buhuza abarezi n'amashuri y'intangarugero mu Rwanda.",
      privacy: "Amabwiriza y'ibanga",
      terms: "Amategeko yo gukoresha",
      copyright: "© PTR Alumni Network · Inspire, Educate and Empower.",
    },
  },
  fr: {
    nav: {
      login: "Connexion Portail",
      menu: "Ouvrir la navigation",
      close: "Fermer la navigation",
      languageNote: "La navigation, l'accueil principal et le pied de page sont traduits ; le reste du contenu demeure en anglais.",
    },
    hero: {
      eyebrow: "PTR Alumni Network · Rwanda",
      title: "Célébrer l'excellence dans la formation des enseignants",
      body: "Le réseau des anciens du Programme de résidence des enseignants du primaire (PTRP), uni pour une éducation primaire de qualité au Rwanda.",
      primary: "Rejoindre le réseau",
      secondary: "Voir notre histoire",
      note: "Inspire, Educate and Empower.",
    },
    footer: {
      description: "Le réseau des anciens du Programme de résidence des enseignants du primaire (PTRP), reliant les enseignants résidents et les écoles modèles au Rwanda.",
      privacy: "Politique de confidentialité",
      terms: "Conditions d'utilisation",
      copyright: "© PTR Alumni Network · Inspire, Educate and Empower.",
    },
  },
};

export const sectionMeta: Record<string, { eyebrow: string; title: string; description: string; icon: LucideIcon; demo: string }> = {
  "/about": { eyebrow: "About the Program", title: "A 12-month residency that prepared 100 teachers for Rwanda's classrooms.", description: "What PTRP is, how it worked, what residents learned and received, where it took place, who launched it, and the journey from resident to alumnus.", icon: HeartHandshake, demo: "Program facts · Official sources" },
  "/network": { eyebrow: "Model Schools", title: "Our 17 model schools", description: "Primary demonstration schools where residents put what they learned into practice through guided teaching, with mentors beside them.", icon: MapPinned, demo: "School list · Two districts to confirm" },
  "/impact": { eyebrow: "Impact in Education Today", title: "From Residents to Education Leaders", description: "The PTRP pilot showed why investing in teachers matters. Meet the focus areas, results, and alumni stories shaping the next chapter.", icon: ChartNoAxesCombined, demo: "Impact data · Awaiting verified figures" },
  "/news": { eyebrow: "News & Activities", title: "What We Are Doing", description: "Events, training, success stories, announcements, and videos from the PTR Alumni Network.", icon: MessageCircle, demo: "News archive · Updated by administrators" },
  "/gallery": { eyebrow: "Gallery", title: "Our Journey in Pictures and Videos", description: "Albums from graduation, the residency at both host colleges, model school practice, training, and alumni events.", icon: Camera, demo: "Approved media · Consent required" },
  "/videos": { eyebrow: "Official Videos", title: "PTRP Videos & Ceremonies Archive", description: "Watch verified videos from the PTRP Alumni Network YouTube channel, Rwanda Basic Education Board, Isomo Academy, and FSU Learning Systems Institute.", icon: Camera, demo: "Official YouTube embeds" },
  "/alumni": { eyebrow: "Alumni Directory", title: "Meet Our Alumni", description: "Find PTRP alumni by name, district, or model school. Members control what contact information is public.", icon: UsersRound, demo: "Directory preview · Profiles awaiting members" },
  "/resources": { eyebrow: "Resources", title: "Learn, Teach, Share", description: "Lesson plans, teaching materials, English and digital literacy guides, program documents, and alumni newsletters.", icon: BookOpen, demo: "Resource library · Demo files" },
  "/partners": { eyebrow: "Partners", title: "Together, We Make Teachers Matter", description: "PTRP was made possible by a strong partnership of government, universities, and education organizations that share one belief: investing in teachers improves learning for children.", icon: Handshake, demo: "Partner information · Official sources" },
  "/contact": { eyebrow: "Join & Contact", title: "Join the PTR Alumni Network", description: "Are you a PTRP graduate? Join your fellow alumni to share ideas, find support, and be part of the story of improving education in Rwanda.", icon: Globe2, demo: "Membership form · Contact details pending" },
  "/team": { eyebrow: "Program Team", title: "PTRP Program Coordinators & Mentors", description: "Meet the program coordinators and mentors who guide resident teachers through the Primary Teacher Residency Program.", icon: Building2, demo: "Coordinator and mentor profiles" },
  "/activities": { eyebrow: "Activities & Updates", title: "A living record of practice in motion", description: "Approved classroom teaching, lesson planning, mentorship, professional development, ICT, STEM, and school events.", icon: Activity, demo: "Activities feed · Demo content" },
  "/practices": { eyebrow: "Best Teaching Practices", title: "A field guide made by teachers, for teachers", description: "Discover practices with the context, steps, resources, evidence, and lessons learned needed to make an idea useful beyond one classroom.", icon: Lightbulb, demo: "Knowledge-sharing library · Demo content" },
};

export const stats = keyNumbers;

// ============================================================
// Program Coordinators & Mentors
// ============================================================
export type ProgramRole = "coordinator" | "mentor";

export type ProgramTeamMember = {
  id: number;
  fullName: string;
  organization: string;
  role: ProgramRole;
  email: string | null;
  phone: string | null;
  photoUrl: string | null;
  bio: string | null;
  responsibilities: string | null;
  displayOrder: number;
  isVisible: boolean;
  status: "draft" | "published";
  createdAt: string | null;
  updatedAt: string | null;
};

export const programTeamPlaceholders: ProgramTeamMember[] = [
  {
    id: 1,
    fullName: "Br. BIZIYAREMYE Ferdinand",
    organization: "TTC De La Salle Byumba",
    role: "coordinator",
    email: null,
    phone: "+250 789 139 618",
    photoUrl: null,
    bio: null,
    responsibilities: "Coordinator of PTRP",
    displayOrder: 1,
    isVisible: true,
    status: "published",
    createdAt: null,
    updatedAt: null,
  },
  {
    id: 2,
    fullName: "Br. Elias Nshimiyimana",
    organization: "SAVE",
    role: "coordinator",
    email: "nshimiyimanaelias52@gmail.com",
    phone: "+250 781 418 869",
    photoUrl: null,
    bio: null,
    responsibilities: "Coordinator of PTRP",
    displayOrder: 2,
    isVisible: true,
    status: "published",
    createdAt: null,
    updatedAt: null,
  },
  {
    id: 3,
    fullName: "[Mentor Name - De La Salle]",
    organization: "De La Salle",
    role: "mentor",
    email: null,
    phone: null,
    photoUrl: null,
    bio: "Program mentor for resident teachers at De La Salle. Contact details and biography to be completed by the program administrator.",
    responsibilities: "Mentor resident teachers during guided classroom practice.",
    displayOrder: 1,
    isVisible: true,
    status: "draft",
    createdAt: null,
    updatedAt: null,
  },
  {
    id: 4,
    fullName: "[Mentor Name - De La Salle]",
    organization: "De La Salle",
    role: "mentor",
    email: null,
    phone: null,
    photoUrl: null,
    bio: "Program mentor for resident teachers at De La Salle. Contact details and biography to be completed by the program administrator.",
    responsibilities: "Mentor resident teachers during guided classroom practice.",
    displayOrder: 2,
    isVisible: true,
    status: "draft",
    createdAt: null,
    updatedAt: null,
  },
  {
    id: 5,
    fullName: "[Mentor Name - SAVE]",
    organization: "SAVE",
    role: "mentor",
    email: null,
    phone: null,
    photoUrl: null,
    bio: "Program mentor for resident teachers at SAVE. Contact details and biography to be completed by the program administrator.",
    responsibilities: "Mentor resident teachers during guided classroom practice.",
    displayOrder: 1,
    isVisible: true,
    status: "draft",
    createdAt: null,
    updatedAt: null,
  },
  {
    id: 6,
    fullName: "[Mentor Name - SAVE]",
    organization: "SAVE",
    role: "mentor",
    email: null,
    phone: null,
    photoUrl: null,
    bio: "Program mentor for resident teachers at SAVE. Contact details and biography to be completed by the program administrator.",
    responsibilities: "Mentor resident teachers during guided classroom practice.",
    displayOrder: 2,
    isVisible: true,
    status: "draft",
    createdAt: null,
    updatedAt: null,
  },
];

export const coordinatorsPlaceholder = programTeamPlaceholders.filter((m) => m.role === "coordinator");
export const mentorsPlaceholder = programTeamPlaceholders.filter((m) => m.role === "mentor");

export const featureTiles = [
  { icon: UsersRound, title: "Alumni directory", body: "Find PTRP graduates across Rwanda.", href: "/alumni", accent: "mint" },
  { icon: School, title: "Model schools", body: "Explore the 17 demonstration schools.", href: "/network", accent: "blue" },
  { icon: BookOpen, title: "Resources", body: "Lesson plans, guides, and reports.", href: "/resources", accent: "gold" },
];

export const activityCards = [
  { type: "FIELD NOTE", title: "Learning circles that turn reflection into action", meta: "Professional development · DEMO DATA", icon: MessageCircle, color: "blue" },
  { type: "CLASSROOM", title: "A lesson planned around every learner's voice", meta: "Learner-centred pedagogy · DEMO DATA", icon: NotebookTabs, color: "green" },
  { type: "NETWORK", title: "Peer coaching across school communities", meta: "Mentorship & collaboration · DEMO DATA", icon: Handshake, color: "orange" },
];

export const practiceCards = [
  { title: "Make thinking visible", category: "Learner-centred pedagogy", body: "A practical routine for helping pupils explain, compare, and build on one another's ideas.", icon: Sparkles },
  { title: "Design for participation", category: "Inclusive education", body: "Simple planning prompts that help more learners enter the lesson with confidence.", icon: HeartHandshake },
  { title: "Teach with what is around you", category: "STEM & practical learning", body: "Turn everyday materials into invitations to observe, test, and make sense of the world.", icon: BookOpen },
];

export const galleryPhotos = [
  { src: "/gallery/gallery-01.jpg", alt: "Commissioned cohort of 100 PTRP resident teachers with institutional partners in Kigali" },
  { src: "/gallery/gallery-02.jpg", alt: "Graduates of the Primary Teacher Residency Program in academic regalia" },
  { src: "/gallery/gallery-03.jpg", alt: "Education leader delivering remarks during the PTRP commissioning ceremony" },
  { src: "/gallery/gallery-04.jpg", alt: "PTRP resident teachers collaborating over teaching and learning materials" },
  { src: "/gallery/gallery-05.jpg", alt: "Programme coordinators, mentors, and PTRP educators gathered together" },
  { src: "/gallery/gallery-06.jpg", alt: "Resident teacher receiving an official PTRP completion certificate" },
  { src: "/gallery/gallery-07.jpg", alt: "PTRP graduate proudly displaying completion certification" },
  { src: "/gallery/gallery-08.jpg", alt: "Graduates of the Primary Teacher Residency Program smiling after commissioning" },
  { src: "/gallery/gallery-09.jpg", alt: "PTRP cohort educators collaborating across demonstration schools" },
  { src: "/gallery/gallery-10.jpg", alt: "Resident educators engaged in collaborative workshop activities" },
  { src: "/gallery/gallery-11.jpg", alt: "Educators participating in a PTRP network briefing and celebration" },
  { src: "/storage/ptrp-pilot-launch.jpg", alt: "Official PTRP pilot launch assembly in Kigali (4 October 2023) · Photo: MINEDUC" },
  { src: "/storage/ptrp-residents-1.jpg", alt: "Institutional partners from MINEDUC, REB, FSU, IEE, Bridge2Rwanda, and Rainwater at launch · Photo: MINEDUC" },
  { src: "/storage/ptrp-residents-2.jpg", alt: "Resident teacher speaking during a PTRP workshop · Photo: MINEDUC" },
  { src: "/storage/ptrp-residents-3.jpg", alt: "PTRP cohort collaborative learning workshop · Photo: MINEDUC" },
];

export const galleryItems = galleryAlbums;
export const participatingSchools = modelSchools;

// ============================================================
// Resident Teachers Directory types and constants
// ============================================================
export type ResidentTeacherStatus = "pending" | "approved" | "published" | "rejected" | "unpublished";

export type ResidentTeacher = {
  id: number;
  fullName: string;
  email: string;
  phone: string | null;
  gender: string | null;
  modelSchool: string | null;
  position: string | null;
  bestPractice: string | null;
  bestPracticeDescription: string | null;
  subjects: string | null;
  skills: string | null;
  contributions: string | null;
  bio: string | null;
  photoUrl: string | null;
  status: ResidentTeacherStatus;
  isFeatured: boolean;
  isAlumni: boolean;
  displayOrder: number;
  submittedAt: string | null;
  reviewedAt: string | null;
  reviewedBy: number | null;
  publishedAt: string | null;
  createdAt: string | null;
  updatedAt: string | null;
  bestPractices?: ResidentBestPractice[];
};

export const featuredHonoreProfileSlug = "featured-honore";

export const featuredHonoreTuyishime: ResidentTeacher = {
  id: 0,
  fullName: "Honore Tuyishime",
  email: "tuyishimehonore63@gmail.com",
  phone: "0791684429",
  gender: null,
  modelSchool: "Rukara Model School",
  position: "Program Designer, ICT Integration in Education Practitioner, and Website Manager",
  bestPractice: "ICT Integration in Education",
  bestPracticeDescription: "Designed and developed the 21st Century Lesson Plan Generator, a digital platform supporting teachers in creating competency-based, learner-centred lesson plans.",
  subjects: "ICT Integration in Education, Competency-Based Education, Learner-Centred Lesson Planning",
  skills: "Program Design, Educational Technology, Website Management, Digital Learning",
  contributions: "Designed and developed the 21st Century Lesson Plan Generator, a digital platform supporting teachers in creating competency-based, learner-centred lesson plans.",
  bio: "Honore Tuyishime is a Resident Teacher at Rukara Model School and a PTRP Alumni Network member. As a program designer, ICT integration practitioner, and website manager, he brings technology and practical digital tools into teacher development.",
  photoUrl: "honore-tuyishime.png",
  status: "published",
  isFeatured: true,
  isAlumni: true,
  displayOrder: -10000,
  submittedAt: null,
  reviewedAt: null,
  reviewedBy: null,
  publishedAt: null,
  createdAt: null,
  updatedAt: null,
};

export function residentTeacherPhotoUrl(photoUrl: string | null | undefined): string | null {
  if (!photoUrl) return null;
  const resolvedUrl = resolveMediaUrl(photoUrl) ?? photoUrl;
  if (/^(?:[a-z][a-z\d+.-]*:|\/|#)/i.test(resolvedUrl)) return resolvedUrl;
  return `${import.meta.env.BASE_URL}${resolvedUrl.replace(/^\.\/+/, "")}`;
}

export type ResidentBestPractice = {
  id: number;
  teacherId: number;
  title: string;
  category: string;
  description: string;
  mediaUrl: string | null;
  mediaType: string | null;
  publishedAt: string | null;
  createdAt: string | null;
  updatedAt: string | null;
};

export const residentTeacherStatusLabels: Record<ResidentTeacherStatus, string> = {
  pending: "Pending Review",
  approved: "Approved",
  published: "Published",
  rejected: "Rejected",
  unpublished: "Unpublished",
};

export const residentTeacherStatusColors: Record<ResidentTeacherStatus, string> = {
  pending: "bg-amber-50 text-amber-800 border border-amber-200/80",
  approved: "bg-sky-50 text-sky-800 border border-sky-200/80",
  published: "bg-emerald-50 text-emerald-800 border border-emerald-200/80",
  rejected: "bg-rose-50 text-rose-800 border border-rose-200/80",
  unpublished: "bg-slate-100 text-slate-700 border border-slate-200/80",
};

export const bestPracticeCategories = [
  "ICT Integration in Education",
  "Learner-Centred Teaching",
  "Competency-Based Education",
  "Project-Based Learning",
  "Inclusive Education",
  "Assessment for Learning",
  "Collaborative Learning",
  "Classroom Management",
  "Digital Learning Resources",
  "Innovative Teaching Strategies",
];
