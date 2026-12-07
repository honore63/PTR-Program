import { useEffect, useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  GripVertical,
  Loader2,
  Monitor,
  Pencil,
  Plus,
  Sliders,
  Smartphone,
  Sparkles,
  Tag,
  Trash2,
} from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { apiRequest, queryKeys, useApiQuery } from "@/lib/api";
import { ConfirmDialog } from "./DesignSystem";
import { PublicImage } from "./PublicImage";
import { MediaUploadField } from "./MediaUploadField";
import {
  DEFAULT_APPEARANCE,
  defaultPageSlidesConfig,
  normalizeAppearance,
  THEME_PRESET_LABELS,
  type HeroThemePreset,
  type HeroTransitionEffect,
  type PageAppearanceConfig,
} from "./appearanceHelpers";
import { PAGE_HERO_CARDS } from "./pageHeroCards";
import { ADMIN_PAGE_BACKGROUNDS, resolveAdminBackground } from "./adminBackgrounds";
import { HoverPreviewImage } from "./HoverPreviewImage";

const APPEARANCE_PAGES = [
  { slug: "home", label: "Homepage" },
  { slug: "about", label: "About the Program" },
  { slug: "impact", label: "Impact & Outcomes" },
  { slug: "network", label: "Model Schools" },
  { slug: "news", label: "News & Activities" },
  { slug: "gallery", label: "Photo Gallery" },
  { slug: "videos", label: "Videos Archive" },
  { slug: "alumni", label: "Alumni Directory" },
  { slug: "resources", label: "Resources & Guides" },
  { slug: "partners", label: "Institutional Partners" },
  { slug: "contact", label: "Join & Contact" },
  { slug: "team", label: "Program Team" },
  { slug: "residents", label: "Resident Teachers" },
  { slug: "register-resident", label: "Resident Registration" },
];

