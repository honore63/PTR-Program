import { describe, expect, it } from "vitest";
import {
  DEFAULT_APPEARANCE,
  defaultPageSlidesConfig,
  getThemeOverlayGradient,
  normalizeAppearance,
  resolveHeroSlides,
} from "./appearanceHelpers";

const ALL_MANAGED_SLUGS = [
  "home",
  "about",
  "impact",
  "network",
  "news",
  "gallery",
  "videos",
  "alumni",
  "resources",
  "partners",
  "contact",
  "team",
  "residents",
  "register-resident",
  "resident-teacher",
] as const;

describe("appearanceHelpers", () => {
  it("provides 3 non-empty curated slides for every public route", () => {
    for (const slug of ALL_MANAGED_SLUGS) {
      const slides = defaultPageSlidesConfig[slug];
      expect(slides).toBeDefined();
      expect(slides.length).toBeGreaterThanOrEqual(3);
      for (const slide of slides) {
        expect(slide.src.trim().length).toBeGreaterThan(0);
        expect(slide.alt.trim().length).toBeGreaterThan(0);
        expect(slide.position.trim().length).toBeGreaterThan(0);
      }
    }
  });

  it("assigns distinct primary hero photography across every route", () => {
    const primarySources = ALL_MANAGED_SLUGS.map((slug) => defaultPageSlidesConfig[slug][0]?.src);
    expect(new Set(primarySources).size).toBe(ALL_MANAGED_SLUGS.length);
  });

  it("prefers enabled DB slides over single banner image and defaults", () => {
    const resolved = resolveHeroSlides(
      "about",
      {
        slug: "about",
        imageUrl: "/uploads/single-banner.jpg",
        slides: [
          { id: 1, pageSlug: "about", imageUrl: "/uploads/disabled.jpg", isEnabled: 0 },
          { id: 2, pageSlug: "about", imageUrl: "/uploads/slide-a.jpg", title: "Slide A", isEnabled: 1 },
          { id: 3, pageSlug: "about", imageUrl: "/uploads/slide-b.jpg", altText: "Slide B alt", isEnabled: true },
        ],
      },
      "storage/fallback.jpg",
    );

    expect(resolved).toHaveLength(2);
    expect(resolved[0]).toMatchObject({ id: 2, src: "/uploads/slide-a.jpg", title: "Slide A" });
    expect(resolved[1]).toMatchObject({ id: 3, src: "/uploads/slide-b.jpg", alt: "Slide B alt" });
  });

  it("falls back cleanly to banner single image or default multi-slide sequence", () => {
    const singleBanner = resolveHeroSlides("impact", {
      slug: "impact",
      imageUrl: "/uploads/custom-impact.jpg",
      imageAlt: "Custom impact banner",
      imagePosition: "center 20%",
      slides: [],
    });
    expect(singleBanner).toEqual([
      { src: "/uploads/custom-impact.jpg", alt: "Custom impact banner", position: "center 20%" },
    ]);

    const defaults = resolveHeroSlides("news", null, "storage/custom-extra.jpg", "Extra alt");
    expect(defaults.length).toBe(4);
    expect(defaults[0].src).toBe("storage/custom-extra.jpg");
    expect(defaults[1].src).toBe(defaultPageSlidesConfig.news[0].src);
  });

  it("normalizes and clamps appearance bounds safely", () => {
    expect(normalizeAppearance(null)).toEqual(DEFAULT_APPEARANCE);

    const clamped = normalizeAppearance({
      transitionEffect: "zoom",
      intervalMs: 500,
      overlayOpacity: 5,
      glassBlurPx: 99,
      themePreset: "teal-modern",
    });

    expect(clamped).toEqual({
      transitionEffect: "zoom",
      intervalMs: 2500,
      overlayOpacity: 0.95,
      glassBlurPx: 32,
      themePreset: "teal-modern",
    });
  });

  it("builds valid CSS linear gradients for all theme presets", () => {
    const presets = ["navy-institutional", "slate-editorial", "teal-modern", "warm-academic"] as const;
    for (const preset of presets) {
      const gradient = getThemeOverlayGradient(preset, 0.72);
      expect(gradient.startsWith("linear-gradient(")).toBe(true);
      expect(gradient).toContain("rgba(");
    }
  });
});
