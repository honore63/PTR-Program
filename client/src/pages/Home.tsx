import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowUpRight,
  BookOpen,
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Compass,
  Download,
  FileText,
  GraduationCap,
  Handshake,
  Laptop,
  MapPinned,
  PlayCircle,
  School,
  Sparkles,
  Tag,
  Target,
  UsersRound,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "wouter";
import {
  brand,
  copy,
  galleryPhotos,
  homeContent,
  hostColleges,
  impactContent,
  keyNumbers,
  modelSchools,
  officialPilot,
  partners,
  programOverview,
  resources,
  socialLinks,
  visionMission,
  type Language,
} from "@/data/ptrp";
import { verifiedPublications, verifiedSocialPosts, verifiedVideos } from "@/data/socialArchive";
import { HoverPreviewImage } from "@/components/ptrp/HoverPreviewImage";
import {
  buildYouTubeEmbedUrl,
  buildYouTubeThumbnailUrl,
  extractYouTubeId,
  formatArchiveDate,
  mergeDeduplicatedArchive,
} from "@/components/ptrp/socialHelpers";
import { StatCard } from "@/components/ptrp/ContentCards";
import { GlassPanel, PhotoBand, Reveal, StaggerGrid, StaggerItem } from "@/components/ptrp/DesignSystem";
import { PublicImage } from "@/components/ptrp/PublicImage";
import { RotatingBannerHeading } from "@/components/ptrp/RotatingBannerHeading";
import { SectionHeading } from "@/components/ptrp/SectionHeading";
import { getBannerHeadings } from "@/components/ptrp/bannerHeadings";
import { PAGE_HERO_CARDS } from "@/components/ptrp/pageHeroCards";
import {
  normalizeAppearance,
  resolveHeroSlides,
  type PageBannerApiResponse,
} from "@/components/ptrp/appearanceHelpers";
import { apiRequest, queryKeys, useApiQuery } from "@/lib/api";

type HomeProps = { language: Language };

const resourceHref = (path: string) => `${import.meta.env.BASE_URL}${path.replace(/^\//, "")}`;

