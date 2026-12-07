import { describe, expect, it } from "vitest";
import {
  buildYouTubeEmbedUrl,
  buildYouTubeThumbnailUrl,
  detectSocialPlatform,
  extractYouTubeId,
  mergeDeduplicatedArchive,
  normalizeSocialKey,
  SOCIAL_ARCHIVE_CATEGORIES,
} from "./socialHelpers";
import { officialChannelsStatus, verifiedPublications, verifiedSocialPosts, verifiedVideos } from "@/data/socialArchive";

describe("socialHelpers & verified social archive", () => {
  it("extracts YouTube video IDs from watch, shortlink, shorts, and embed URLs", () => {
    expect(extractYouTubeId("https://www.youtube.com/watch?v=lC02vVJrMiE")).toBe("lC02vVJrMiE");
    expect(extractYouTubeId("https://youtu.be/kDFHWe75e-I")).toBe("kDFHWe75e-I");
    expect(extractYouTubeId("https://www.youtube.com/shorts/kDFHWe75e-I?feature=share")).toBe("kDFHWe75e-I");
    expect(extractYouTubeId("https://www.youtube.com/embed/EeTA_WE6Vvs?rel=0")).toBe("EeTA_WE6Vvs");
    expect(extractYouTubeId("https://www.mineduc.gov.rw/")).toBeNull();
  });

  it("builds official embed and thumbnail URLs cleanly", () => {
    expect(buildYouTubeEmbedUrl("NtoXkfmJCzo")).toBe("https://www.youtube.com/embed/NtoXkfmJCzo?rel=0");
    expect(buildYouTubeThumbnailUrl("NtoXkfmJCzo")).toBe("https://i.ytimg.com/vi/NtoXkfmJCzo/hqdefault.jpg");
  });

  it("detects platforms across social and institutional web URLs", () => {
    expect(detectSocialPlatform("https://youtu.be/kDFHWe75e-I")).toBe("youtube");
    expect(detectSocialPlatform("https://facebook.com/resident.teachers")).toBe("facebook");
    expect(detectSocialPlatform("https://www.instagram.com/resident_teachers/")).toBe("instagram");
    expect(detectSocialPlatform("https://x.com/teacheresidents/status/2117248052180500696")).toBe("x");
    expect(detectSocialPlatform("https://vm.tiktok.com/ZS9ysnRnYFJEb-4sRbQ/")).toBe("tiktok");
    expect(detectSocialPlatform("https://www.mineduc.gov.rw/news-detail/primary-teacher-residency-pilot-program-for-ttcs-launched")).toBe("website");
  });

  it("deduplicates database items against bundled archive entries cleanly", () => {
    const dbItems = [
      { platform: "youtube", platformPostId: "kDFHWe75e-I", postUrl: "https://www.youtube.com/watch?v=kDFHWe75e-I", title: "DB Override Title" },
    ];
    const merged = mergeDeduplicatedArchive(dbItems, verifiedVideos as any);
    expect(merged).toHaveLength(verifiedVideos.length);
    expect(merged[0].title).toBe("DB Override Title");
    expect(normalizeSocialKey("youtube", "https://youtu.be/kDFHWe75e-I")).toBe("youtube:kDFHWe75e-I");
  });

  it("ensures all verified videos, publications, and channels are properly attributed and duplicate-free", () => {
    const categorySet = new Set<string>(SOCIAL_ARCHIVE_CATEGORIES);

    const videoIds = verifiedVideos.map((v) => v.platformPostId);
    expect(new Set(videoIds).size).toBe(verifiedVideos.length);
    for (const video of verifiedVideos) {
      expect(categorySet.has(video.category)).toBe(true);
      expect(video.embedUrl.startsWith("https://www.youtube.com/embed/")).toBe(true);
      expect(video.thumbnailUrl.startsWith("https://i.ytimg.com/vi/")).toBe(true);
      expect(video.attribution.length).toBeGreaterThan(3);
    }

    const slugs = verifiedPublications.map((p) => p.slug);
    expect(new Set(slugs).size).toBe(verifiedPublications.length);
    for (const pub of verifiedPublications) {
      expect(categorySet.has(pub.category)).toBe(true);
      expect(pub.sourceUrl.startsWith("https://")).toBe(true);
    }

    expect(verifiedSocialPosts.length).toBeGreaterThanOrEqual(3);
    expect(officialChannelsStatus.length).toBe(7);
  });
});
