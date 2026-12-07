import { useMemo, useState } from "react";
import { ArrowUpRight, CalendarDays, Film, PlayCircle, Search, ShieldCheck, Youtube } from "lucide-react";
import { GlassPanel } from "@/components/ptrp/DesignSystem";
import { PageHero } from "@/components/ptrp/PageHero";
import { PublicImage } from "@/components/ptrp/PublicImage";
import { SectionHeading } from "@/components/ptrp/SectionHeading";
import {
  buildYouTubeEmbedUrl,
  buildYouTubeThumbnailUrl,
  extractYouTubeId,
  formatArchiveDate,
  mergeDeduplicatedArchive,
} from "@/components/ptrp/socialHelpers";
import { socialLinks } from "@/data/ptrp";
import { verifiedVideos, type VerifiedVideoItem } from "@/data/socialArchive";
import { queryKeys, useApiQuery } from "@/lib/api";

function mapDbVideo(row: any): VerifiedVideoItem | null {
  const rawUrl = String(row.postUrl || row.embedUrl || row.mediaUrl || "").trim();
  const ytId = extractYouTubeId(rawUrl);
  const embedUrl = row.embedUrl || (ytId ? buildYouTubeEmbedUrl(ytId) : "");
  const thumbnailUrl = row.thumbnailUrl || row.mediaUrl || (ytId ? buildYouTubeThumbnailUrl(ytId) : "");
  if (!rawUrl || !embedUrl) return null;

  return {
    id: `db-video-${row.id}`,
    platform: (row.platform || "youtube") as any,
    platformPostId: row.platformPostId || ytId || String(row.id),
    title: row.title || row.message?.slice(0, 90) || "PTRP Video",
    description: row.message || "Official video shared through the PTR Alumni Network archive.",
    channelName: row.authorName || row.accountName || "PTR Alumni Network",
    channelUrl: rawUrl,
    postUrl: rawUrl,
    embedUrl,
    thumbnailUrl,
    publishedAt: row.publishedAt || row.createdAt || "",
    category: (row.category || "Events and Celebrations") as any,
    tags: String(row.tags || "")
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean),
    attribution: row.attribution || `${row.platform || "YouTube"} · ${row.authorName || "PTR Alumni Network"}`,
    schoolName: row.schoolName || undefined,
  };
}

