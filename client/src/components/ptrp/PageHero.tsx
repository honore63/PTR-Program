import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, GraduationCap, Tag } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Link, useLocation } from "wouter";
import { queryKeys, useApiQuery } from "@/lib/api";
import { PublicImage } from "./PublicImage";
import { RotatingBannerHeading } from "./RotatingBannerHeading";
import { getBannerHeadings } from "./bannerHeadings";
import { PAGE_HERO_CARDS } from "./pageHeroCards";
import {
  defaultPageSlidesConfig,
  normalizeAppearance,
  resolveHeroSlides,
  type PageBannerApiResponse,
} from "./appearanceHelpers";

export { defaultPageSlidesConfig };

export type PageBannerRecord = PageBannerApiResponse;

export const defaultPageBannerConfig: Record<
  string,
  { src: string; position: string; credit: string; alt: string }
> = Object.fromEntries(
  Object.entries(defaultPageSlidesConfig).map(([slug, list]) => {
    const first = list[0];
    return [
      slug,
      {
        src: first.src,
        position: first.position,
        credit: first.caption ? `Photo: ${first.caption}` : "Photo: PTRP Rwanda",
        alt: first.alt,
      },
    ];
  }),
);

type PageHeroProps = {
  eyebrow: string;
  title: string;
  description: string;
  meta?: string;
  icon?: LucideIcon;
  image?: string;
  imageAlt?: string;
  imageCredit?: string;
  imagePosition?: string;
  editorial?: boolean;
  children?: React.ReactNode;
};

