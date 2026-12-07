import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowUpRight, CalendarDays, Filter, MessageCircle, Search, Sparkles, Video } from "lucide-react";
import { Link } from "wouter";
import { GlassPanel, PhotoBand } from "@/components/ptrp/DesignSystem";
import { PageHero } from "@/components/ptrp/PageHero";
import { PublicImage } from "@/components/ptrp/PublicImage";
import { SectionHeading } from "@/components/ptrp/SectionHeading";
import { apiRequest, queryKeys, useApiQuery } from "@/lib/api";
import { newsIdeas } from "@/data/ptrp";
import { verifiedPublications } from "@/data/socialArchive";
import { formatArchiveDate, mergeDeduplicatedArchive } from "@/components/ptrp/socialHelpers";

type NewsPost = {
  slug: string;
  platform: string;
  platformPostId: string;
  category: string;
  date: string;
  title: string;
  excerpt: string;
  body: string[];
  hashtags: string[];
  imageUrl?: string | null;
  imageCredit?: string;
  sourceName?: string;
  sourceUrl?: string;
  postUrl?: string;
};

function mapApiPost(post: any): NewsPost {
  return {
    slug: String(post.slug ?? post.id),
    platform: "website",
    platformPostId: String(post.slug ?? post.id),
    category: post.category || "Announcements",
    date: formatArchiveDate(post.publishedAt || post.createdAt),
    title: post.title,
    excerpt: post.excerpt ?? "",
    body: String(post.body ?? "").split(/\n+/).filter(Boolean),
    hashtags: [],
    imageUrl: post.imageUrl ?? null,
    sourceName: "PTR Alumni Network",
    postUrl: String(post.slug ?? post.id),
  };
}

function mapSocialNewsPost(post: any): NewsPost {
  return {
    slug: `social-${post.id}`,
    platform: post.platform || "website",
    platformPostId: post.platformPostId || String(post.id),
    category: post.category || "Community Engagement",
    date: formatArchiveDate(post.publishedAt || post.createdAt),
    title: post.title || post.message?.slice(0, 90) || "Official PTRP Update",
    excerpt: post.message?.slice(0, 220) || "",
    body: String(post.message ?? "").split(/\n+/).filter(Boolean),
    hashtags: String(post.tags || "").split(",").map((t) => t.trim()).filter(Boolean),
    imageUrl: post.thumbnailUrl || post.mediaUrl || null,
    imageCredit: post.attribution || undefined,
    sourceName: post.authorName || post.accountName || "PTR Alumni Network",
    sourceUrl: post.postUrl || undefined,
    postUrl: post.postUrl || `social-${post.id}`,
  };
}

const categoryIcons: Record<string, typeof MessageCircle> = {
  Events: CalendarDays,
  Training: Sparkles,
  "Success Stories": MessageCircle,
  Announcements: Filter,
  Videos: Video,
};