export function WebsiteAppearanceManager() {
  const queryClient = useQueryClient();
  const [studioMode, setStudioMode] = useState<"public" | "admin_bg">("public");
  const [selectedAdminTab, setSelectedAdminTab] = useState("overview");
  const [adminBgInput, setAdminBgInput] = useState("");
  const [selectedSlug, setSelectedSlug] = useState("home");
  const [previewDevice, setPreviewDevice] = useState<"desktop" | "mobile">("desktop");
  const [previewSlideIdx, setPreviewSlideIdx] = useState(0);
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);

  const [appearanceForm, setAppearanceForm] = useState<PageAppearanceConfig>(DEFAULT_APPEARANCE);
  const [slideForm, setSlideForm] = useState({
    id: 0,
    imageUrl: "",
    title: "",
    caption: "",
    altText: "",
    imagePosition: "center",
    isEnabled: true,
  });

  const slidesQuery = useApiQuery<any[]>(queryKeys.adminSlides, "admin/slides");
  const appearanceQuery = useApiQuery<any[]>(queryKeys.adminAppearance, "admin/appearance");
  const settingsQuery = useApiQuery<any[]>(queryKeys.adminSettings, "admin/settings");

  const settingsRows = settingsQuery.data ?? [];
  const activeAdminBg = useMemo(
    () => resolveAdminBackground(selectedAdminTab, settingsRows),
    [selectedAdminTab, settingsRows],
  );

  useEffect(() => {
    const customRow = settingsRows.find((r: any) => r.settingKey === `admin.bg.${selectedAdminTab}`);
    setAdminBgInput(customRow?.settingValue ?? "");
  }, [selectedAdminTab, settingsRows]);

  const saveAdminBgMutation = useMutation({
    mutationFn: ({ tabKey, value }: { tabKey: string; value: string }) =>
      apiRequest("admin/settings", { method: "POST", body: { settingKey: `admin.bg.${tabKey}`, settingValue: value } }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.adminSettings });
      toast.success("Admin portal background updated.");
    },
    onError: (err: any) => toast.error(err?.message || "Failed to update admin background."),
  });

  const pageSlides = useMemo(
    () =>
      (slidesQuery.data ?? [])
        .filter((s: any) => s.pageSlug === selectedSlug)
        .sort((a: any, b: any) => (Number(a.sortOrder) || 0) - (Number(b.sortOrder) || 0)),
    [slidesQuery.data, selectedSlug],
  );

  const savedAppearance = useMemo(
    () => (appearanceQuery.data ?? []).find((a: any) => a.slug === selectedSlug) ?? null,
    [appearanceQuery.data, selectedSlug],
  );

  useEffect(() => {
    setAppearanceForm(normalizeAppearance(savedAppearance));
    setPreviewSlideIdx(0);
    setSlideForm({ id: 0, imageUrl: "", title: "", caption: "", altText: "", imagePosition: "center", isEnabled: true });
  }, [selectedSlug, savedAppearance]);

  const invalidatePage = async (slug: string) => {
    await queryClient.invalidateQueries({ queryKey: queryKeys.adminSlides });
    await queryClient.invalidateQueries({ queryKey: queryKeys.adminAppearance });
    await queryClient.invalidateQueries({ queryKey: queryKeys.publicPageBanner(slug) });
  };

  const saveAppearanceMutation = useMutation({
    mutationFn: (payload: PageAppearanceConfig & { slug: string }) =>
      apiRequest("admin/appearance", { method: "POST", body: payload }),
    onSuccess: async () => {
      await invalidatePage(selectedSlug);
      toast.success("Visual appearance settings published.");
    },
    onError: (err: any) => toast.error(err?.message || "Could not save appearance settings."),
  });

  const saveSlideMutation = useMutation({
    mutationFn: (payload: any) => apiRequest("admin/slides", { method: "POST", body: payload }),
    onSuccess: async () => {
      await invalidatePage(selectedSlug);
      setSlideForm({ id: 0, imageUrl: "", title: "", caption: "", altText: "", imagePosition: "center", isEnabled: true });
      toast.success("Hero slide saved.");
    },
    onError: (err: any) => toast.error(err?.message || "Failed to save hero slide."),
  });

  const reorderSlidesMutation = useMutation({
    mutationFn: (slideIds: number[]) =>
      apiRequest("admin/slides/reorder", { method: "POST", body: { slug: selectedSlug, slideIds } }),
    onSuccess: async () => {
      await invalidatePage(selectedSlug);
      toast.success("Slideshow order updated.");
    },
    onError: (err: any) => toast.error(err?.message || "Failed to reorder slides."),
  });

  const deleteSlideMutation = useMutation({
    mutationFn: (id: number) => apiRequest(`admin/slides/${id}`, { method: "DELETE" }),
    onSuccess: async () => {
      await invalidatePage(selectedSlug);
      setDeleteTarget(null);
      toast.success("Slide removed.");
    },
    onError: (err: any) => toast.error(err?.message || "Failed to delete slide."),
  });

  const seedDefaultSlides = async () => {
    const defaults = defaultPageSlidesConfig[selectedSlug] ?? [];
    if (!defaults.length) return;
    try {
      for (let i = 0; i < defaults.length; i += 1) {
        const d = defaults[i];
        await apiRequest("admin/slides", {
          method: "POST",
          body: {
            pageSlug: selectedSlug,
            imageUrl: d.src,
            title: d.title || "",
            caption: d.caption || "",
            altText: d.alt || "",
            imagePosition: d.position || "center",
            sortOrder: i,
            isEnabled: true,
          },
        });
      }
      await invalidatePage(selectedSlug);
      toast.success(`Loaded ${defaults.length} customizable PTRP slides for "${selectedSlug}".`);
    } catch (err: any) {
      toast.error(err?.message || "Could not seed default slides.");
    }
  };

  const moveSlide = (fromIndex: number, toIndex: number) => {
    if (toIndex < 0 || toIndex >= pageSlides.length || fromIndex === toIndex) return;
    const next = [...pageSlides];
    const [moved] = next.splice(fromIndex, 1);
    next.splice(toIndex, 0, moved);
    reorderSlidesMutation.mutate(next.map((s: any) => Number(s.id)));
  };

  const submitSlide = () => {
    if (!slideForm.imageUrl.trim()) {
      toast.error("Upload or pick a slide image before saving.");
      return;
    }
    saveSlideMutation.mutate({
      id: slideForm.id || undefined,
      pageSlug: selectedSlug,
      imageUrl: slideForm.imageUrl.trim(),
      title: slideForm.title.trim(),
      caption: slideForm.caption.trim(),
      altText: slideForm.altText.trim() || slideForm.title.trim() || `${selectedSlug} hero photograph`,
      imagePosition: slideForm.imagePosition,
      sortOrder: slideForm.id ? undefined : pageSlides.length,
      isEnabled: slideForm.isEnabled,
    });
  };

  const previewSlides = useMemo(() => {
    const activeDb = pageSlides.filter((s: any) => Boolean(Number(s.isEnabled ?? 1)));
    if (activeDb.length > 0) {
      return activeDb.map((s: any) => ({
        src: s.imageUrl,
        title: s.title,
        caption: s.caption,
        alt: s.altText,
        position: s.imagePosition || "center",
      }));
    }
    return defaultPageSlidesConfig[selectedSlug] ?? defaultPageSlidesConfig.home;
  }, [pageSlides, selectedSlug]);

  const activePreviewSlide = previewSlides[previewSlideIdx % Math.max(1, previewSlides.length)] ?? previewSlides[0];
  const activePageMeta = APPEARANCE_PAGES.find((p) => p.slug === selectedSlug) ?? APPEARANCE_PAGES[0];
  const previewCards = (PAGE_HERO_CARDS[selectedSlug] ?? PAGE_HERO_CARDS.about).slice(0, 3);
  const scrimAlpha = Math.max(0.28, Math.min(0.68, appearanceForm.overlayOpacity * 0.72)).toFixed(2);
  const previewScrim = `linear-gradient(90deg, rgba(15,23,42,${scrimAlpha}) 0%, rgba(15,23,42,0.22) 55%, rgba(15,23,42,0.12) 100%)`;

  return (
    <div className="admin-content">
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete hero slide?"
        description={`Remove "${deleteTarget?.title || deleteTarget?.imageUrl}" from ${activePageMeta.label}'s slideshow?`}
        confirmLabel="Delete Slide"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) deleteSlideMutation.mutate(deleteTarget.id);
        }}
      />

      {/* Mode Switcher */}
      <section className="admin-panel p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="eyebrow text-[#0284c7]">Appearance Studio</p>
            <h3 className="font-display text-base font-extrabold text-[#0b2347]">
              Public Themes &amp; Admin Glassmorphism Backgrounds
            </h3>
          </div>
          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setStudioMode("public")}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                studioMode === "public" ? "bg-white text-[#0284c7] shadow-xs" : "text-slate-600"
              }`}
            >
              Public Hero Slideshows
            </button>
            <button
              type="button"
              onClick={() => setStudioMode("admin_bg")}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                studioMode === "admin_bg" ? "bg-white text-[#0284c7] shadow-xs" : "text-slate-600"
              }`}
            >
              Admin Page Backgrounds ({Object.keys(ADMIN_PAGE_BACKGROUNDS).length})
            </button>
          </div>
        </div>
      </section>

      {studioMode === "admin_bg" ? (
        <div className="space-y-4">
          <section className="admin-panel p-5">
            <div className="grid gap-6 lg:grid-cols-[1fr_1.15fr]">
              <div className="space-y-4">
                <div>
                  <p className="eyebrow text-[#0284c7]">Customize Admin Module Backdrop</p>
                  <h4 className="font-display text-lg font-extrabold text-[#0b2347]">
                    {activeAdminBg.label} ({activeAdminBg.group})
                  </h4>
                  <p className="mt-1 text-xs text-slate-600">{activeAdminBg.caption}</p>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">Target Admin Page</label>
                  <select
                    value={selectedAdminTab}
                    onChange={(e) => setSelectedAdminTab(e.target.value)}
                    className="a4-input mt-0 w-full"
                  >
                    {Object.values(ADMIN_PAGE_BACKGROUNDS).map((entry) => (
                      <option key={entry.tab} value={entry.tab}>
                        {entry.group} — {entry.label}
                      </option>
                    ))}
                  </select>
                </div>
                <MediaUploadField
                  label="Custom Background Photograph (upload or pick from Media Library)"
                  value={adminBgInput}
                  onChange={setAdminBgInput}
                  placeholder={activeAdminBg.defaultImage}
                  defaultAltText={`${activeAdminBg.label} admin backdrop`}
                />
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={saveAdminBgMutation.isPending}
                    onClick={() => saveAdminBgMutation.mutate({ tabKey: selectedAdminTab, value: adminBgInput.trim() })}
                    className="button-primary text-xs"
                  >
                    {saveAdminBgMutation.isPending && <Loader2 className="size-3.5 animate-spin" />}
                    <span>Save Background Image</span>
                  </button>
                  <button
                    type="button"
                    disabled={saveAdminBgMutation.isPending}
                    onClick={() => {
                      setAdminBgInput("");
                      saveAdminBgMutation.mutate({ tabKey: selectedAdminTab, value: "" });
                    }}
                    className="button-secondary text-xs"
                  >
                    Reset to Default Photo
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Live Glassmorphism Backdrop Preview
                </p>
                <div className="relative h-64 overflow-hidden rounded-2xl border border-slate-200 shadow-lg">
                  <PublicImage
                    src={adminBgInput.trim() || activeAdminBg.activeImage}
                    alt={activeAdminBg.label}
                    className="h-full w-full object-cover"
                  />
                  <div
                    className="absolute inset-0 flex flex-col justify-between p-5"
                    style={{ background: activeAdminBg.overlayGradient }}
                  >
                    <span className="inline-flex w-fit rounded-full border border-white/30 bg-white/15 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-white backdrop-blur-md">
                      {activeAdminBg.group}
                    </span>
                    <div className="rounded-2xl border border-white/40 bg-white/80 p-4 shadow-xl backdrop-blur-xl">
                      <p className="text-xs font-extrabold uppercase tracking-wider text-[#0284c7]">
                        Glass Panel Preview
                      </p>
                      <p className="font-display text-base font-extrabold text-[#0b2347]">{activeAdminBg.label}</p>
                      <p className="text-xs text-slate-600">
                        High-contrast readability preserved over live PTRP photography.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <section className="admin-panel p-5">
            <h4 className="font-display mb-3 text-base font-extrabold text-[#0b2347]">
              All Admin Page Background Assignments
            </h4>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {Object.values(ADMIN_PAGE_BACKGROUNDS).map((entry) => {
                const resolved = resolveAdminBackground(entry.tab, settingsRows);
                const isCustom = resolved.activeImage !== entry.defaultImage;
                return (
                  <button
                    key={entry.tab}
                    type="button"
                    onClick={() => setSelectedAdminTab(entry.tab)}
                    className={`rounded-2xl border p-2.5 text-left transition ${
                      selectedAdminTab === entry.tab
                        ? "border-[#0284c7] bg-sky-50/70 shadow-sm"
                        : "border-slate-200 bg-white hover:border-sky-300"
                    }`}
                  >
                    <HoverPreviewImage
                      src={resolved.activeImage}
                      alt={entry.label}
                      aspectClassName="aspect-[16/9]"
                      className="h-full w-full rounded-xl object-cover"
                    />
                    <div className="mt-2 flex items-center justify-between gap-1">
                      <p className="truncate text-xs font-extrabold text-[#0b2347]">{entry.label}</p>
                      {isCustom && (
                        <span className="rounded-full bg-[#0284c7] px-1.5 py-0.5 text-[9px] font-bold text-white">
                          Custom
                        </span>
                      )}
                    </div>
                    <p className="truncate text-[11px] text-slate-500">{entry.group}</p>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      ) : (
        <>
      {/* Page Selector & Live Preview Studio */}
      <section className="admin-panel">
        <div className="admin-panel-heading">
          <div>
            <p className="eyebrow text-[#0284c7]">Website Appearance Manager</p>
            <h3>{activePageMeta.label} — Visual Theme &amp; Slideshow Studio</h3>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedSlug}
              onChange={(e) => setSelectedSlug(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-[#0b2347]"
            >
              {APPEARANCE_PAGES.map((p) => (
                <option key={p.slug} value={p.slug}>
                  {p.label} (/{p.slug})
                </option>
              ))}
            </select>
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5">
              <button
                type="button"
                onClick={() => setPreviewDevice("desktop")}
                className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-semibold ${
                  previewDevice === "desktop" ? "bg-white text-[#0284c7] shadow-xs" : "text-slate-600"
                }`}
              >
                <Monitor className="size-3.5" /> Desktop
              </button>
              <button
                type="button"
                onClick={() => setPreviewDevice("mobile")}
                className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-semibold ${
                  previewDevice === "mobile" ? "bg-white text-[#0284c7] shadow-xs" : "text-slate-600"
                }`}
              >
                <Smartphone className="size-3.5" /> Mobile
              </button>
            </div>
          </div>
        </div>

        {/* Live Desktop / Mobile MINEDUC-Style Hero + 3 Cards Preview */}
        <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-100/80 p-4">
          <div className={`mx-auto overflow-hidden rounded-xl bg-white shadow-xl transition-all ${previewDevice === "mobile" ? "max-w-[390px]" : "w-full"}`}>
            <div className="relative flex min-h-[230px] items-center overflow-hidden bg-[#111827] px-6 pb-16 pt-8 text-white">
              {activePreviewSlide && (
                <PublicImage
                  src={activePreviewSlide.src}
                  fallbackSrc={["gallery/gallery-01.jpg"]}
                  alt={activePreviewSlide.alt || ""}
                  objectPosition={activePreviewSlide.position || "center"}
                  className="absolute inset-0 h-full w-full object-cover transition-all duration-700"
                />
              )}
              <div className="absolute inset-0" style={{ background: previewScrim }} />
              {previewSlides.length > 1 && (
                <div className="absolute right-3 top-3 z-10 flex items-center gap-1 rounded-full bg-black/45 px-2 py-1">
                  {previewSlides.map((_: any, i: number) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setPreviewSlideIdx(i)}
                      className={`h-1.5 rounded-full transition-all ${
                        i === previewSlideIdx % previewSlides.length ? "w-4 bg-[#38bdf8]" : "w-1.5 bg-white/55"
                      }`}
                      aria-label={`Preview slide ${i + 1}`}
                    />
                  ))}
                </div>
              )}
              <div className="relative z-10 max-w-lg">
                <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#7dd3fc]">
                  {THEME_PRESET_LABELS[appearanceForm.themePreset]}
                </p>
                <h4 className="font-display mt-1 text-2xl font-extrabold [text-shadow:0_2px_12px_rgba(0,0,0,0.55)]">
                  {activePageMeta.label}
                </h4>
                <p className="mt-1 text-xs text-white/95 [text-shadow:0_1px_8px_rgba(0,0,0,0.6)]">
                  {activePreviewSlide?.title || "Active Hero Slide"} · Effect: <strong>{appearanceForm.transitionEffect}</strong>
                </p>
              </div>
            </div>

            <div className={`relative z-20 -mt-10 grid gap-3 px-4 pb-5 ${previewDevice === "mobile" ? "grid-cols-1" : "grid-cols-3"}`}>
              {previewCards.map((c) => (
                <div key={c.title} className="rounded border border-slate-200 bg-white p-3 shadow-md">
                  <Tag className="size-4 fill-[#0098d9] text-[#0098d9]" />
                  <p className="mt-2 text-xs font-extrabold text-[#111827]">{c.title}</p>
                  <p className="mt-1 line-clamp-2 text-[10px] text-[#4b5563]">{c.body}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-[0.95fr_1.05fr]">
        {/* Visual Theme & Effect Settings */}
        <section className="admin-panel space-y-4">
          <div className="admin-panel-heading">
            <div>
              <p className="eyebrow text-[#0284c7]">Effects &amp; Glassmorphism</p>
              <h3>Hero Transitions &amp; Overlay Controls</h3>
            </div>
            <Sliders className="size-4 text-[#0284c7]" />
          </div>

          <div className="grid gap-4 text-xs">
            <label className="grid gap-1.5 font-bold text-slate-700">
              Page Theme Preset
              <select
                value={appearanceForm.themePreset}
                onChange={(e) => setAppearanceForm({ ...appearanceForm, themePreset: e.target.value as HeroThemePreset })}
                className="field-input"
              >
                {Object.entries(THEME_PRESET_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>

            <label className="grid gap-1.5 font-bold text-slate-700">
              Slideshow Transition Effect
              <select
                value={appearanceForm.transitionEffect}
                onChange={(e) => setAppearanceForm({ ...appearanceForm, transitionEffect: e.target.value as HeroTransitionEffect })}
                className="field-input"
              >
                <option value="crossfade">Smooth Crossfade</option>
                <option value="zoom">Cinematic Zoom + Fade</option>
                <option value="slide">Horizontal Pan Transition</option>
              </select>
            </label>

            <label className="grid gap-1 font-bold text-slate-700">
              <div className="flex justify-between">
                <span>Slide Interval Duration</span>
                <span className="font-mono text-[#0284c7]">{(appearanceForm.intervalMs / 1000).toFixed(1)}s</span>
              </div>
              <input
                type="range"
                min={2500}
                max={15000}
                step={500}
                value={appearanceForm.intervalMs}
                onChange={(e) => setAppearanceForm({ ...appearanceForm, intervalMs: Number(e.target.value) })}
                className="accent-[#0284c7]"
              />
            </label>

            <label className="grid gap-1 font-bold text-slate-700">
              <div className="flex justify-between">
                <span>Image Overlay Opacity (Readability Contrast)</span>
                <span className="font-mono text-[#0284c7]">{Math.round(appearanceForm.overlayOpacity * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.3}
                max={0.95}
                step={0.02}
                value={appearanceForm.overlayOpacity}
                onChange={(e) => setAppearanceForm({ ...appearanceForm, overlayOpacity: Number(e.target.value) })}
                className="accent-[#0284c7]"
              />
            </label>

            <label className="grid gap-1 font-bold text-slate-700">
              <div className="flex justify-between">
                <span>Glass Panel Backdrop Blur</span>
                <span className="font-mono text-[#0284c7]">{appearanceForm.glassBlurPx}px</span>
              </div>
              <input
                type="range"
                min={0}
                max={32}
                step={2}
                value={appearanceForm.glassBlurPx}
                onChange={(e) => setAppearanceForm({ ...appearanceForm, glassBlurPx: Number(e.target.value) })}
                className="accent-[#0284c7]"
              />
            </label>
          </div>

          <div className="flex justify-end border-t border-slate-100 pt-3">
            <button
              type="button"
              disabled={saveAppearanceMutation.isPending}
              onClick={() => saveAppearanceMutation.mutate({ slug: selectedSlug, ...appearanceForm })}
              className="button-primary text-xs"
            >
              {saveAppearanceMutation.isPending ? <Loader2 className="size-3.5 animate-spin" /> : <Sparkles className="size-3.5" />}
              <span>Publish Theme &amp; Effects</span>
            </button>
          </div>
        </section>

        {/* Slideshow Images Upload + Drag & Drop Order */}
        <section className="admin-panel space-y-4">
          <div className="admin-panel-heading">
            <div>
              <p className="eyebrow text-[#0284c7]">Slideshow Queue ({pageSlides.length})</p>
              <h3>Add, Enable &amp; Drag-Reorder Slides</h3>
            </div>
            {pageSlides.length === 0 && (
              <button type="button" onClick={seedDefaultSlides} className="admin-table-action">
                + Load Default 3 Slides
              </button>
            )}
          </div>

          {/* Add / Edit Slide Box */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#0b2347]">
              {slideForm.id ? "Edit Slide Item" : "Add Slide to Hero"}
            </p>
            <MediaUploadField
              label="Slide Photograph"
              value={slideForm.imageUrl}
              onChange={(url) => setSlideForm({ ...slideForm, imageUrl: url })}
              defaultAltText={slideForm.altText || slideForm.title || `${activePageMeta.label} slide`}
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="grid gap-1 text-xs font-bold text-slate-700">
                Slide Title
                <input
                  value={slideForm.title}
                  onChange={(e) => setSlideForm({ ...slideForm, title: e.target.value })}
                  placeholder="Commissioned Teachers Cohort"
                  className="field-input"
                />
              </label>
              <label className="grid gap-1 text-xs font-bold text-slate-700">
                Attribution / Caption
                <input
                  value={slideForm.caption}
                  onChange={(e) => setSlideForm({ ...slideForm, caption: e.target.value })}
                  placeholder="MINEDUC · Kigali"
                  className="field-input"
                />
              </label>
              <label className="grid gap-1 text-xs font-bold text-slate-700">
                Descriptive Alt Text
                <input
                  value={slideForm.altText}
                  onChange={(e) => setSlideForm({ ...slideForm, altText: e.target.value })}
                  placeholder="Accessible description of photograph"
                  className="field-input"
                />
              </label>
              <label className="grid gap-1 text-xs font-bold text-slate-700">
                Focal Crop Position
                <select
                  value={slideForm.imagePosition}
                  onChange={(e) => setSlideForm({ ...slideForm, imagePosition: e.target.value })}
                  className="field-input"
                >
                  <option value="center">Center</option>
                  <option value="center 25%">Upper Focus (Faces)</option>
                  <option value="center 35%">Center-Upper</option>
                  <option value="center 65%">Lower Focus</option>
                  <option value="left center">Left Focus</option>
                  <option value="right center">Right Focus</option>
                </select>
              </label>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={slideForm.isEnabled}
                  onChange={(e) => setSlideForm({ ...slideForm, isEnabled: e.target.checked })}
                  className="size-4 accent-[#0284c7]"
                />
                Slide Enabled
              </label>
              <div className="flex gap-2">
                {slideForm.id !== 0 && (
                  <button
                    type="button"
                    onClick={() => setSlideForm({ id: 0, imageUrl: "", title: "", caption: "", altText: "", imagePosition: "center", isEnabled: true })}
                    className="button-secondary px-3 py-1.5 text-xs"
                  >
                    Cancel Edit
                  </button>
                )}
                <button
                  type="button"
                  disabled={saveSlideMutation.isPending}
                  onClick={submitSlide}
                  className="button-primary px-4 py-1.5 text-xs"
                >
                  {saveSlideMutation.isPending ? <Loader2 className="size-3.5 animate-spin" /> : <Plus className="size-3.5" />}
                  <span>{slideForm.id ? "Update Slide" : "Add Slide"}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Drag-and-Drop Reorder List */}
          {pageSlides.length === 0 ? (
            <p className="py-4 text-center text-xs text-slate-500">
              Bundled 3-slide PTRP showcase is currently active on <strong>/{selectedSlug}</strong>. Add custom slides or load defaults above to customize.
            </p>
          ) : (
            <div className="space-y-2">
              {pageSlides.map((s: any, idx: number) => (
                <div
                  key={s.id}
                  draggable
                  onDragStart={(e) => e.dataTransfer.setData("text/plain", String(idx))}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const srcIdx = Number(e.dataTransfer.getData("text/plain"));
                    if (Number.isInteger(srcIdx)) moveSlide(srcIdx, idx);
                  }}
                  className={`flex items-center gap-3 rounded-xl border p-2.5 transition ${
                    Number(s.isEnabled) ? "border-slate-200 bg-white" : "border-slate-200 bg-slate-100 opacity-65"
                  }`}
                >
                  <GripVertical className="size-4 shrink-0 cursor-grab text-slate-400" />
                  <div className="media-frame h-12 w-18 shrink-0 rounded-lg border border-slate-200 bg-slate-100">
                    <PublicImage src={s.imageUrl} alt={s.altText || ""} className="h-full w-full object-cover" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-bold text-[#0b2347]">{s.title || `Slide #${idx + 1}`}</p>
                    <p className="truncate text-[11px] text-slate-500">{s.caption || s.imageUrl}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button type="button" onClick={() => moveSlide(idx, idx - 1)} disabled={idx === 0} className="admin-table-action" title="Move up">
                      <ArrowUp className="size-3" />
                    </button>
                    <button type="button" onClick={() => moveSlide(idx, idx + 1)} disabled={idx === pageSlides.length - 1} className="admin-table-action" title="Move down">
                      <ArrowDown className="size-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        saveSlideMutation.mutate({
                          ...s,
                          isEnabled: !Boolean(Number(s.isEnabled)),
                        })
                      }
                      className="admin-table-action"
                      title={Number(s.isEnabled) ? "Disable slide" : "Enable slide"}
                    >
                      {Number(s.isEnabled) ? <Eye className="size-3" /> : <EyeOff className="size-3" />}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setSlideForm({
                          id: s.id,
                          imageUrl: s.imageUrl,
                          title: s.title || "",
                          caption: s.caption || "",
                          altText: s.altText || "",
                          imagePosition: s.imagePosition || "center",
                          isEnabled: Boolean(Number(s.isEnabled)),
                        })
                      }
                      className="admin-table-action"
                      title="Edit slide"
                    >
                      <Pencil className="size-3" />
                    </button>
                    <button type="button" onClick={() => setDeleteTarget(s)} className="admin-table-action admin-danger" title="Delete slide">
                      <Trash2 className="size-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
        </>
      )}
    </div>
  );
}