export default function Home({ language }: HomeProps) {
  const t = copy[language];
  const [apiNews, setApiNews] = useState<any[] | null>(null);
  const [slide, setSlide] = useState(0);
  const [activeVideoIdx, setActiveVideoIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchStartX = useRef<number | null>(null);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    let cancelled = false;
    apiRequest<any[]>("news")
      .then((rows) => {
        if (!cancelled && Array.isArray(rows) && rows.length > 0) setApiNews(rows);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const { data: dbSocialRows } = useApiQuery<any[]>(queryKeys.socialPosts, "social/posts?limit=24");

  const featuredVideos = useMemo(() => {
    const dbVideos = (dbSocialRows ?? [])
      .filter((r) => r.mediaType === "video" || r.websiteSection === "videos")
      .map((r) => {
        const rawUrl = String(r.postUrl || r.embedUrl || r.mediaUrl || "");
        const ytId = extractYouTubeId(rawUrl);
        const embedUrl = r.embedUrl || (ytId ? buildYouTubeEmbedUrl(ytId) : "");
        const thumb = r.thumbnailUrl || r.mediaUrl || (ytId ? buildYouTubeThumbnailUrl(ytId) : "");
        if (!rawUrl || !embedUrl) return null;
        return {
          id: `db-${r.id}`,
          platform: (r.platform || "youtube") as any,
          platformPostId: r.platformPostId || ytId || String(r.id),
          title: r.title || r.message?.slice(0, 80) || "PTRP Video",
          description: r.message || "",
          channelName: r.authorName || r.accountName || "PTR Alumni Network",
          channelUrl: rawUrl,
          postUrl: rawUrl,
          embedUrl,
          thumbnailUrl: thumb,
          publishedAt: r.publishedAt || r.createdAt || "",
          category: r.category || "Events and Celebrations",
          tags: [],
          attribution: r.attribution || "PTR Alumni Network",
        };
      })
      .filter((v): v is NonNullable<typeof v> => Boolean(v));
    return mergeDeduplicatedArchive(dbVideos as any, verifiedVideos).slice(0, 4);
  }, [dbSocialRows]);

  const activeFeaturedVideo = featuredVideos[activeVideoIdx % Math.max(1, featuredVideos.length)] ?? verifiedVideos[0];

  const latestSocialFeed = useMemo(() => {
    const dbFeed = (dbSocialRows ?? [])
      .filter((r) => r.websiteSection === "homepage" || r.isFeatured)
      .map((r) => ({
        id: `db-soc-${r.id}`,
        platform: (r.platform || "website") as any,
        platformPostId: r.platformPostId || String(r.id),
        authorName: r.authorName || r.accountName || "PTR Alumni Network",
        handle: r.attribution || r.platform,
        title: r.title || "Official Network Update",
        message: r.message || "",
        mediaType: (r.mediaType || "image") as any,
        thumbnailUrl: r.thumbnailUrl || r.mediaUrl || "/storage/ptrp-residents-2.jpg",
        postUrl: r.postUrl || "#",
        publishedAt: r.publishedAt || r.createdAt || "",
        category: (r.category || "Community Engagement") as any,
        attribution: r.attribution || "PTR Alumni Network",
        tags: [],
      }));
    return mergeDeduplicatedArchive(dbFeed as any, verifiedSocialPosts).slice(0, 3);
  }, [dbSocialRows]);

  const latestStories = useMemo(() => {
    const mappedDb = (apiNews ?? []).map((post) => ({
      slug: String(post.slug ?? post.id),
      platform: String(post.platform ?? "website"),
      platformPostId: String(post.slug ?? post.id),
      category: String(post.category ?? "Update"),
      date: post.publishedAt
        ? new Date(post.publishedAt).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" })
        : post.createdAt
          ? new Date(post.createdAt).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" })
          : "",
      title: String(post.title ?? ""),
      excerpt: String(post.excerpt ?? ""),
      imageUrl: post.imageUrl || "/storage/ptrp-pilot-launch.jpg",
      sourceName: "PTR Alumni Network",
      sourceUrl: "",
      postUrl: post.slug ? `/news?story=${post.slug}` : "/news",
    }));
    return mergeDeduplicatedArchive<any>(mappedDb, verifiedPublications).slice(0, 3);
  }, [apiNews]);

  const { data: managedBanner } = useApiQuery<PageBannerApiResponse | null>(
    queryKeys.publicPageBanner("home"),
    "banners/home",
  );
  const { data: publicCoordinators = [] } = useApiQuery<any[]>(queryKeys.publicCoordinators, "coordinators");
  const { data: publicMentors = [] } = useApiQuery<any[]>(queryKeys.publicMentors, "mentors");
  const { data: publicResidents = [] } = useApiQuery<any[]>(queryKeys.publicResidentTeachers, "resident-teachers?limit=6");

  const appearance = useMemo(() => normalizeAppearance(managedBanner?.appearance), [managedBanner?.appearance]);
  const slides = useMemo(() => {
    const hasEnabledSlides = (managedBanner?.slides?.filter((s) => Boolean(Number(s.isEnabled ?? 1))).length ?? 0) > 0;
    if (managedBanner && !hasEnabledSlides && !Number(managedBanner.isVisible ?? 1)) {
      return [];
    }
    return resolveHeroSlides("home", managedBanner);
  }, [managedBanner]);

  const activeSlide = slides[slide % Math.max(1, slides.length)] ?? slides[0];
  const scrimAlpha = Math.max(0.28, Math.min(0.68, appearance.overlayOpacity * 0.72)).toFixed(2);
  const scrimAlphaMid = Math.max(0.12, Math.min(0.4, appearance.overlayOpacity * 0.34)).toFixed(2);
  const heroScrim = `linear-gradient(90deg, rgba(15,23,42,${scrimAlpha}) 0%, rgba(15,23,42,${scrimAlphaMid}) 55%, rgba(15,23,42,0.12) 100%)`;

  const bannerHeadings = useMemo(
    () => getBannerHeadings("home", t.hero.title, managedBanner?.title),
    [t.hero.title, managedBanner?.title],
  );

  useEffect(() => {
    setSlide(0);
  }, [slides.length]);

  useEffect(() => {
    if (paused || reduceMotion || slides.length < 2) return;
    const id = window.setInterval(() => setSlide((s) => (s + 1) % slides.length), appearance.intervalMs);
    return () => window.clearInterval(id);
  }, [paused, reduceMotion, slides.length, appearance.intervalMs]);

  const galleryHighlights = [
    { src: "gallery/gallery-01.jpg", title: "Cohort Commissioning", caption: "100 residents commissioned · Kigali, 5 August 2024" },
    { src: "storage/ptrp-residents-2.jpg", title: "Collaborative Practice", caption: "Peer reflection and educator dialogue" },
    { src: "storage/ptrp-residents-3.jpg", title: "Residency Workshops", caption: "Evidence-based pedagogy & 21st-century skills" },
    { src: "gallery/gallery-07.jpg", title: "Graduate Recognition", caption: "Certified for primary school leadership" },
  ];

  const featuredDistricts = Array.from(new Set(modelSchools.map((s) => s.district))).slice(0, 8);

  return (
    <main className="overflow-x-hidden">
      {/* 1. HERO SHOWCASE (MINEDUC Full-Width Bright Photography + 3 Crisp White Cards) */}
      <div className="bg-white">
        <section
          aria-label="PTR Alumni Network hero"
          className="relative isolate flex min-h-[430px] items-center overflow-hidden bg-[#111827] text-white sm:min-h-[500px] lg:min-h-[545px]"
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          onFocusCapture={() => setPaused(true)}
          onBlurCapture={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setPaused(false);
          }}
          onTouchStart={(e) => {
            touchStartX.current = e.changedTouches[0]?.clientX ?? null;
            setPaused(true);
          }}
          onTouchEnd={(e) => {
            const startX = touchStartX.current;
            const endX = e.changedTouches[0]?.clientX;
            touchStartX.current = null;
            setPaused(false);
            if (startX === null || endX === undefined || slides.length < 2) return;
            const dx = endX - startX;
            if (Math.abs(dx) > 45) {
              setSlide((s) => (dx > 0 ? (s - 1 + slides.length) % slides.length : (s + 1) % slides.length));
            }
          }}
        >
          {/* Full-Bleed Multi-Slide Bright Photography */}
          {slides.length > 0 && activeSlide && (
            <div className="pointer-events-none absolute inset-0 -z-20 overflow-hidden" aria-hidden="true">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={`${activeSlide.src}-${slide}`}
                  initial={
                    reduceMotion
                      ? { opacity: 1 }
                      : appearance.transitionEffect === "zoom"
                        ? { opacity: 0, scale: 1.05 }
                        : appearance.transitionEffect === "slide"
                          ? { opacity: 0, x: 24 }
                          : { opacity: 0 }
                  }
                  animate={
                    reduceMotion
                      ? { opacity: 1 }
                      : appearance.transitionEffect === "zoom"
                        ? { opacity: 1, scale: 1.0 }
                        : appearance.transitionEffect === "slide"
                          ? { opacity: 1, x: 0 }
                          : { opacity: 1 }
                  }
                  exit={
                    reduceMotion
                      ? { opacity: 0 }
                      : appearance.transitionEffect === "slide"
                        ? { opacity: 0, x: -24 }
                        : { opacity: 0 }
                  }
                  transition={{ duration: reduceMotion ? 0 : 0.7, ease: [0.22, 1, 0.36, 1] }}
                  className="h-full w-full"
                >
                  <PublicImage
                    src={activeSlide.src}
                    fallbackSrc={["storage/ptrp-residents-2.jpg", "gallery/gallery-01.jpg"]}
                    alt={activeSlide.alt || ""}
                    className="h-full w-full object-cover"
                    objectPosition={activeSlide.position || "center"}
                    fetchPriority="high"
                    loading="eager"
                  />
                </motion.div>
              </AnimatePresence>
            </div>
          )}

          {/* Subtle Left-Weighted Readability Scrim */}
          <div className="pointer-events-none absolute inset-0 -z-10" style={{ background: heroScrim }} aria-hidden="true" />

          {/* Minimal Top-Right Slideshow Controls */}
          {slides.length > 1 && (
            <div className="absolute right-4 top-4 z-20 flex items-center gap-2 sm:right-8 sm:top-5">
              {activeSlide?.caption && (
                <span className="hidden rounded-full bg-black/45 px-3 py-1 text-[0.62rem] font-semibold uppercase tracking-wider text-white/90 backdrop-blur-sm md:inline-flex">
                  {activeSlide.caption}
                </span>
              )}
              <div
                role="group"
                aria-label="Homepage banner navigation"
                className="flex items-center gap-1.5 rounded-full bg-black/45 px-2.5 py-1 backdrop-blur-sm"
              >
                <button
                  type="button"
                  onClick={() => setSlide((s) => (s - 1 + slides.length) % slides.length)}
                  aria-label="Previous slide"
                  className="flex size-6 items-center justify-center rounded-full text-white/90 transition hover:bg-white/20"
                >
                  <ChevronLeft className="size-3.5" />
                </button>
                <div className="flex items-center gap-1">
                  {slides.map((_, index) => (
                    <button
                      key={index}
                      type="button"
                      onClick={() => setSlide(index)}
                      aria-label={`Show slide ${index + 1}`}
                      aria-pressed={index === slide}
                      className={`h-1.5 rounded-full transition-all ${
                        index === slide ? "w-4 bg-[#38bdf8]" : "w-1.5 bg-white/60 hover:bg-white"
                      }`}
                    />
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setSlide((s) => (s + 1) % slides.length)}
                  aria-label="Next slide"
                  className="flex size-6 items-center justify-center rounded-full text-white/90 transition hover:bg-white/20"
                >
                  <ChevronRight className="size-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* Unboxed White Editorial Typography Left */}
          <div className="relative z-10 mx-auto w-full max-w-[1280px] px-5 pb-32 pt-16 sm:pb-36 sm:pt-20 md:px-8 lg:px-10">
            <motion.div
              initial={reduceMotion ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className="max-w-3xl"
            >
              <p className="text-[0.72rem] font-extrabold uppercase tracking-[0.18em] text-[#7dd3fc] [text-shadow:0_1px_8px_rgba(0,0,0,0.65)]">
                {managedBanner?.eyebrow || brand.name}
              </p>

              <div className="mt-2.5">
                <RotatingBannerHeading
                  headings={bannerHeadings}
                  className="font-display text-4xl font-extrabold leading-[1.06] tracking-[-0.02em] text-white [text-shadow:0_2px_18px_rgba(0,0,0,0.55)] sm:text-5xl lg:text-[3.55rem]"
                />
              </div>

              <p className="mt-4 max-w-2xl text-base font-normal leading-relaxed text-white/95 [text-shadow:0_1px_12px_rgba(0,0,0,0.6)] sm:text-xl">
                {managedBanner?.description || t.hero.body}
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3.5">
                <Link href="/contact" className="button-primary px-6 py-3 text-xs">
                  {t.hero.primary}
                  <ArrowUpRight className="size-4" />
                </Link>
                <a
                  href="#story"
                  className="inline-flex items-center gap-2 rounded-lg border border-white/40 bg-black/30 px-5 py-3 text-xs font-extrabold uppercase tracking-wider text-white backdrop-blur-sm transition hover:bg-black/45"
                >
                  <PlayCircle className="size-4 text-[#7dd3fc]" />
                  {t.hero.secondary}
                </a>
              </div>
            </motion.div>
          </div>
        </section>

        {/* MINEDUC Signature 3 Crisp White Overlap Cards */}
        <div className="relative z-20 mx-auto -mt-20 max-w-[1280px] px-5 pb-14 sm:-mt-24 md:px-8 lg:px-10">
          <div className="grid gap-6 md:grid-cols-3">
            {PAGE_HERO_CARDS.home.map((card) => (
              <article
                key={card.title}
                className="flex flex-col rounded-[4px] border border-slate-200/90 bg-white p-7 shadow-[0_14px_38px_-10px_rgba(15,23,42,0.14)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_18px_44px_-10px_rgba(15,23,42,0.18)] sm:p-8"
              >
                <Tag className="size-6 fill-[#0098d9] text-[#0098d9]" strokeWidth={1.6} aria-hidden="true" />
                <h2 className="font-display mt-5 text-lg font-extrabold leading-snug text-[#111827] sm:text-xl">
                  {card.title}
                </h2>
                <p className="mt-3 flex-1 text-sm leading-[1.7] text-[#4b5563]">{card.body}</p>
                {card.href && (
                  <Link
                    href={card.href}
                    className="mt-5 inline-flex items-center gap-1 text-xs font-extrabold uppercase tracking-wider text-[#0098d9] hover:text-[#0284c7]"
                  >
                    {card.linkLabel || "Learn more"} →
                  </Link>
                )}
              </article>
            ))}
          </div>
        </div>
      </div>

      {/* 2. PROGRAMME INTRODUCTION & KEY STATISTICS */}
      <section id="who-we-are" className="scroll-mt-20 bg-[#f5f9fc] py-20 md:py-28">
        <div className="mx-auto max-w-[1400px] px-5 md:px-8 lg:px-12">
          <div className="grid gap-12 lg:grid-cols-[1.04fr_0.96fr] lg:items-center lg:gap-16">
            <Reveal>
              <SectionHeading
                eyebrow="Programme Introduction"
                title="The official digital community formed through PTRP."
                body={homeContent.intro}
              />
              <div className="mt-7 grid gap-3 sm:grid-cols-3">
                {[
                  { icon: UsersRound, label: "100 Resident Teachers" },
                  { icon: School, label: "17 Model Schools" },
                  { icon: MapPinned, label: "2 Host Colleges" },
                ].map((item) => (
                  <GlassPanel key={item.label} tone="light" className="flex items-center gap-3 px-4 py-3.5">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#0098d9]/12 text-[#0284c7]">
                      <item.icon className="size-4" />
                    </span>
                    <span className="text-xs font-bold text-[#0b2347]">{item.label}</span>
                  </GlassPanel>
                ))}
              </div>
              <div className="mt-7 flex flex-wrap gap-3">
                <Link href="/about" className="button-primary">
                  About the Programme <ArrowUpRight className="size-4" />
                </Link>
                <Link href="/residents" className="button-secondary">
                  Meet Resident Teachers
                </Link>
              </div>
            </Reveal>

            <Reveal delay={0.1}>
              <div className="overflow-hidden rounded-2xl border border-white/90 bg-white p-2.5 shadow-[0_24px_64px_-16px_rgba(7,25,53,0.16)]">
                <div className="overflow-hidden rounded-xl bg-[#06142e]">
                  <PublicImage
                    src={officialPilot.image}
                    alt="Teacher residents and education leaders at the PTRP pilot launch"
                    className="aspect-[16/10] w-full object-cover transition-transform duration-700 hover:scale-[1.03]"
                    loading="lazy"
                  />
                </div>
                <div className="flex flex-col gap-2 px-3 pb-2 pt-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-xs font-extrabold text-[#0b2347]">Official Pilot Launch · Kigali, 4 October 2023</p>
                    <p className="text-[0.7rem] text-slate-500">{officialPilot.imageCredit}</p>
                  </div>
                  <a
                    href={officialPilot.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0284c7] hover:text-[#0098d9]"
                  >
                    Read MINEDUC record <ArrowUpRight className="size-3.5" />
                  </a>
                </div>
              </div>
            </Reveal>
          </div>

          <div className="mt-16 grid gap-5 sm:grid-cols-2 lg:grid-cols-5">
            {keyNumbers.map((stat) => (
              <StatCard key={stat.label} {...stat} />
            ))}
          </div>
        </div>
      </section>

      {/* 3. VISION, MISSION & RESIDENCY MODEL */}
      <section className="bg-white py-20 md:py-28">
        <div className="mx-auto max-w-[1400px] px-5 md:px-8 lg:px-12">
          <SectionHeading
            eyebrow="Vision, Mission & Residency Model"
            title="How a 12-month residency prepared Rwanda's cohort."
            body="PTRP bridged pre-service college preparation and real classroom leadership by pairing academic pedagogy with intensive mentor-guided demonstration teaching."
            cta="Full Programme Overview"
            href="/about"
          />

          {/* Vision & Mission Row */}
          <div className="mt-12 grid gap-6 lg:grid-cols-2">
            <GlassPanel tone="frost" hover className="p-7 sm:p-8">
              <div className="flex items-center gap-3">
                <span className="flex size-11 items-center justify-center rounded-xl bg-[#0098d9]/12 text-[#0284c7]">
                  <Compass className="size-5" />
                </span>
                <div>
                  <p className="text-[0.65rem] font-extrabold uppercase tracking-[0.14em] text-[#0284c7]">Our Vision</p>
                  <h3 className="font-display text-xl font-extrabold text-[#0b2347]">Quality learning for every child</h3>
                </div>
              </div>
              <p className="mt-4 text-[0.98rem] leading-relaxed text-[#475b70]">{visionMission.vision}</p>
            </GlassPanel>

            <div className="rounded-2xl border border-[#0b2347] bg-gradient-to-br from-[#071935] via-[#0b2347] to-[#103866] p-7 text-white shadow-[0_20px_50px_-14px_rgba(7,25,53,0.28)] sm:p-8">
              <div className="flex items-center gap-3">
                <span className="flex size-11 items-center justify-center rounded-xl border border-white/18 bg-white/10 text-[#7dd3fc]">
                  <Target className="size-5" />
                </span>
                <div>
                  <p className="text-[0.65rem] font-extrabold uppercase tracking-[0.14em] text-[#7dd3fc]">Our Mission</p>
                  <h3 className="font-display text-xl font-extrabold text-white">Uniting alumni for classroom impact</h3>
                </div>
              </div>
              <p className="mt-4 text-[0.98rem] leading-relaxed text-slate-200/90">{visionMission.mission}</p>
            </div>
          </div>

          {/* Residency Model Breakdown */}
          <div className="mt-8 grid gap-6 lg:grid-cols-[0.95fr_1.05fr]">
            <div className="surface-card p-7 sm:p-8">
              <p className="eyebrow text-[#0284c7]">
                <span className="eyebrow-dot" /> The Residency Year Structure
              </p>
              <div className="mt-6 space-y-6">
                {programOverview.howItWorked.map((item, index) => (
                  <div key={item.title} className="rounded-xl border border-slate-200/80 bg-[#f8fbfe] p-4">
                    <div className="flex items-center justify-between gap-4">
                      <p className="font-display text-sm font-extrabold text-[#0b2347]">{item.title}</p>
                      <span className="tabular-nums rounded-full bg-[#0098d9]/12 px-2.5 py-0.5 text-[0.66rem] font-extrabold uppercase tracking-wider text-[#0284c7]">
                        {index === 0 ? "40% TTC Instruction" : "60% Model Schools"}
                      </span>
                    </div>
                    <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-200">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#0098d9] to-[#14b8a6]"
                        style={{ width: index === 0 ? "40%" : "60%" }}
                      />
                    </div>
                    <p className="mt-3 text-sm leading-relaxed text-[#475b70]">{item.body}</p>
                  </div>
                ))}
              </div>
              <div className="mt-6 border-t border-slate-200/80 pt-5">
                <p className="text-[0.66rem] font-extrabold uppercase tracking-[0.14em] text-slate-500">
                  Support Provided to Residents
                </p>
                <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
                  {[
                    { icon: UsersRound, text: programOverview.received[0] },
                    { icon: Laptop, text: programOverview.received[1] },
                    { icon: School, text: programOverview.received[2] },
                  ].map((r) => (
                    <div key={r.text} className="flex items-start gap-2 rounded-xl bg-slate-50 p-3 text-xs font-semibold text-[#1e3a5f]">
                      <r.icon className="mt-0.5 size-4 shrink-0 text-[#0098d9]" />
                      <span>{r.text}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid gap-5 sm:grid-cols-3">
              {programOverview.learned.map((item, index) => {
                const Icon = [Sparkles, GraduationCap, BookOpen][index] ?? BookOpen;
                return (
                  <GlassPanel key={item.title} tone="light" hover className="flex flex-col p-6">
                    <span className="flex size-11 items-center justify-center rounded-xl bg-[#0098d9]/12 text-[#0284c7]">
                      <Icon className="size-5" />
                    </span>
                    <h3 className="font-display mt-6 text-lg font-extrabold leading-snug text-[#0b2347]">{item.title}</h3>
                    <p className="mt-2.5 text-sm leading-relaxed text-[#52677d]">{item.body}</p>
                  </GlassPanel>
                );
              })}
              <div className="sm:col-span-3 rounded-2xl border border-emerald-500/25 bg-gradient-to-r from-[#072647] via-[#0b3159] to-[#0d4a5e] p-6 text-white">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-[0.65rem] font-extrabold uppercase tracking-[0.16em] text-[#5eead4]">
                      Commissioned 5 August 2024
                    </p>
                    <p className="font-display mt-1.5 text-lg font-extrabold text-white sm:text-xl">
                      100 teachers graduated and transitioned into primary classrooms across Rwanda.
                    </p>
                  </div>
                  <Link href="/impact" className="button-ghost-light shrink-0 text-xs">
                    Explore Impact <ArrowUpRight className="size-4" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. PROGRAMME IMPACT & OFFICIAL STORY VIDEO (PHOTO-BACKED GLASS BAND) */}
      <PhotoBand
        id="story"
        image="gallery/gallery-03.jpg"
        objectPosition="center 35%"
        overlay="teal"
        className="scroll-mt-20 py-20 md:py-28"
      >
        <div className="mx-auto max-w-[1400px] px-5 md:px-8 lg:px-12">
          <SectionHeading
            light
            eyebrow="Impact & Community Voice"
            title="Evidence-informed teaching in motion."
            body="From strong observed lesson outcomes reported by Florida State University's Learning Systems Institute to vibrant cohort celebrations, discover how residents are shaping classrooms."
            cta="Explore Impact Evidence"
            href="/impact"
          />

          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {impactContent.focusAreas.map((area) => (
              <div key={area.title} className="glass-panel-dark glass-card-hover p-5">
                <CheckCircle2 className="size-5 text-[#38bdf8]" />
                <h3 className="font-display mt-4 text-base font-extrabold text-white">{area.title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-200/85">{area.body}</p>
              </div>
            ))}
          </div>

          <div className="mt-10 grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
            <div className="overflow-hidden rounded-2xl border border-white/18 bg-[#06142e]/85 shadow-2xl backdrop-blur-xl">
              <div className="social-video-frame aspect-video w-full">
                <iframe
                  key={activeFeaturedVideo.embedUrl}
                  src={activeFeaturedVideo.embedUrl}
                  title={activeFeaturedVideo.title}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  referrerPolicy="strict-origin-when-cross-origin"
                  allowFullScreen
                />
              </div>
              <div className="flex flex-col gap-3 p-6 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-[0.65rem] font-extrabold uppercase tracking-[0.14em] text-[#7dd3fc]">
                    {activeFeaturedVideo.channelName} · {formatArchiveDate(activeFeaturedVideo.publishedAt)}
                  </p>
                  <h3 className="font-display mt-1 text-lg font-extrabold text-white sm:text-xl">
                    {activeFeaturedVideo.title}
                  </h3>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link href="/videos" className="button-primary px-3.5 py-2 text-xs">
                    All Videos <PlayCircle className="size-3.5" />
                  </Link>
                  <a
                    className="button-ghost-light shrink-0 px-3.5 py-2 text-xs"
                    href={activeFeaturedVideo.postUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    YouTube <ArrowUpRight className="size-4" />
                  </a>
                </div>
              </div>
              {featuredVideos.length > 1 && (
                <div className="flex flex-wrap gap-2 border-t border-white/12 px-6 py-4">
                  {featuredVideos.map((vid, idx) => (
                    <button
                      key={vid.id}
                      type="button"
                      onClick={() => setActiveVideoIdx(idx)}
                      className={`flex items-center gap-2 rounded-xl border px-3 py-1.5 text-left text-xs font-bold transition ${
                        idx === activeVideoIdx % featuredVideos.length
                          ? "border-[#38bdf8] bg-[#0098d9]/25 text-white"
                          : "border-white/14 bg-white/[0.04] text-slate-300 hover:bg-white/[0.1]"
                      }`}
                    >
                      <PlayCircle className="size-3.5 shrink-0 text-[#7dd3fc]" />
                      <span className="max-w-[170px] truncate">{vid.title}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="glass-panel-dark flex flex-col justify-between p-6 sm:p-7">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="glass-pill">Verified Social Archive</span>
                  <Link href="/videos" className="text-xs font-bold text-[#7dd3fc] hover:text-white">
                    Video Library →
                  </Link>
                </div>
                <div className="mt-4 space-y-3">
                  {latestSocialFeed.map((post) => (
                    <a
                      key={post.id}
                      href={post.postUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-start gap-3 rounded-xl border border-white/14 bg-white/[0.06] p-3.5 transition hover:border-[#38bdf8]/45 hover:bg-white/[0.1]"
                    >
                      {post.thumbnailUrl && (
                        <div className="media-frame size-14 shrink-0 rounded-lg border border-white/15 bg-[#06142e]">
                          <PublicImage src={post.thumbnailUrl} alt={post.title} className="h-full w-full object-cover" loading="lazy" />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2 text-[0.62rem] font-extrabold uppercase tracking-wider text-[#7dd3fc]">
                          <span>{post.platform} · {post.handle}</span>
                          <span className="text-slate-300">{formatArchiveDate(post.publishedAt)}</span>
                        </div>
                        <p className="mt-1 line-clamp-2 text-xs font-semibold leading-5 text-white">{post.message || post.title}</p>
                      </div>
                    </a>
                  ))}
                </div>
              </div>

              <div className="mt-5 border-t border-white/12 pt-4">
                <p className="mb-2.5 text-[0.65rem] font-extrabold uppercase tracking-wider text-slate-300">
                  Official PTRP Social Channels
                </p>
                <div className="flex flex-wrap gap-2">
                  {socialLinks.map((channel) => (
                    <a
                      key={channel.key}
                      href={channel.href}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border border-white/16 bg-white/[0.06] px-2.5 py-1.5 text-[0.68rem] font-bold text-white transition hover:border-[#38bdf8] hover:bg-white/[0.14]"
                    >
                      {channel.label} <ArrowUpRight className="size-3" />
                    </a>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </PhotoBand>

      {/* 5. MODEL SCHOOLS & HOST COLLEGES SNAPSHOT */}
      <section className="bg-[#f5f9fc] py-20 md:py-28">
        <div className="mx-auto max-w-[1400px] px-5 md:px-8 lg:px-12">
          <SectionHeading
            eyebrow="Model Schools Network"
            title="Two host colleges and 17 demonstration schools."
            body="50 resident teachers trained through each host Teacher Training College, practising daily alongside mentors in primary demonstration schools across Rwanda."
            cta="Open Interactive School Map"
            href="/network"
          />

          <div className="mt-10 grid gap-6 lg:grid-cols-[0.95fr_1.05fr]">
            <div className="grid gap-5 sm:grid-cols-2">
              {hostColleges.map((college) => (
                <GlassPanel key={college.name} tone="light" hover className="flex flex-col justify-between p-6">
                  <div>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0098d9]/10 px-3 py-1 text-[0.64rem] font-extrabold uppercase tracking-wider text-[#0284c7]">
                      <MapPinned className="size-3.5" /> {college.district}
                    </span>
                    <h3 className="font-display mt-4 text-xl font-extrabold text-[#0b2347]">{college.name}</h3>
                    <p className="mt-2.5 text-sm leading-relaxed text-[#52677d]">{college.body}</p>
                  </div>
                  <div className="mt-6 border-t border-slate-200/70 pt-4 text-xs font-bold text-[#0b2347]">
                    <span className="tabular-nums text-[#0284c7]">50</span> Resident Teachers Hosted
                  </div>
                </GlassPanel>
              ))}
            </div>

            <GlassPanel tone="light" className="flex flex-col justify-between p-6 sm:p-8">
              <div>
                <div className="flex items-center justify-between gap-4">
                  <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-[#0284c7]">
                    National Demonstration Reach
                  </p>
                  <span className="tabular-nums rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
                    17 Schools Listed
                  </span>
                </div>
                <h3 className="font-display mt-3 text-xl font-extrabold text-[#0b2347]">
                  Guided classroom practice across districts
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#52677d]">
                  Explore all 17 primary demonstration schools on our interactive Leaflet map with district filtering and Google Maps directions.
                </p>
                <div className="mt-5 flex flex-wrap gap-2">
                  {featuredDistricts.map((district) => (
                    <span
                      key={district}
                      className="rounded-lg border border-slate-200/90 bg-white px-3 py-1.5 text-xs font-semibold text-[#1e3a5f]"
                    >
                      {district}
                    </span>
                  ))}
                  <Link
                    href="/network"
                    className="rounded-lg border border-[#0098d9]/30 bg-[#f0f9ff] px-3 py-1.5 text-xs font-bold text-[#0284c7] hover:bg-[#e0f2fe]"
                  >
                    + View all districts →
                  </Link>
                </div>
              </div>
            </GlassPanel>
          </div>
        </div>
      </section>

      {/* 6. FEATURED NEWS & ACTIVITIES */}
      <section className="bg-white py-20 md:py-28">
        <div className="mx-auto max-w-[1400px] px-5 md:px-8 lg:px-12">
          <SectionHeading
            eyebrow="News & Activities"
            title="Latest stories, research, and milestones."
            body="Verified announcements, teaching insights, and cohort updates from the PTR Alumni Network."
            cta="Browse News Archive"
            href="/news"
          />

          <StaggerGrid className="mt-12 grid gap-6 md:grid-cols-3">
            {latestStories.map((story: any, index) => (
              <StaggerItem key={story.slug}>
                <article className="surface-card glass-card-hover group flex h-full flex-col overflow-hidden">
                  {story.imageUrl && (
                    <Link href="/news" className="media-frame block aspect-[16/10] w-full bg-[#06142e]">
                      <PublicImage
                        src={story.imageUrl}
                        alt={story.title}
                        className="h-full w-full object-cover"
                        loading="lazy"
                      />
                    </Link>
                  )}
                  <div className="flex flex-1 flex-col p-6">
                    <div className="flex items-center justify-between gap-3">
                      <span className="rounded-full bg-[#0098d9]/10 px-3 py-1 text-[0.64rem] font-extrabold uppercase tracking-wider text-[#0284c7]">
                        {story.category}
                      </span>
                      <span className="text-[0.68rem] font-semibold text-slate-400">{story.date}</span>
                    </div>
                    <h3 className="font-display mt-4 text-lg font-extrabold leading-snug text-[#0b2347] transition-colors group-hover:text-[#0284c7]">
                      <Link href="/news">{story.title}</Link>
                    </h3>
                    <p className="mt-2.5 flex-1 text-sm leading-relaxed text-[#52677d]">{story.excerpt}</p>
                    <div className="mt-5 flex items-center justify-between gap-2 border-t border-slate-100 pt-4">
                      <Link href="/news" className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#0284c7]">
                        Read article
                        <ArrowUpRight className="size-4 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                      </Link>
                      {story.sourceUrl ? (
                        <a
                          href={story.sourceUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="rounded-md bg-slate-100 px-2 py-0.5 text-[0.62rem] font-bold text-slate-600 hover:bg-[#e0f2fe] hover:text-[#0284c7]"
                        >
                          {story.sourceName || "Source"} ↗
                        </a>
                      ) : index === 0 ? (
                        <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[0.6rem] font-extrabold uppercase tracking-wider text-emerald-700">
                          Featured
                        </span>
                      ) : null}
                    </div>
                  </div>
                </article>
              </StaggerItem>
            ))}
          </StaggerGrid>
        </div>
      </section>

      {/* 7. GALLERY HIGHLIGHTS & 8. TEACHING RESOURCES */}
      <section className="bg-[#eef5fa] py-20 md:py-28">
        <div className="mx-auto max-w-[1400px] px-5 md:px-8 lg:px-12">
          <SectionHeading
            eyebrow="Gallery Highlights"
            title="Moments from the residency year and commissioning."
            body={`Explore ${galleryPhotos.length}+ approved photographs and event albums documenting the PTRP cohort.`}
            cta="Open Full Gallery"
            href="/gallery"
          />

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {galleryHighlights.map((item) => (
              <Link
                key={item.src}
                href="/gallery"
                className="surface-card glass-card-hover group flex flex-col overflow-hidden bg-white"
              >
                <div className="media-frame aspect-[4/3] w-full bg-[#06142e]">
                  <PublicImage
                    src={item.src}
                    alt={item.caption}
                    className="h-full w-full object-cover"
                    loading="lazy"
                  />
                </div>
                <div className="flex flex-1 flex-col p-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-display text-sm font-extrabold text-[#0b2347] group-hover:text-[#0284c7]">
                      {item.title}
                    </p>
                    <Camera className="size-4 shrink-0 text-[#0284c7]" />
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#52677d]">{item.caption}</p>
                </div>
              </Link>
            ))}
          </div>

          {/* Teaching & Mentoring Resources Preview */}
          <div className="mt-20">
            <SectionHeading
              eyebrow="Teaching & Mentoring Resources"
              title="Practical classroom guides built for fast access."
              body="Free, low-bandwidth teaching templates, CBC quick guides, and mentor handbooks ready for primary classrooms."
              cta="All 8 Guides"
              href="/resources"
            />
            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {resources.slice(0, 4).map((res) => (
                <GlassPanel key={res.title} tone="light" hover className="flex flex-col p-6">
                  <div className="flex items-center justify-between gap-3">
                    <span className="flex size-10 items-center justify-center rounded-xl bg-[#0098d9]/12 text-[#0284c7]">
                      <FileText className="size-5" />
                    </span>
                    <span className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[0.6rem] font-extrabold uppercase tracking-wider text-slate-600">
                      {res.type}
                    </span>
                  </div>
                  <h3 className="font-display mt-5 text-base font-extrabold leading-snug text-[#0b2347]">
                    {res.title}
                  </h3>
                  <p className="mt-2 flex-1 text-xs text-slate-500">{res.category}</p>
                  <a
                    href={resourceHref(res.href)}
                    download
                    className="mt-5 inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#0284c7] hover:text-[#0098d9]"
                  >
                    Download Guide <Download className="size-3.5" />
                  </a>
                </GlassPanel>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 9. INSTITUTIONAL PARTNERS */}
      <section className="bg-white py-20 md:py-24">
        <div className="mx-auto max-w-[1400px] px-5 md:px-8 lg:px-12">
          <SectionHeading
            eyebrow="Programme Partners"
            title="Together, we make teachers matter."
            body="PTRP was launched through a collaborative partnership of national education leadership, academic institutions, and implementing organizations."
            cta="Partner Roles & Links"
            href="/partners"
          />
          <div className="mt-10 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            {partners.map((partner) => (
              <Link
                key={partner.shortName}
                href="/partners"
                className="surface-card glass-card-hover group flex min-h-[124px] flex-col items-center justify-center gap-3 p-5"
              >
                {partner.logo ? (
                  <PublicImage
                    src={partner.logo}
                    alt={`${partner.name} logo`}
                    className="h-11 min-w-[2.5rem] max-w-[115px] object-contain transition-transform duration-300 group-hover:scale-105"
                    loading="lazy"
                  />
                ) : (
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#0284c7]">{partner.shortName}</span>
                )}
                <span className="text-center text-xs font-bold text-[#1e3a5f] group-hover:text-[#0284c7]">
                  {partner.shortName}
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 9B. OUR PEOPLE — COORDINATORS, MENTORS & RESIDENT TEACHERS */}
      {(publicCoordinators.length > 0 || publicMentors.length > 0 || publicResidents.length > 0) && (
        <section className="bg-[#f5f9fc] py-20 md:py-24">
          <div className="mx-auto max-w-[1400px] px-5 md:px-8 lg:px-12">
            <SectionHeading
              eyebrow="Our People · Meet the PTRP Community"
              title="Coordinators, Mentors & Resident Teachers."
              body="Meet the verified educators, TTC coordinators, and school mentors driving the Primary Teacher Residency Program across Rwanda."
              cta="Meet Full Community"
              href="/team"
            />
            <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {publicCoordinators.slice(0, 2).map((c) => (
                <article key={`coord-${c.id}`} className="surface-card glass-card-hover flex flex-col overflow-visible p-5">
                  <div className="mb-3">
                    {c.photoUrl ? (
                      <HoverPreviewImage src={c.photoUrl} alt={c.fullName} aspectClassName="aspect-[4/3]" objectPosition="center 20%" />
                    ) : (
                      <div className="flex aspect-[4/3] items-center justify-center rounded-xl bg-gradient-to-br from-[#0b2347] to-[#0284c7] text-lg font-extrabold text-white">
                        {String(c.fullName || "PC").slice(0, 2).toUpperCase()}
                      </div>
                    )}
                  </div>
                  <span className="w-fit rounded-full bg-[#0098d9]/12 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#0284c7]">
                    Programme Coordinator
                  </span>
                  <h3 className="font-display mt-2 text-base font-extrabold text-[#0b2347]">{c.fullName}</h3>
                  <p className="mt-1 text-xs font-medium text-slate-500">{c.organization}</p>
                </article>
              ))}
              {publicMentors.slice(0, 2).map((m) => (
                <article key={`mentor-${m.id}`} className="surface-card glass-card-hover flex flex-col overflow-visible p-5">
                  <div className="mb-3">
                    {m.photoUrl ? (
                      <HoverPreviewImage src={m.photoUrl} alt={m.fullName} aspectClassName="aspect-[4/3]" objectPosition="center 20%" />
                    ) : (
                      <div className="flex aspect-[4/3] items-center justify-center rounded-xl bg-gradient-to-br from-teal-800 to-teal-600 text-lg font-extrabold text-white">
                        {String(m.fullName || "PM").slice(0, 2).toUpperCase()}
                      </div>
                    )}
                  </div>
                  <span className="w-fit rounded-full bg-teal-50 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-teal-700">
                    Programme Mentor
                  </span>
                  <h3 className="font-display mt-2 text-base font-extrabold text-[#0b2347]">{m.fullName}</h3>
                  <p className="mt-1 text-xs font-medium text-slate-500">{m.organization}</p>
                </article>
              ))}
              {publicResidents.slice(0, 4).map((r) => (
                <Link key={`res-${r.id}`} href={`/resident-teacher/${r.id}`} className="surface-card glass-card-hover flex flex-col overflow-visible p-5">
                  <div className="mb-3">
                    {r.photoUrl ? (
                      <HoverPreviewImage src={r.photoUrl} alt={r.fullName} aspectClassName="aspect-[4/3]" objectPosition="center 20%" />
                    ) : (
                      <div className="flex aspect-[4/3] items-center justify-center rounded-xl bg-gradient-to-br from-[#06142e] to-[#0098d9] text-lg font-extrabold text-white">
                        {String(r.fullName || "RT").slice(0, 2).toUpperCase()}
                      </div>
                    )}
                  </div>
                  <span className="w-fit rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-emerald-700">
                    Resident Teacher
                  </span>
                  <h3 className="font-display mt-2 text-base font-extrabold text-[#0b2347]">{r.fullName}</h3>
                  <p className="mt-1 text-xs font-medium text-slate-500">{r.modelSchool || "PTRP Model School"}</p>
                </Link>
              ))}
            </div>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/team" className="button-secondary text-xs">Meet Coordinators & Mentors <ArrowUpRight className="size-3.5" /></Link>
              <Link href="/residents" className="button-secondary text-xs">Explore Resident Teachers <ArrowUpRight className="size-3.5" /></Link>
              <Link href="/practices" className="button-primary text-xs">Best Practices Library <ArrowUpRight className="size-3.5" /></Link>
            </div>
          </div>
        </section>
      )}

      {/* 10. ALUMNI & COMMUNITY INVITATION */}
      <PhotoBand image="gallery/gallery-08.jpg" objectPosition="center 28%" overlay="navy" className="py-20 md:py-28">
        <div className="mx-auto max-w-[1400px] px-5 md:px-8 lg:px-12">
          <div className="glass-panel-dark p-8 sm:p-10 lg:p-12">
            <div className="grid gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:items-center">
              <div>
                <span className="glass-pill">Join the Community</span>
                <h2 className="font-display mt-4 max-w-2xl text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-4xl">
                  Connect with fellow PTRP graduates across Rwanda.
                </h2>
                <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-200/90">
                  Are you a graduate of the Primary Teacher Residency Program, a mentor teacher, or an education partner? Share classroom practice, register your resident profile, and help strengthen primary education.
                </p>
              </div>
              <div className="flex flex-col gap-3 sm:flex-row lg:justify-end">
                <Link href="/contact" className="button-primary px-6 py-3.5 text-xs">
                  Join the Network <ArrowUpRight className="size-4" />
                </Link>
                <Link href="/partners" className="button-ghost-light px-6 py-3.5 text-xs">
                  Partner With Us
                </Link>
              </div>
            </div>
            <div className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-2 border-t border-white/14 pt-5 text-xs font-semibold text-slate-300">
              <span className="inline-flex items-center gap-2">
                <Handshake className="size-4 text-[#38bdf8]" /> {brand.name} · {brand.tagline}
              </span>
              <span>100 Residents · 12-Month Residency · 17 Model Schools · 2 Host TTCs</span>
            </div>
          </div>
        </div>
      </PhotoBand>
    </main>
  );
}