export function PageHero({
  eyebrow,
  title,
  description,
  meta,
  icon: Icon = GraduationCap,
  image,
  imageAlt = "",
  imageCredit,
  imagePosition,
  editorial = true,
  children,
}: PageHeroProps) {
  const [location] = useLocation();
  const reduceMotion = useReducedMotion();
  const slug = location === "/" ? "home" : location.replace(/^\/+|\/+$/g, "");
  const bannerSlug = slug.startsWith("resident-teacher/") ? "resident-teacher" : slug;

  const bannerQuery = useApiQuery<PageBannerApiResponse | null>(
    queryKeys.publicPageBanner(bannerSlug),
    `banners/${bannerSlug}`,
    Object.hasOwn(defaultPageSlidesConfig, bannerSlug),
  );
  const banner = bannerQuery.data;
  const appearance = useMemo(() => normalizeAppearance(banner?.appearance), [banner?.appearance]);
  const slides = useMemo(
    () => resolveHeroSlides(bannerSlug, banner, image, imageAlt, imagePosition),
    [bannerSlug, banner, image, imageAlt, imagePosition],
  );

  const [slideIndex, setSlideIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    setSlideIndex(0);
  }, [bannerSlug, slides.length]);

  useEffect(() => {
    if (reduceMotion || paused || slides.length <= 1) return;
    const id = window.setInterval(() => {
      setSlideIndex((cur) => (cur + 1) % slides.length);
    }, appearance.intervalMs);
    return () => window.clearInterval(id);
  }, [reduceMotion, paused, slides.length, appearance.intervalMs]);

  const activeSlide = slides[slideIndex % Math.max(1, slides.length)] ?? slides[0];
  const hasEnabledSlides = (banner?.slides?.filter((s) => Boolean(Number(s.isEnabled ?? 1))).length ?? 0) > 0;
  const showImage = hasEnabledSlides || (banner ? Boolean(Number(banner.isVisible ?? 1)) : Boolean(activeSlide?.src));

  const headings = useMemo(
    () => getBannerHeadings(bannerSlug, title, banner?.title),
    [bannerSlug, title, banner?.title],
  );

  const resolvedCredit = activeSlide?.caption ? `Photo: ${activeSlide.caption}` : imageCredit;
  const heroCards = PAGE_HERO_CARDS[bannerSlug] ?? PAGE_HERO_CARDS.about;
  const scrimAlpha = Math.max(0.28, Math.min(0.68, appearance.overlayOpacity * 0.72)).toFixed(2);
  const scrimAlphaMid = Math.max(0.12, Math.min(0.4, appearance.overlayOpacity * 0.34)).toFixed(2);
  const heroScrim = `linear-gradient(90deg, rgba(15,23,42,${scrimAlpha}) 0%, rgba(15,23,42,${scrimAlphaMid}) 55%, rgba(15,23,42,0.12) 100%)`;

  const goPrev = () => setSlideIndex((cur) => (cur - 1 + slides.length) % slides.length);
  const goNext = () => setSlideIndex((cur) => (cur + 1) % slides.length);

  const transitionInitial = reduceMotion
    ? { opacity: 1 }
    : appearance.transitionEffect === "zoom"
      ? { opacity: 0, scale: 1.05 }
      : appearance.transitionEffect === "slide"
        ? { opacity: 0, x: 24 }
        : { opacity: 0 };

  const transitionAnimate = reduceMotion
    ? { opacity: 1 }
    : appearance.transitionEffect === "zoom"
      ? { opacity: 1, scale: 1.0 }
      : appearance.transitionEffect === "slide"
        ? { opacity: 1, x: 0 }
        : { opacity: 1 };

  const transitionExit = reduceMotion
    ? { opacity: 0 }
    : appearance.transitionEffect === "slide"
      ? { opacity: 0, x: -24 }
      : { opacity: 0 };

  return (
    <div className="bg-white">
      <section
        className={`page-banner relative isolate flex min-h-[410px] items-center overflow-hidden bg-[#111827] text-white sm:min-h-[465px] lg:min-h-[510px] ${
          showImage ? "page-banner-photo" : ""
        }`}
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onTouchStart={(e) => {
          touchStartX.current = e.changedTouches[0]?.clientX ?? null;
          setPaused(true);
        }}
        onTouchEnd={(e) => {
          const startX = touchStartX.current;
          const endX = e.changedTouches[0]?.clientX;
          touchStartX.current = null;
          setPaused(false);
          if (startX === null || endX === undefined || slides.length <= 1) return;
          const dx = endX - startX;
          if (Math.abs(dx) > 45) {
            if (dx > 0) goPrev();
            else goNext();
          }
        }}
      >
        {/* Full-Width Bright Photographic Slideshow */}
        {showImage && activeSlide && (
          <div className="pointer-events-none absolute inset-0 -z-20 overflow-hidden" aria-hidden="true">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={`${bannerSlug}-${activeSlide.src}-${slideIndex}`}
                initial={transitionInitial}
                animate={transitionAnimate}
                exit={transitionExit}
                transition={{ duration: reduceMotion ? 0 : 0.7, ease: [0.22, 1, 0.36, 1] }}
                className="h-full w-full"
              >
                <PublicImage
                  src={activeSlide.src}
                  fallbackSrc={[defaultPageBannerConfig[bannerSlug]?.src || "gallery/gallery-01.jpg", "gallery/gallery-01.jpg"]}
                  alt={activeSlide.alt || `${title} banner`}
                  className="h-full w-full object-cover"
                  objectPosition={activeSlide.position || "center"}
                  fetchPriority="high"
                  loading="eager"
                />
              </motion.div>
            </AnimatePresence>
          </div>
        )}

        {/* Light Photographic Readability Scrim (Preserves Bright Subject Clarity) */}
        <div className="pointer-events-none absolute inset-0 -z-10" style={{ background: heroScrim }} aria-hidden="true" />

        {/* Subtle Top-Right Slideshow Controls */}
        {showImage && (slides.length > 1 || resolvedCredit) && (
          <div className="absolute right-4 top-4 z-20 flex flex-wrap items-center gap-2 sm:right-8 sm:top-5">
            {resolvedCredit && (
              <span className="hidden rounded-full bg-black/45 px-3 py-1 text-[0.62rem] font-semibold uppercase tracking-wider text-white/90 backdrop-blur-sm md:inline-flex">
                {resolvedCredit}
              </span>
            )}
            {slides.length > 1 && (
              <div className="flex items-center gap-1.5 rounded-full bg-black/45 px-2.5 py-1 backdrop-blur-sm">
                <button
                  type="button"
                  onClick={goPrev}
                  aria-label="Previous slide"
                  className="flex size-6 items-center justify-center rounded-full text-white/90 transition hover:bg-white/20"
                >
                  <ChevronLeft className="size-3.5" />
                </button>
                <div className="flex items-center gap-1" role="tablist" aria-label="Hero slide selection">
                  {slides.map((s, idx) => (
                    <button
                      key={`${s.src}-${idx}`}
                      type="button"
                      role="tab"
                      aria-selected={idx === slideIndex}
                      aria-label={`Slide ${idx + 1}: ${s.title || s.alt}`}
                      onClick={() => setSlideIndex(idx)}
                      className={`h-1.5 rounded-full transition-all ${
                        idx === slideIndex ? "w-4 bg-[#38bdf8]" : "w-1.5 bg-white/60 hover:bg-white"
                      }`}
                    />
                  ))}
                </div>
                <button
                  type="button"
                  onClick={goNext}
                  aria-label="Next slide"
                  className="flex size-6 items-center justify-center rounded-full text-white/90 transition hover:bg-white/20"
                >
                  <ChevronRight className="size-3.5" />
                </button>
              </div>
            )}
          </div>
        )}

        {/* Left-Aligned Unboxed White Title & Subtitle */}
        <div className="relative z-10 mx-auto w-full max-w-[1280px] px-5 pb-32 pt-14 sm:pb-36 sm:pt-16 md:px-8 lg:px-10">
          <motion.div
            initial={reduceMotion ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="max-w-3xl"
          >
            <div className="flex flex-wrap items-center gap-2.5 text-[0.7rem] font-extrabold uppercase tracking-[0.16em] text-[#7dd3fc] [text-shadow:0_1px_8px_rgba(0,0,0,0.65)]">
              <Icon className="size-3.5" />
              <span>{banner?.eyebrow || eyebrow}</span>
              {meta && <span className="text-white/80">· {meta}</span>}
            </div>

            <div className="mt-2.5">
              <RotatingBannerHeading
                headings={headings}
                className={`${editorial ? "font-display" : "font-display"} text-3xl font-extrabold leading-[1.08] tracking-[-0.02em] text-white [text-shadow:0_2px_18px_rgba(0,0,0,0.55)] sm:text-5xl lg:text-[3.35rem]`}
              />
            </div>

            <p className="mt-3.5 max-w-2xl text-base font-normal leading-relaxed text-white/95 [text-shadow:0_1px_12px_rgba(0,0,0,0.6)] sm:text-lg">
              {banner?.description || description}
            </p>

            {children && <div className="mt-6 flex flex-wrap items-center gap-3">{children}</div>}
          </motion.div>
        </div>
      </section>

      {/* MINEDUC-Style Signature 3 Crisp White Cards Grid */}
      <div className="relative z-20 mx-auto -mt-20 max-w-[1280px] px-5 pb-12 sm:-mt-24 md:px-8 lg:px-10">
        <div className="grid gap-6 md:grid-cols-3">
          {heroCards.slice(0, 3).map((card) => (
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
                card.href.startsWith("#") ? (
                  <a
                    href={card.href}
                    className="mt-5 inline-flex items-center gap-1 text-xs font-extrabold uppercase tracking-wider text-[#0098d9] hover:text-[#0284c7]"
                  >
                    {card.linkLabel || "Learn more"} →
                  </a>
                ) : (
                  <Link
                    href={card.href}
                    className="mt-5 inline-flex items-center gap-1 text-xs font-extrabold uppercase tracking-wider text-[#0098d9] hover:text-[#0284c7]"
                  >
                    {card.linkLabel || "Learn more"} →
                  </Link>
                )
              )}
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}