export default function NewsPage() {
  const [apiPosts, setApiPosts] = useState<any[] | null>(null);
  const { data: socialNewsRows } = useApiQuery<any[]>(queryKeys.socialPosts, "social/posts?section=news&limit=40");

  useEffect(() => {
    let cancelled = false;
    apiRequest<any[]>("news")
      .then((data) => {
        if (!cancelled) setApiPosts(data);
      })
      .catch((e) => {
        console.error("NEWS fetch error", e);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const posts: NewsPost[] = useMemo(() => {
    const dbNews = (apiPosts ?? []).map(mapApiPost);
    const dbSocial = (socialNewsRows ?? []).map(mapSocialNewsPost);
    const verifiedMapped: NewsPost[] = verifiedPublications.map((item) => ({
      slug: item.slug,
      platform: item.platform,
      platformPostId: item.platformPostId,
      category: item.category,
      date: item.date,
      title: item.title,
      excerpt: item.excerpt,
      body: item.body,
      hashtags: item.hashtags,
      imageUrl: item.imageUrl,
      imageCredit: item.imageCredit,
      sourceName: item.sourceName,
      sourceUrl: item.sourceUrl,
      postUrl: item.postUrl,
    }));
    return mergeDeduplicatedArchive([...dbNews, ...dbSocial], verifiedMapped);
  }, [apiPosts, socialNewsRows]);

  const activeCategories = useMemo(
    () => ["All", ...Array.from(new Set(posts.map((p) => p.category)))],
    [posts],
  );
  const [category, setCategory] = useState("All");
  const [query, setQuery] = useState("");
  const [selectedSlug, setSelectedSlug] = useState("");
  const articleRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!selectedSlug && posts.length) setSelectedSlug(posts[0].slug);
  }, [posts, selectedSlug]);

  const filtered = useMemo(
    () =>
      posts.filter((post) => {
        const matchesCategory = category === "All" || post.category === category;
        const matchesQuery = `${post.title} ${post.excerpt} ${post.category}`
          .toLowerCase()
          .includes(query.trim().toLowerCase());
        return matchesCategory && matchesQuery;
      }),
    [posts, category, query],
  );

  const selected = posts.find((post) => post.slug === selectedSlug) ?? filtered[0] ?? posts[0];

  const choosePost = (slug: string) => {
    setSelectedSlug(slug);
    articleRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <main>
      <PageHero
        eyebrow="News & Activities"
        title="What We Are Doing"
        description="Events, training workshops, classroom milestones, research announcements, and videos from the PTR Alumni Network across Rwanda."
        meta="Verified Programme Updates"
        icon={MessageCircle}
      >
        <a href="#updates" className="button-primary">
          Read Latest Stories <ArrowUpRight className="size-4" />
        </a>
        <Link href="/contact" className="button-ghost-light">
          Share a Story
        </Link>
      </PageHero>

      <section id="updates" className="scroll-mt-24 bg-[#f5f9fc] py-20 md:py-28">
        <div className="mx-auto max-w-[1400px] px-5 md:px-8 lg:px-12">
          <SectionHeading
            eyebrow="Latest Updates"
            title="Stories from the network."
            body="Filter by category or search the archive. Every published update is reviewed before appearing publicly."
          />

          {/* Glass Filter Bar */}
          <GlassPanel tone="light" className="mt-8 flex flex-col gap-4 p-4 sm:p-5">
            <div className="flex flex-wrap gap-2">
              {activeCategories.map((item) => {
                const active = category === item;
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => {
                      setCategory(item);
                      const first = posts.find((post) => item === "All" || post.category === item);
                      if (first) setSelectedSlug(first.slug);
                    }}
                    className={`rounded-xl border px-3.5 py-2 text-xs font-extrabold uppercase tracking-wider transition-all ${
                      active
                        ? "border-[#0098d9] bg-gradient-to-r from-[#0098d9] to-[#0284c7] text-white shadow-sm"
                        : "border-slate-200 bg-white text-slate-600 hover:border-[#0098d9]/50 hover:text-[#0284c7]"
                    }`}
                  >
                    {item}
                  </button>
                );
              })}
            </div>
            <label className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-2.5 focus-within:border-[#0098d9] focus-within:ring-2 focus-within:ring-[#0098d9]/15">
              <Search className="size-4 shrink-0 text-[#0284c7]" />
              <span className="sr-only">Search updates</span>
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search news, training sessions, and programme updates…"
                className="w-full bg-transparent text-sm text-[#0b2347] outline-none placeholder:text-slate-400"
              />
            </label>
          </GlassPanel>

          {/* Featured Reader */}
          {selected && (
            <div
              ref={articleRef}
              className="mt-8 grid scroll-mt-28 gap-8 overflow-hidden rounded-2xl border border-white/90 bg-white p-6 shadow-[0_24px_64px_-16px_rgba(7,25,53,0.12)] lg:grid-cols-[0.88fr_1.12fr] lg:p-10"
            >
              <div className="flex flex-col justify-between rounded-2xl border border-[#0b2347] bg-gradient-to-br from-[#06142e] via-[#0b2347] to-[#113968] p-6 text-white sm:p-8">
                <div>
                  <span className="glass-pill">Featured Story</span>
                  <div className="mt-5 flex items-center gap-2.5 text-xs font-bold uppercase tracking-wider text-slate-300">
                    <CalendarDays className="size-4 text-[#7dd3fc]" />
                    {selected.date}
                  </div>
                  <h2 className="font-display mt-4 text-2xl font-extrabold leading-snug tracking-tight text-white sm:text-3xl">
                    {selected.title}
                  </h2>
                  <p className="mt-4 text-sm leading-7 text-slate-200/85">{selected.excerpt}</p>
                  {selected.imageUrl && (
                    <div className="mt-5 overflow-hidden rounded-xl border border-white/15">
                      <PublicImage
                        src={selected.imageUrl}
                        alt={selected.title}
                        className="aspect-[16/9] w-full object-cover"
                        loading="lazy"
                      />
                    </div>
                  )}
                </div>
                {selected.hashtags.length > 0 && (
                  <div className="mt-7 flex flex-wrap gap-2 border-t border-white/12 pt-5">
                    {selected.hashtags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-lg border border-white/14 bg-white/[0.06] px-2.5 py-1 text-[0.65rem] font-semibold text-slate-200"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-col">
                <div className="flex flex-wrap items-center gap-3 border-b border-slate-200/80 pb-5">
                  <span className="rounded-full bg-[#0098d9]/12 px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-[#0284c7]">
                    {selected.category}
                  </span>
                  <span className="text-xs font-semibold text-slate-500">
                    {selected.sourceName || "PTR Alumni Network"}
                  </span>
                  {selected.imageCredit && (
                    <span className="text-xs text-slate-400">· {selected.imageCredit}</span>
                  )}
                </div>
                <div className="mt-6 flex-1 space-y-4">
                  {selected.body.map((paragraph, idx) => (
                    <p key={`${idx}-${paragraph.slice(0, 24)}`} className="text-[0.98rem] leading-[1.85] text-[#475b70]">
                      {paragraph}
                    </p>
                  ))}
                </div>
                <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-slate-200/80 pt-5">
                  <span className="text-xs font-semibold text-slate-500">
                    {selected.sourceName ? `Original Source: ${selected.sourceName}` : "Published by the PTR Alumni Network"}
                  </span>
                  <div className="flex flex-wrap items-center gap-3">
                    {selected.sourceUrl && (
                      <a
                        href={selected.sourceUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="button-primary px-4 py-2 text-xs"
                      >
                        Read Original Publication <ArrowUpRight className="size-3.5" />
                      </a>
                    )}
                    <Link
                      href="/contact"
                      className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#0284c7] hover:text-[#0098d9]"
                    >
                      Submit a Correction or Story <ArrowUpRight className="size-4" />
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Article Cards Grid */}
          <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map((post) => {
              const Icon = categoryIcons[post.category] ?? MessageCircle;
              const isSelected = selected?.slug === post.slug;
              return (
                <article
                  key={post.slug}
                  className={`surface-card glass-card-hover group flex h-full flex-col overflow-hidden text-left ${
                    isSelected ? "!border-[#0098d9] ring-2 ring-[#0098d9]/20" : ""
                  }`}
                >
                  {post.imageUrl && (
                    <button
                      type="button"
                      onClick={() => choosePost(post.slug)}
                      className="media-frame block aspect-[16/10] w-full bg-[#06142e] text-left"
                    >
                      <PublicImage
                        src={post.imageUrl}
                        alt={post.title}
                        className="h-full w-full object-cover"
                        loading="lazy"
                      />
                    </button>
                  )}
                  <div className="flex flex-1 flex-col p-6">
                    <div className="flex items-center justify-between gap-3">
                      <span className="inline-flex items-center gap-2 rounded-full bg-[#0098d9]/10 px-3 py-1 text-[0.64rem] font-extrabold uppercase tracking-wider text-[#0284c7]">
                        <Icon className="size-3.5" />
                        {post.category}
                      </span>
                      <span className="text-xs font-semibold text-slate-400">{post.date}</span>
                    </div>
                    <h3 className="font-display mt-4 text-lg font-extrabold leading-snug text-[#0b2347] group-hover:text-[#0284c7]">
                      <button type="button" onClick={() => choosePost(post.slug)} className="text-left">
                        {post.title}
                      </button>
                    </h3>
                    <p className="mt-2.5 flex-1 text-sm leading-relaxed text-[#52677d]">{post.excerpt}</p>
                    <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
                      <button
                        type="button"
                        onClick={() => choosePost(post.slug)}
                        className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#0284c7]"
                      >
                        {isSelected ? "Reading now" : "Read summary"} <ArrowUpRight className="size-4" />
                      </button>
                      {post.sourceUrl && (
                        <a
                          href={post.sourceUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[0.7rem] font-bold text-slate-500 hover:text-[#0284c7]"
                        >
                          {post.sourceName || "Original Source"} ↗
                        </a>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {filtered.length === 0 && (
            <div className="mt-10 rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
              <MessageCircle className="mx-auto size-9 text-[#0284c7]" />
              <p className="font-display mt-4 text-base font-bold text-[#0b2347]">No updates match that search.</p>
              <button
                type="button"
                onClick={() => {
                  setCategory("All");
                  setQuery("");
                }}
                className="button-secondary mt-4 text-xs"
              >
                Clear Filters
              </button>
            </div>
          )}
        </div>
      </section>

      <PhotoBand image="gallery/gallery-04.jpg" objectPosition="center 30%" overlay="navy" className="py-20 md:py-28">
        <div className="mx-auto max-w-[1400px] px-5 md:px-8 lg:px-12">
          <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
            <div>
              <SectionHeading
                light
                eyebrow="Editorial Roadmap"
                title="What the network is documenting next."
                body="As PTRP alumni teach across districts, the network continues gathering classroom stories, regional workshops, and partner updates."
              />
              <div className="mt-7 flex flex-wrap gap-2">
                {activeCategories
                  .filter((item) => item !== "All")
                  .map((item) => (
                    <span
                      key={item}
                      className="rounded-xl border border-white/16 bg-white/[0.08] px-3.5 py-2 text-xs font-bold text-white backdrop-blur-md"
                    >
                      {item}
                    </span>
                  ))}
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {newsIdeas.map((idea, index) => (
                <div key={idea} className="glass-panel-dark flex items-start gap-3 p-4">
                  <span className="tabular-nums flex size-7 shrink-0 items-center justify-center rounded-lg bg-[#0098d9]/30 text-xs font-extrabold text-[#7dd3fc]">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <p className="text-sm font-semibold leading-6 text-slate-100">{idea}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </PhotoBand>

      <section className="cta-band py-16 md:py-20">
        <div className="mx-auto flex max-w-[1400px] flex-col gap-6 px-5 md:flex-row md:items-center md:justify-between md:px-8 lg:px-12">
          <div className="flex items-center gap-4">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-xl border border-white/18 bg-white/10 text-[#7dd3fc]">
              <MessageCircle className="size-6" />
            </span>
            <div>
              <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-[#7dd3fc]">Your Classroom Story</p>
              <p className="font-display mt-1 text-xl font-extrabold text-white">
                Share a teaching milestone or school activity with the network.
              </p>
            </div>
          </div>
          <Link href="/contact" className="button-ghost-light">
            Submit an Update <ArrowUpRight className="size-4" />
          </Link>
        </div>
      </section>
    </main>
  );
}
