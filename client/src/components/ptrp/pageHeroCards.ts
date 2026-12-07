export interface PageHeroHighlightCard {
  title: string;
  body: string;
  href?: string;
  linkLabel?: string;
}

export const PAGE_HERO_CARDS: Record<string, PageHeroHighlightCard[]> = {
  home: [
    {
      title: "Primary Teacher Residency",
      body: "A 12-month post-TTC program combining 40% structured pedagogical instruction at TTC Save & TTC de la Salle Byumba with 60% guided teaching practice.",
      href: "/about",
      linkLabel: "About the program",
    },
    {
      title: "17 Model Primary Schools",
      body: "Primary demonstration schools nationwide where 100 teacher residents practiced learner-centred instruction, English fluency, and ICT integration.",
      href: "/network",
      linkLabel: "Explore 17 schools",
    },
    {
      title: "100 Commissioned Alumni",
      body: "Commissioned on 5 August 2024 in Kigali, PTRP graduates teach across Rwanda and collaborate through the PTR Alumni Network.",
      href: "/impact",
      linkLabel: "View impact",
    },
  ],
  about: [
    {
      title: "Residency Structure",
      body: "40% classroom instruction in modern pedagogy paired with 60% supervised teaching practicum in primary demonstration schools.",
      href: "/network",
      linkLabel: "Demonstration network",
    },
    {
      title: "Two Host Colleges",
      body: "50 resident teachers trained at TTC Save (Gisagara District) and 50 at TTC de la Salle Byumba (Gicumbi District).",
      href: "/team",
      linkLabel: "Meet coordinators",
    },
    {
      title: "Competency-Based Delivery",
      body: "Focused on English language proficiency, digital literacy with dedicated laptops, and inquiry-based primary teaching.",
      href: "/resources",
      linkLabel: "Teaching resources",
    },
  ],
  network: [
    {
      title: "Nationwide Demonstration Reach",
      body: "17 primary demonstration schools partnering with Teacher Training Colleges to mentor prospective teachers inside real classrooms.",
      href: "#school-map",
      linkLabel: "Open interactive map",
    },
    {
      title: "Guided Mentorship",
      body: "Experienced mentor teachers and TTC tutors coach residents daily on lesson planning, learner engagement, and assessment.",
      href: "/team",
      linkLabel: "Mentorship team",
    },
    {
      title: "Verified Directions & Profiles",
      body: "Filter model schools by district, inspect OpenStreetMap coordinates, and review tagged school activities.",
      href: "#school-list",
      linkLabel: "Browse directory",
    },
  ],
  impact: [
    {
      title: "Commissioned 5 August 2024",
      body: "100 Primary Teacher Residents successfully completed the pilot residency and transitioned into Rwandan primary classrooms.",
      href: "/residents",
      linkLabel: "Meet residents",
    },
    {
      title: "English & Digital Gains",
      body: "Isomo reported residents advanced an average of four English grade levels, with 99 of 100 reaching CEFR B1 proficiency or higher.",
      href: "/news",
      linkLabel: "Read partner reports",
    },
    {
      title: "Data Transparency",
      body: "Every figure published by the PTR Alumni Network cites its institutional source and invites verified classroom evidence.",
      href: "/contact",
      linkLabel: "Submit evidence",
    },
  ],
  news: [
    {
      title: "Official Partner Releases",
      body: "Verified announcements from MINEDUC, REB, FSU Learning Systems Institute, and Isomo Academy documenting PTRP milestones.",
      href: "#updates",
      linkLabel: "Browse updates",
    },
    {
      title: "Success Stories & Briefings",
      body: "Coverage of commissioning ceremonies, TTC training workshops, and peer-learning circles across the cohort.",
      href: "/videos",
      linkLabel: "Watch videos",
    },
    {
      title: "Alumni Submissions",
      body: "Graduates and school mentors can submit classroom stories and school events for administrator verification and publishing.",
      href: "/contact",
      linkLabel: "Submit story",
    },
  ],
  gallery: [
    {
      title: "Curated Event Albums",
      body: "Organized photography from the 4 October 2023 pilot launch, TTC workshops, model school practice, and Kigali commissioning.",
      href: "#albums",
      linkLabel: "View albums",
    },
    {
      title: "Verified Community Photos",
      body: "Every photograph preserves institutional credit to MINEDUC, REB, IEE, and verified PTRP community contributors.",
      href: "#photos",
      linkLabel: "Browse gallery",
    },
    {
      title: "Safeguarding & Consent",
      body: "All submitted images and pupil-related media undergo consent checks and administrator approval before publication.",
      href: "/contact",
      linkLabel: "Contribute media",
    },
  ],
  videos: [
    {
      title: "Official Network Channel",
      body: "Direct embeds from the official PTRP Alumni Network YouTube channel (@resident_teachers) capturing cohort milestones.",
      href: "#theater",
      linkLabel: "Watch featured",
    },
    {
      title: "REB & Partner Coverage",
      body: "Ceremony broadcasts and program documentaries from Rwanda Basic Education Board, Isomo Academy, and FSU LSI.",
      href: "/impact",
      linkLabel: "Program impact",
    },
    {
      title: "Attribution & Sync",
      body: "Videos stream strictly via official platform embeds with original source attribution and administrator moderation.",
      href: "/gallery",
      linkLabel: "Photo gallery",
    },
  ],
  alumni: [
    {
      title: "Cohort of 100 Graduates",
      body: "Connect with PTRP alumni commissioned across Rwanda's districts after completing residency training in Gisagara and Gicumbi.",
      href: "/residents",
      linkLabel: "Resident directory",
    },
    {
      title: "School & District Lookup",
      body: "Filter verified alumni records by placement school, district, host Teacher Training College, or teaching focus.",
      href: "/network",
      linkLabel: "Model schools",
    },
    {
      title: "Member Privacy Control",
      body: "Alumni decide which public contact details appear after submitting the official registration & consent form.",
      href: "/register-resident",
      linkLabel: "Register profile",
    },
  ],
  residents: [
    {
      title: "Resident Teacher Profiles",
      body: "Discover verified educators showcasing best classroom practices, ICT integration initiatives, and school leadership.",
      href: "/register-resident",
      linkLabel: "Register as resident",
    },
    {
      title: "Best Teaching Practices",
      body: "Explore practical classroom routines authored by residents in numeracy, literacy, inclusive education, and digital tools.",
      href: "/resources",
      linkLabel: "Open resources",
    },
    {
      title: "Verified Directory Review",
      body: "Public profiles pass administrator verification to ensure authentic representation across all 17 demonstration schools.",
      href: "/alumni",
      linkLabel: "Alumni directory",
    },
  ],
  team: [
    {
      title: "Program Coordinators",
      body: "Institutional coordinators overseeing TTC residency delivery at TTC Save in Gisagara and TTC de la Salle Byumba in Gicumbi.",
      href: "/about",
      linkLabel: "About residency",
    },
    {
      title: "School Mentors",
      body: "Dedicated primary school mentors guiding 60% classroom practicums across the 17 model demonstration schools.",
      href: "/network",
      linkLabel: "Model schools",
    },
    {
      title: "Coalition Governance",
      body: "Academic and operational leadership connecting MINEDUC, REB, FSU LSI, IEE Rwanda, Bridge2Rwanda, and partners.",
      href: "/partners",
      linkLabel: "View partners",
    },
  ],
  resources: [
    {
      title: "Classroom Guides & Templates",
      body: "Competency-Based Curriculum lesson templates, inclusive learning prompts, and inquiry-based teaching toolkits.",
      href: "/residents",
      linkLabel: "Practice authors",
    },
    {
      title: "English & ICT Integration",
      body: "Fast, low-bandwidth digital literacy guides and primary classroom English support tailored for Rwandan educators.",
      href: "/impact",
      linkLabel: "See outcomes",
    },
    {
      title: "Mentor Handbooks",
      body: "Observation checklists and coaching tools designed for TTC tutors and model primary school mentors.",
      href: "/team",
      linkLabel: "Program team",
    },
  ],
  partners: [
    {
      title: "MINEDUC & REB",
      body: "National policy leadership and basic education coordination aligning the residency with Rwanda's Competency-Based Curriculum.",
      href: "/about",
      linkLabel: "Pilot launch",
    },
    {
      title: "FSU LSI & IEE Rwanda",
      body: "Academic research, evidence-based pedagogy, tutor professional development, and school-level implementation delivery.",
      href: "/impact",
      linkLabel: "Research results",
    },
    {
      title: "Bridge2Rwanda, Isomo & Rainwater",
      body: "Technical collaboration, English proficiency acceleration, and catalytic grant support for Rwanda's teacher cohort.",
      href: "/contact",
      linkLabel: "Partner with us",
    },
  ],
  contact: [
    {
      title: "Alumni Membership Registration",
      body: "Complete the interactive A4 membership application to verify your PTRP graduation details and join the directory.",
      href: "/register-resident",
      linkLabel: "Resident A4 form",
    },
    {
      title: "Institutional Correspondence",
      body: "Send partnership inquiries, media contributions, or directory corrections directly to PTRP network administration.",
      href: "/portal",
      linkLabel: "Portal sign in",
    },
    {
      title: "Official Social Channels",
      body: "Stay connected across YouTube, Facebook, Instagram, Threads, X, TikTok, and LinkedIn community feeds.",
      href: "/videos",
      linkLabel: "Videos & channels",
    },
  ],
  "register-resident": [
    {
      title: "Official A4 Registration",
      body: "Interactive institutional registration document capturing host TTC, model school placement, subjects, and signature.",
      href: "/residents",
      linkLabel: "View directory",
    },
    {
      title: "Draft Save & Resume",
      body: "Save progress securely and complete supporting documentation before submitting for administrator verification.",
      href: "/portal",
      linkLabel: "Track submission",
    },
    {
      title: "Public Consent First",
      body: "Profiles are reviewed by administrators before appearing publicly on the Resident Teachers directory.",
      href: "/contact",
      linkLabel: "Questions & help",
    },
  ],
  "resident-teacher": [
    {
      title: "Verified Educator Record",
      body: "Official resident teacher placement, subjects taught, skills, and institutional background across model schools.",
      href: "/residents",
      linkLabel: "All residents",
    },
    {
      title: "Published Teaching Practices",
      body: "Classroom strategies and innovations documented during the 12-month Primary Teacher Residency Program.",
      href: "/resources",
      linkLabel: "Teaching resources",
    },
    {
      title: "Connect With Alumni",
      body: "Collaborate with peers across districts through verified PTR Alumni Network communication channels.",
      href: "/alumni",
      linkLabel: "Alumni network",
    },
  ],
  practices: [
    {
      title: "Verified Classroom Innovations",
      body: "Peer-reviewed teaching strategies, learner-centred routines, and CBC adaptations shared by PTRP residents.",
      href: "/resident-portal",
      linkLabel: "Submit a practice",
    },
    {
      title: "Searchable by School & Subject",
      body: "Filter classroom practices by model school, grade level, subject, and residency cohort.",
      href: "/network",
      linkLabel: "Explore 17 schools",
    },
    {
      title: "Educator Discussions",
      body: "Approved resident teachers collaborate and share adaptations directly beneath published practices.",
      href: "/residents",
      linkLabel: "Meet residents",
    },
  ],
  "resident-portal": [
    {
      title: "Approved Resident Access",
      body: "Dedicated workspace activated only after administrator verification of your PTRP registration.",
      href: "/practices",
      linkLabel: "Best Practices Library",
    },
    {
      title: "Educator Profile & Privacy",
      body: "Update permitted details, portrait, supporting records, and control public directory consent.",
      href: "/residents",
      linkLabel: "Public directory",
    },
    {
      title: "Share Classroom Evidence",
      body: "Draft, attach resources, and submit teaching innovations for administrator moderation.",
      href: "/resources",
      linkLabel: "Teaching guides",
    },
  ],
};
