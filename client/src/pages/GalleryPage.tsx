import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, Camera, CheckCircle2, ChevronLeft, ChevronRight, Maximize2, PlayCircle, ShieldCheck, X } from "lucide-react";
import { Link } from "wouter";
import { GlassPanel, PhotoBand } from "@/components/ptrp/DesignSystem";
import { HoverPreviewImage } from "@/components/ptrp/HoverPreviewImage";
import { PageHero } from "@/components/ptrp/PageHero";
import { PublicImage } from "@/components/ptrp/PublicImage";
import { SectionHeading } from "@/components/ptrp/SectionHeading";
import { buildYouTubeEmbedUrl, extractYouTubeId } from "@/components/ptrp/socialHelpers";
import { apiRequest, queryKeys, useApiQuery } from "@/lib/api";
import { galleryAlbums, galleryPhotos, galleryRules } from "@/data/ptrp";

type Album = (typeof galleryAlbums)[number];
type GalleryPhoto = { src: string; alt: string };

export default function GalleryPage() {
  const [activeAlbum, setActiveAlbum] = useState<Album | null>(null);
  const [albumCategory, setAlbumCategory] = useState("All");
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [apiPhotos, setApiPhotos] = useState<GalleryPhoto[] | null>(null);
  const { data: socialGalleryRows } = useApiQuery<any[]>(queryKeys.socialPosts, "social/posts?section=gallery&limit=100");
  const { data: apiAlbumRows = [] } = useApiQuery<any[]>(queryKeys.publicGalleryAlbums, "gallery-albums");
  const { data: settingsData } = useApiQuery<Record<string, string>>(queryKeys.publicSettings, "settings");
  const pageSize = Math.max(8, Number(settingsData?.galleryPerPage || 12) || 12);
  const [visiblePhotoCount, setVisiblePhotoCount] = useState(12);

  useEffect(() => {
    setVisiblePhotoCount(pageSize);
  }, [pageSize]);

  const effectiveAlbums: Album[] = useMemo(() => {
    if (!Array.isArray(apiAlbumRows) || apiAlbumRows.length === 0) return galleryAlbums;
    return apiAlbumRows.map((a, idx) => ({
      title: String(a.title),
      category: String(a.category || "Community Engagement"),
      location: String(a.location || "Rwanda"),
      date: String(a.eventDate || "2023 – 2024"),
      body: String(a.description || ""),
      image: String(a.coverImageUrl || "/gallery/gallery-01.jpg"),
      albumPhotos: galleryAlbums[idx]?.albumPhotos ?? [],
      videoUrl: a.videoUrl || undefined,
      credit: String(a.credit || "PTRP Archive"),
      gradient: galleryAlbums[idx]?.gradient ?? "from-[#0d2b55] via-[#1e5aa3] to-[#7bc2a3]",
    }));
  }, [apiAlbumRows]);

  useEffect(() => {
    let cancelled = false;
    apiRequest<any[]>("gallery")
      .then((items) => {
        if (!Array.isArray(items)) throw new Error("The gallery API returned an invalid response.");
        const photos = items
          .filter((item) => item.mediaType === "image" && item.url)
          .map((item) => ({ src: String(item.url), alt: String(item.caption || item.title || "PTRP community photo") }));
        if (!cancelled && photos.length) setApiPhotos(photos);
      })
      .catch((error) => {
        console.error("Gallery API error", error);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const photos = useMemo(() => {
    const socialPhotos: GalleryPhoto[] = (socialGalleryRows ?? [])
      .filter((r) => (r.thumbnailUrl || r.mediaUrl) && r.mediaType !== "video")
      .map((r) => ({
        src: String(r.mediaUrl || r.thumbnailUrl),
        alt: String(r.title || r.message || r.attribution || "Verified PTRP photograph"),
      }));
    const combined = [...(apiPhotos ?? []), ...socialPhotos, ...galleryPhotos];
    const seen = new Set<string>();
    return combined.filter((p) => {
      if (seen.has(p.src)) return false;
      seen.add(p.src);
      return true;
    });
  }, [apiPhotos, socialGalleryRows]);

  const albumCategories = useMemo(
    () => ["All", ...Array.from(new Set(effectiveAlbums.map((a) => a.category)))],
    [effectiveAlbums],
  );
  const visibleAlbums = useMemo(
    () => effectiveAlbums.filter((a) => albumCategory === "All" || a.category === albumCategory),
    [effectiveAlbums, albumCategory],
  );

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setActiveAlbum(null);
        setLightboxIndex(null);
      }
      if (lightboxIndex !== null) {
        if (event.key === "ArrowRight") setLightboxIndex((i) => (i! + 1) % photos.length);
        if (event.key === "ArrowLeft") setLightboxIndex((i) => (i! - 1 + photos.length) % photos.length);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [lightboxIndex, photos.length]);

  return (
    <main>
      <PageHero
        eyebrow="Photo & Video Gallery"
        title="Our Journey in Pictures and Videos"
        description="From pilot launch and residency sessions at TTC Save and TTC de la Salle Byumba to model school teaching and commissioning in Kigali — explore the visual record of PTRP."
        meta={`${photos.length} Approved Photographs · 7 Curated Albums`}
        icon={Camera}
      >
        <a href="#albums" className="button-primary">
          Browse Albums <ArrowUpRight className="size-4" />
        </a>
        <a href="#photos" className="button-ghost-light">
          Community Photographs
        </a>
      </PageHero>

      {/* Curated Albums */}
      <section id="albums" className="scroll-mt-24 bg-[#f5f9fc] py-20 md:py-28">
        <div className="mx-auto max-w-[1400px] px-5 md:px-8 lg:px-12">
          <SectionHeading
            eyebrow="Curated Albums"
            title="A visual record of the residency year and beyond."
            body="Select any album to inspect full details or watch embedded community media. Albums without verified photographs remain reserved for administrator-approved submissions."
          />

          <div className="mt-8 flex flex-wrap gap-2">
            {albumCategories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setAlbumCategory(cat)}
                className={`rounded-xl border px-3.5 py-2 text-xs font-extrabold uppercase tracking-wider transition-all ${
                  albumCategory === cat
                    ? "border-[#0098d9] bg-gradient-to-r from-[#0098d9] to-[#0284c7] text-white shadow-sm"
                    : "border-slate-200 bg-white text-slate-600 hover:border-[#0098d9]/50 hover:text-[#0284c7]"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {visibleAlbums.map((album, index) => (
              <button
                key={album.title}
                type="button"
                onClick={() => setActiveAlbum(album)}
                className={`surface-card glass-card-hover group flex flex-col overflow-hidden text-left ${
                  index === 0 ? "sm:col-span-2 lg:col-span-2" : ""
                }`}
              >
                <div
                  className={`media-frame w-full bg-gradient-to-br ${album.gradient} ${
                    index === 0 ? "aspect-[16/9]" : "aspect-[4/3]"
                  }`}
                >
                  {album.image ? (
                    <PublicImage
                      src={album.image}
                      alt={album.title}
                      className="h-full w-full object-cover"
                      loading="lazy"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center">
                      <Camera className="size-10 text-white/50" />
                    </div>
                  )}
                </div>
                <div className="flex flex-1 flex-col p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[0.65rem] font-extrabold uppercase tracking-wider">
                    <span className="rounded-full bg-[#0098d9]/10 px-2.5 py-0.5 text-[#0284c7]">
                      {album.date}
                    </span>
                    {album.videoUrl && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-rose-700">
                        <PlayCircle className="size-3.5" /> Video
                      </span>
                    )}
                  </div>
                  <h2
                    className={`font-display mt-3 font-extrabold leading-snug text-[#0b2347] group-hover:text-[#0284c7] ${
                      index === 0 ? "text-xl sm:text-2xl" : "text-lg"
                    }`}
                  >
                    {album.title}
                  </h2>
                  <p className="mt-2 max-w-md text-xs leading-relaxed text-[#52677d]">{album.body}</p>
                  <span className="mt-auto inline-flex items-center gap-1.5 pt-4 text-xs font-extrabold uppercase tracking-wider text-[#0284c7]">
                    Open Album <ArrowUpRight className="size-3.5" />
                  </span>
                </div>
              </button>
            ))}
          </div>
          <p className="mt-5 text-xs text-slate-500">
            Launch and residency photographs are credited to MINEDUC, REB, and IEE / PTRP. Additional albums grow through approved alumni submissions.
          </p>
        </div>
      </section>

      {/* Community Photo Grid */}
      <section id="photos" className="scroll-mt-24 bg-white py-20 md:py-28">
        <div className="mx-auto max-w-[1400px] px-5 md:px-8 lg:px-12">
          <SectionHeading
            eyebrow="Community Photographs"
            title="Moments from the PTRP cohort."
            body="Select any photograph to open the full-resolution accessible viewer with keyboard arrow navigation."
          />

          <div className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {photos.slice(0, visiblePhotoCount).map((photo, index) => (
              <div
                key={`${photo.src}-${index}`}
                className="surface-card glass-card-hover group flex flex-col overflow-visible p-2.5 text-left"
              >
                <HoverPreviewImage
                  src={photo.src}
                  alt={photo.alt}
                  aspectClassName="aspect-[4/3]"
                  objectPosition="center 30%"
                  onOpenFull={() => setLightboxIndex(index)}
                />
                <button
                  type="button"
                  onClick={() => setLightboxIndex(index)}
                  aria-label={`View photo ${index + 1}: ${photo.alt}`}
                  className="mt-2 flex flex-1 items-start justify-between gap-2.5 px-2 pb-2 pt-1 text-left"
                >
                  <p className="line-clamp-2 text-xs font-semibold leading-relaxed text-[#0b2347] group-hover:text-[#0284c7]">{photo.alt}</p>
                  <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg bg-[#0098d9]/10 text-[#0284c7] transition group-hover:bg-[#0284c7] group-hover:text-white">
                    <Maximize2 className="size-3.5" />
                  </span>
                </button>
              </div>
            ))}
          </div>

          {photos.length > visiblePhotoCount && (
            <div className="mt-10 flex flex-col items-center gap-2">
              <p className="text-xs font-semibold text-slate-500">
                Showing {Math.min(visiblePhotoCount, photos.length)} of {photos.length} approved photographs
              </p>
              <button
                type="button"
                onClick={() => setVisiblePhotoCount((c) => c + pageSize)}
                className="button-primary text-xs"
              >
                Load More Photographs <ArrowUpRight className="size-4" />
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Media Submission & Consent Guidelines */}
      <PhotoBand image="storage/ptrp-residents-1.jpg" objectPosition="center 30%" overlay="navy" className="py-20 md:py-28">
        <div className="mx-auto max-w-[1400px] px-5 md:px-8 lg:px-12">
          <div className="grid gap-8 lg:grid-cols-2 lg:items-center">
            <div>
              <SectionHeading
                light
                eyebrow="Contribute Media"
                title="Add your part of the PTRP story."
                body="Alumni and mentors can share photographs or videos with a title, date, and school. Every submission undergoes administrator review before publication."
              />
              <div className="mt-8 space-y-3.5">
                {[
                  {
                    step: "01",
                    title: "Prepare your media",
                    body: "Select clear photographs or videos you have permission to share, with school and date details.",
                  },
                  {
                    step: "02",
                    title: "Submit for review",
                    body: "Share through the network contact channel or authorized workspace.",
                  },
                  {
                    step: "03",
                    title: "Administrator approval",
                    body: "Administrators verify consent, context, and attribution before publishing.",
                  },
                ].map((item) => (
                  <div key={item.step} className="glass-panel-dark flex items-start gap-4 p-4 sm:p-5">
                    <span className="tabular-nums flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#0098d9] text-xs font-extrabold text-white">
                      {item.step}
                    </span>
                    <div>
                      <h3 className="font-display text-sm font-extrabold text-white">{item.title}</h3>
                      <p className="mt-1 text-xs leading-relaxed text-slate-200/85">{item.body}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="glass-panel-dark p-7 sm:p-9">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <span className="glass-pill">Safeguarding &amp; Consent</span>
                  <h2 className="font-display mt-4 text-2xl font-extrabold text-white">
                    Media standards that protect everyone.
                  </h2>
                </div>
                <ShieldCheck className="size-9 shrink-0 text-[#7dd3fc]" />
              </div>
              <ul className="mt-6 space-y-3.5">
                {galleryRules.map((rule) => (
                  <li key={rule} className="flex items-start gap-3 text-sm leading-relaxed text-slate-200/90">
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#38bdf8]" />
                    {rule}
                  </li>
                ))}
              </ul>
              <Link href="/contact" className="button-primary mt-8">
                Submit Media <ArrowUpRight className="size-4" />
              </Link>
            </div>
          </div>
        </div>
      </PhotoBand>

      {/* Accessible Lightbox Modal */}
      <AnimatePresence>
        {lightboxIndex !== null && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-[90] flex items-center justify-center bg-[#040e21]/92 p-4 backdrop-blur-xl"
            role="dialog"
            aria-modal="true"
            aria-label="Photo viewer"
            onClick={() => setLightboxIndex(null)}
          >
            <button
              type="button"
              onClick={() => setLightboxIndex(null)}
              className="absolute right-5 top-5 z-10 flex size-11 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white backdrop-blur-md transition hover:border-[#7dd3fc] hover:bg-white/20"
              aria-label="Close photo"
            >
              <X className="size-5" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setLightboxIndex((i) => (i! - 1 + photos.length) % photos.length);
              }}
              className="absolute left-4 top-1/2 z-10 flex size-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white backdrop-blur-md transition hover:border-[#7dd3fc] hover:bg-white/20 sm:left-6"
              aria-label="Previous photo"
            >
              <ChevronLeft className="size-5" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setLightboxIndex((i) => (i! + 1) % photos.length);
              }}
              className="absolute right-4 top-1/2 z-10 flex size-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white backdrop-blur-md transition hover:border-[#7dd3fc] hover:bg-white/20 sm:right-6"
              aria-label="Next photo"
            >
              <ChevronRight className="size-5" />
            </button>

            <div className="flex max-w-[90vw] flex-col items-center gap-3" onClick={(event) => event.stopPropagation()}>
              <PublicImage
                src={photos[lightboxIndex].src}
                alt={photos[lightboxIndex].alt}
                className="max-h-[80vh] max-w-[88vw] rounded-2xl border border-white/15 object-contain shadow-2xl"
              />
              <div className="glass-panel-dark flex items-center gap-4 rounded-full px-5 py-2 text-xs text-slate-200">
                <span className="font-medium">{photos[lightboxIndex].alt}</span>
                <span className="tabular-nums font-extrabold text-[#7dd3fc]">
                  {lightboxIndex + 1} / {photos.length}
                </span>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Album Detail Modal */}
      <AnimatePresence>
        {activeAlbum && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-[85] flex items-center justify-center bg-[#040e21]/85 p-4 backdrop-blur-lg"
            role="dialog"
            aria-modal="true"
            aria-label={`${activeAlbum.title} album`}
            onClick={() => setActiveAlbum(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              className="relative max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-white/80 bg-white shadow-2xl"
              onClick={(event) => event.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setActiveAlbum(null)}
                className="absolute right-4 top-4 z-10 flex size-10 items-center justify-center rounded-full border border-slate-200 bg-white/90 text-[#0b2347] shadow-sm backdrop-blur-md transition hover:border-[#0098d9] hover:text-[#0284c7]"
                aria-label="Close album"
              >
                <X className="size-5" />
              </button>
              {activeAlbum.videoUrl ? (
                <div className="social-video-frame aspect-video w-full">
                  <iframe
                    src={buildYouTubeEmbedUrl(extractYouTubeId(activeAlbum.videoUrl) || "kDFHWe75e-I")}
                    title={activeAlbum.title}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    referrerPolicy="strict-origin-when-cross-origin"
                    allowFullScreen
                  />
                </div>
              ) : activeAlbum.image ? (
                <div className="bg-[#06142e]">
                  <PublicImage src={activeAlbum.image} alt={activeAlbum.title} className="aspect-[16/10] w-full object-contain" />
                </div>
              ) : (
                <div className={`flex aspect-[16/10] items-center justify-center bg-gradient-to-br ${activeAlbum.gradient}`}>
                  <Camera className="size-14 text-white/60" />
                </div>
              )}
              <div className="p-6 sm:p-8">
                <div className="flex flex-wrap items-center gap-3 text-xs font-extrabold uppercase tracking-wider text-[#0284c7]">
                  <span>{activeAlbum.category}</span>
                  <span className="text-slate-400">· {activeAlbum.location} · {activeAlbum.date}</span>
                  {activeAlbum.credit && <span className="text-slate-400">· {activeAlbum.credit}</span>}
                </div>
                <h2 className="font-display mt-2.5 text-2xl font-extrabold text-[#0b2347] sm:text-3xl">
                  {activeAlbum.title}
                </h2>
                <p className="mt-3 text-sm leading-7 text-[#475b70]">{activeAlbum.body}</p>
                {activeAlbum.albumPhotos && activeAlbum.albumPhotos.length > 0 && (
                  <div className="mt-5">
                    <p className="mb-2.5 text-xs font-extrabold uppercase tracking-wider text-slate-500">
                      Photographs in this Album ({activeAlbum.albumPhotos.length})
                    </p>
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                      {activeAlbum.albumPhotos.map((ap) => {
                        const lbIdx = photos.findIndex((p) => p.src === ap.src);
                        return (
                          <button
                            key={ap.src}
                            type="button"
                            onClick={() => {
                              setActiveAlbum(null);
                              if (lbIdx >= 0) setLightboxIndex(lbIdx);
                            }}
                            className="media-frame aspect-[4/3] overflow-hidden rounded-xl border border-slate-200 bg-[#06142e]"
                          >
                            <PublicImage src={ap.src} alt={ap.alt} className="h-full w-full object-cover" loading="lazy" />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
                <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-slate-200/80 pt-5">
                  <Link href="/contact" className="button-primary text-xs" onClick={() => setActiveAlbum(null)}>
                    Contribute to Album <ArrowUpRight className="size-4" />
                  </Link>
                  <Link href="/videos" className="button-secondary text-xs" onClick={() => setActiveAlbum(null)}>
                    Full Video Archive <PlayCircle className="size-4" />
                  </Link>
                  {activeAlbum.videoUrl && (
                    <a href={activeAlbum.videoUrl} target="_blank" rel="noreferrer" className="button-secondary text-xs">
                      Open on YouTube <ArrowUpRight className="size-4" />
                    </a>
                  )}
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}