export default function VideosPage() {
  const { data: dbVideoRows } = useApiQuery<any[]>(queryKeys.socialPosts, "social/posts?section=videos&limit=40");

  const videos = useMemo(() => {
    const dbVideos = (dbVideoRows ?? []).map(mapDbVideo).filter((v): v is VerifiedVideoItem => Boolean(v));
    return mergeDeduplicatedArchive(dbVideos, verifiedVideos);
  }, [dbVideoRows]);

  const categories = useMemo(() => {
    const unique = Array.from(new Set(videos.map((v) => v.category)));
    return ["All", ...unique];
  }, [videos]);

  const [category, setCategory] = useState("All");
  const [query, setQuery] = useState("");
  const [activeVideoId, setActiveVideoId] = useState<string>(verifiedVideos[0].id);

  const filtered = useMemo(
    () =>
      videos.filter((video) => {
        const matchesCat = category === "All" || video.category === category;
        const matchesQuery = `${video.title} ${video.description} ${video.channelName} ${video.category} ${video.schoolName ?? ""}`
          .toLowerCase()
          .includes(query.trim().toLowerCase());
        return matchesCat && matchesQuery;
      }),
    [videos, category, query],
  );

  const activeVideo = videos.find((v) => v.id === activeVideoId) ?? filtered[0] ?? videos[0];
  const officialYouTubeChannel = socialLinks.find((l) => l.key === "youtube")?.href ?? "https://youtube.com/@resident_teachers";

  return (
    <main>
      <PageHero
        eyebrow="Official Video Archive"
        title="PTRP Videos, Ceremonies & Classroom Stories"
        description="Watch official videos from the PTRP Alumni Network YouTube channel alongside verified programme documentation from Rwanda Basic Education Board (REB), Isomo Academy, and FSU Learning Systems Institute."
        meta={`${videos.length} Verified Videos · Official YouTube Embeds`}
        icon={Film}
      >
        <a href="#theater" className="button-primary">
          Watch Featured Video <PlayCircle className="size-4" />
        </a>
        <a href={officialYouTubeChannel} target="_blank" rel="noreferrer" className="button-ghost-light">
          Official YouTube Channel <ArrowUpRight className="size-4" />
        </a>
      </PageHero>

      {/* Active Video Theater Player */}
      <section id="theater" className="scroll-mt-24 bg-[#f5f9fc] py-16 md:py-24">
        <div className="mx-auto max-w-[1400px] px-5 md:px-8 lg:px-12">
          <SectionHeading
            eyebrow="Featured Player"
            title="Verified official PTRP embeds."
            body="Videos stream via official YouTube embeds with original channel attribution and direct links to source publications."
          />

          {activeVideo && (
            <div className="mt-10 grid gap-8 overflow-hidden rounded-3xl border border-white/90 bg-white p-5 shadow-[0_24px_64px_-16px_rgba(7,25,53,0.14)] lg:grid-cols-[1.2fr_0.8fr] lg:p-8">
              <div className="social-video-card">
                <div className="social-video-frame aspect-video w-full">
                  <iframe
                    key={activeVideo.embedUrl}
                    src={activeVideo.embedUrl}
                    title={activeVideo.title}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    referrerPolicy="strict-origin-when-cross-origin"
                    allowFullScreen
                  />
                </div>
              </div>

              <div className="flex flex-col justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-[#0098d9]/12 px-3 py-1 text-[0.65rem] font-extrabold uppercase tracking-wider text-[#0284c7]">
                      {activeVideo.category}
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-3 py-1 text-[0.65rem] font-extrabold uppercase tracking-wider text-rose-700">
                      <Youtube className="size-3.5" /> {activeVideo.channelName}
                    </span>
                  </div>
                  <h2 className="font-editorial mt-4 text-2xl font-bold leading-snug text-[#0b2347] sm:text-3xl">
                    {activeVideo.title}
                  </h2>
                  <div className="mt-3 flex flex-wrap items-center gap-4 text-xs font-semibold text-slate-500">
                    <span className="inline-flex items-center gap-1.5">
                      <CalendarDays className="size-3.5 text-[#0284c7]" />
                      {formatArchiveDate(activeVideo.publishedAt)}
                    </span>
                    <span>{activeVideo.attribution}</span>
                  </div>
                  <p className="mt-4 text-sm leading-7 text-[#475b70]">{activeVideo.description}</p>
                  {activeVideo.tags.length > 0 && (
                    <div className="mt-5 flex flex-wrap gap-1.5">
                      {activeVideo.tags.map((tag) => (
                        <span key={tag} className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[0.68rem] font-semibold text-slate-600">
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-slate-200/80 pt-5">
                  <a href={activeVideo.postUrl} target="_blank" rel="noreferrer" className="button-primary text-xs">
                    Watch Original on YouTube <ArrowUpRight className="size-4" />
                  </a>
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                    <ShieldCheck className="size-4 text-emerald-600" /> Official Source Attribution Preserved
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Filter Bar */}
          <GlassPanel tone="light" className="mt-10 flex flex-col gap-4 p-4 sm:p-5">
            <div className="flex flex-wrap gap-2">
              {categories.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setCategory(item)}
                  className={`rounded-xl border px-3.5 py-2 text-xs font-extrabold uppercase tracking-wider transition-all ${
                    category === item
                      ? "border-[#0098d9] bg-gradient-to-r from-[#0098d9] to-[#0284c7] text-white shadow-sm"
                      : "border-slate-200 bg-white text-slate-600 hover:border-[#0098d9]/50 hover:text-[#0284c7]"
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>
            <label className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-2.5 focus-within:border-[#0098d9] focus-within:ring-2 focus-within:ring-[#0098d9]/15">
              <Search className="size-4 shrink-0 text-[#0284c7]" />
              <span className="sr-only">Search videos</span>
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by video title, partner channel, topic, or school…"
                className="w-full bg-transparent text-sm text-[#0b2347] outline-none placeholder:text-slate-400"
              />
            </label>
          </GlassPanel>

          {/* Video Library Grid */}
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {filtered.map((video) => {
              const isSelected = activeVideo?.id === video.id;
              return (
                <article
                  key={video.id}
                  className={`surface-card glass-card-hover group flex h-full flex-col overflow-hidden transition-all ${
                    isSelected ? "!border-[#0098d9] ring-2 ring-[#0098d9]/20" : ""
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setActiveVideoId(video.id);
                      document.getElementById("theater")?.scrollIntoView({ behavior: "smooth", block: "start" });
                    }}
                    className="media-frame relative aspect-video w-full bg-[#06142e] text-left"
                    aria-label={`Play video: ${video.title}`}
                  >
                    <PublicImage
                      src={video.thumbnailUrl}
                      alt={video.title}
                      className="h-full w-full object-cover"
                      loading="lazy"
                    />
                    <span className="absolute bottom-3 right-3 flex size-10 items-center justify-center rounded-full border border-white/30 bg-[#06142e]/80 text-white shadow-lg backdrop-blur-md transition-transform group-hover:scale-110 group-hover:bg-[#0098d9]">
                      <PlayCircle className="size-5" />
                    </span>
                  </button>

                  <div className="flex flex-1 flex-col p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="rounded-full bg-[#0098d9]/10 px-2.5 py-0.5 text-[0.62rem] font-extrabold uppercase tracking-wider text-[#0284c7]">
                        {video.category}
                      </span>
                      <span className="text-[0.68rem] font-semibold text-slate-400">{formatArchiveDate(video.publishedAt)}</span>
                    </div>
                    <p className="mt-2 truncate text-[0.7rem] font-bold text-[#0284c7]">{video.channelName}</p>
                    <h3 className="font-display mt-1 line-clamp-2 text-base font-extrabold leading-snug text-[#0b2347]">
                      {video.title}
                    </h3>
                    <p className="mt-2 line-clamp-3 flex-1 text-xs leading-relaxed text-[#52677d]">
                      {video.description}
                    </p>
                    <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3.5 text-xs font-extrabold">
                      <button
                        type="button"
                        onClick={() => {
                          setActiveVideoId(video.id);
                          document.getElementById("theater")?.scrollIntoView({ behavior: "smooth", block: "start" });
                        }}
                        className="inline-flex items-center gap-1 uppercase tracking-wider text-[#0284c7] hover:text-[#0098d9]"
                      >
                        {isSelected ? "Playing Now" : "Play Video"} <PlayCircle className="size-3.5" />
                      </button>
                      <a
                        href={video.postUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-slate-500 hover:text-[#0b2347]"
                      >
                        Source <ArrowUpRight className="size-3.5" />
                      </a>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>
    </main>
  );
}
