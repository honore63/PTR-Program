import { useEffect, useMemo, useState } from "react";
import { ArrowUpRight, BookOpen, Download, FileText, FolderOpen, Search, Sparkles, UploadCloud } from "lucide-react";
import { Link } from "wouter";
import { GlassPanel, PhotoBand } from "@/components/ptrp/DesignSystem";
import { PageHero } from "@/components/ptrp/PageHero";
import { SectionHeading } from "@/components/ptrp/SectionHeading";
import { apiRequest, queryKeys, resolveMediaUrl, useApiQuery } from "@/lib/api";
import { resourceCategories, resources as staticResources } from "@/data/ptrp";

const resourceHref = (path: string) => {
  const resolved = resolveMediaUrl(path) ?? path;
  if (/^https?:\/\//i.test(resolved) || resolved.startsWith(import.meta.env.BASE_URL)) return resolved;
  return `${import.meta.env.BASE_URL}${resolved.replace(/^\//, "")}`;
};

type ApiResource = {
  id: number;
  title: string;
  category: string;
  fileType: string;
  description: string | null;
  fileLabel: string | null;
  fileUrl: string;
  accessLevel: "public" | "residents_only";
};

type PublishedPractice = {
  id: number;
  title: string;
  category: string;
  description?: string;
  summary?: string | null;
  body?: string;
  resolvedSchool?: string | null;
  teacherName?: string | null;
  documentUrl?: string | null;
};

export default function ResourcesPage() {
  const [category, setCategory] = useState("All resources");
  const [query, setQuery] = useState("");
  const { data: apiResources } = useApiQuery<ApiResource[]>(queryKeys.publicResources, "resources");
  const { data: publicBestPractices = [] } = useApiQuery<PublishedPractice[]>(
    queryKeys.publicBestPractices,
    "public/best-practices?limit=6",
  );

  const resources = useMemo(() => {
    if (Array.isArray(apiResources) && apiResources.length > 0) {
      return apiResources.map((r) => ({
        id: r.id,
        title: r.title,
        type: r.fileType,
        category: r.category,
        file: r.fileLabel || r.fileType,
        href: r.fileUrl,
        description: r.description,
      }));
    }
    return staticResources.map((r, idx) => ({ ...r, id: idx + 1, description: null }));
  }, [apiResources]);

  const dynamicCategories = useMemo(
    () => Array.from(new Set([...resourceCategories, ...resources.map((r) => r.category)])),
    [resources],
  );

  const filtered = useMemo(
    () =>
      resources.filter((resource) => {
        const matchesCategory = category === "All resources" || resource.category === category;
        const matchesQuery = `${resource.title} ${resource.type} ${resource.category}`
          .toLowerCase()
          .includes(query.trim().toLowerCase());
        return matchesCategory && matchesQuery;
      }),
    [category, query],
  );

  return (
    <main>
      <PageHero
        eyebrow="Teaching & Mentoring Resources"
        title="Learn, Teach, Share."
        description="Practical classroom guides, lesson planning templates, CBC quick references, and network newsletters for PTRP alumni, mentors, and primary school educators. Free to download and built for low-bandwidth access."
        meta="8 Downloadable Classroom Guides"
        icon={BookOpen}
      >
        <a href="#library" className="button-primary">
          Browse Resource Library <ArrowUpRight className="size-4" />
        </a>
        <Link href="/practices" className="button-ghost-light">
          Best Practices Library
        </Link>
      </PageHero>

      <section id="library" className="scroll-mt-24 bg-[#f5f9fc] py-20 md:py-28">
        <div className="mx-auto max-w-[1400px] px-5 md:px-8 lg:px-12">
          <SectionHeading
            eyebrow="Resource Library"
            title="Tools you can apply in tomorrow's lesson."
            body="Filter by pedagogical theme or search by keyword. Lightweight plain-text guides open instantly and save easily for offline classroom planning."
          />

          <GlassPanel tone="light" className="mt-8 flex flex-col gap-3.5 p-4 sm:p-5">
            <div className="flex flex-wrap gap-2">
              {["All resources", ...dynamicCategories].map((item) => {
                const active = category === item;
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setCategory(item)}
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
            <label className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-2.5 focus-within:border-[#0098d9]">
              <Search className="size-4 shrink-0 text-[#0284c7]" />
              <span className="sr-only">Search resources</span>
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search lesson templates, CBC guides, ICT toolkits…"
                className="w-full bg-transparent text-sm text-[#0b2347] outline-none placeholder:text-slate-400"
              />
            </label>
          </GlassPanel>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 text-xs font-bold uppercase tracking-wider text-slate-500">
            <p className="tabular-nums">
              {filtered.length} of {resources.length} guides shown
            </p>
            <p>Lightweight TXT · No sign-in required</p>
          </div>

          <div className="mt-6 grid gap-5 md:grid-cols-2">
            {filtered.map((resource) => (
              <article key={resource.title} className="surface-card glass-card-hover group flex h-full flex-col p-6 sm:p-7">
                <div className="flex items-start justify-between gap-4">
                  <span className="flex size-12 items-center justify-center rounded-xl bg-[#0098d9]/12 text-[#0284c7]">
                    <FileText className="size-5" />
                  </span>
                  <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[0.62rem] font-extrabold uppercase tracking-wider text-slate-600">
                    {resource.type}
                  </span>
                </div>
                <p className="mt-5 text-xs font-extrabold uppercase tracking-wider text-[#0284c7]">{resource.category}</p>
                <h3 className="font-display mt-2 text-xl font-extrabold leading-snug text-[#0b2347] group-hover:text-[#0284c7]">
                  {resource.title}
                </h3>
                <p className="mt-2.5 flex-1 text-xs font-semibold uppercase tracking-wider text-slate-400">{resource.file}</p>
                <div className="mt-6 border-t border-slate-100 pt-4">
                  <a href={resourceHref(resource.href)} download className="button-primary px-4 py-2.5 text-xs">
                    Download Guide <Download className="size-4" />
                  </a>
                </div>
              </article>
            ))}

            {filtered.length === 0 && (
              <div className="md:col-span-2 rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
                <FolderOpen className="mx-auto size-9 text-[#0284c7]" />
                <p className="font-display mt-4 text-base font-bold text-[#0b2347]">No resources match that search.</p>
                <button
                  type="button"
                  onClick={() => {
                    setCategory("All resources");
                    setQuery("");
                  }}
                  className="button-secondary mt-4 text-xs"
                >
                  Clear Filters
                </button>
              </div>
            )}
          </div>

          {publicBestPractices.length > 0 && (
            <div className="mt-14">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <SectionHeading
                  eyebrow="Community Best Practices"
                  title="Published classroom practices from resident teachers."
                  body="Explore peer-reviewed teaching innovations shared by approved PTRP educators across model schools."
                />
                <Link href="/practices" className="button-primary text-xs">
                  Open Full Best Practices Library <ArrowUpRight className="size-4" />
                </Link>
              </div>
              <div className="mt-8 grid gap-5 md:grid-cols-2">
                {publicBestPractices.map((practice) => (
                  <GlassPanel key={practice.id} tone="light" hover className="flex flex-col p-6">
                    <div className="flex items-center justify-between gap-3">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-[0.62rem] font-extrabold uppercase tracking-wider text-emerald-700">
                        <Sparkles className="size-3.5" /> {practice.category}
                      </span>
                      {practice.resolvedSchool && (
                        <span className="text-xs font-semibold text-slate-500">{practice.resolvedSchool}</span>
                      )}
                    </div>
                    <h3 className="font-display mt-4 text-lg font-extrabold text-[#0b2347]">{practice.title}</h3>
                    <p className="mt-2.5 flex-1 text-sm leading-relaxed text-[#52677d] line-clamp-3">
                      {practice.description || practice.summary || practice.body}
                    </p>
                    <Link
                      href={`/practices/${practice.id}`}
                      className="mt-5 inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#0284c7] hover:underline"
                    >
                      Read Full Practice <ArrowUpRight className="size-4" />
                    </Link>
                  </GlassPanel>
                ))}
              </div>
            </div>
          )}

          <GlassPanel tone="light" className="mt-10 flex items-start gap-3.5 p-5 text-sm leading-7 text-[#475b70]">
            <FileText className="mt-0.5 size-5 shrink-0 text-[#0284c7]" />
            <p>
              Core guides are formatted as plain-text files so educators on mobile or constrained school connections can download them quickly. Printable editions and official programme documents are added as approved for release.
            </p>
          </GlassPanel>
        </div>
      </section>

      <section className="bg-white py-20 md:py-24">
        <div className="mx-auto max-w-[1400px] px-5 md:px-8 lg:px-12">
          <div className="grid gap-6 lg:grid-cols-3">
            {[
              {
                icon: BookOpen,
                title: "Made for Real Classrooms",
                body: "Every guide focuses on actionable routines primary teachers can apply using everyday classroom materials.",
              },
              {
                icon: Download,
                title: "Low-Bandwidth Ready",
                body: "Compact plain-text downloads ensure fast access on smartphones and rural school connections.",
              },
              {
                icon: UploadCloud,
                title: "Shared by Educators",
                body: "Alumni and mentors contribute lesson ideas for administrator review and open publication.",
              },
            ].map((item) => (
              <GlassPanel key={item.title} tone="frost" hover className="p-6 sm:p-7">
                <span className="flex size-11 items-center justify-center rounded-xl bg-[#0098d9]/12 text-[#0284c7]">
                  <item.icon className="size-5" />
                </span>
                <h3 className="font-display mt-6 text-lg font-extrabold text-[#0b2347]">{item.title}</h3>
                <p className="mt-2.5 text-sm leading-6 text-[#52677d]">{item.body}</p>
              </GlassPanel>
            ))}
          </div>
        </div>
      </section>

      <PhotoBand image="storage/ptrp-residents-3.jpg" objectPosition="center 35%" overlay="navy" className="py-16 md:py-24">
        <div className="mx-auto max-w-[1400px] px-5 md:px-8 lg:px-12">
          <div className="glass-panel-dark grid gap-8 p-7 sm:p-10 lg:grid-cols-[1fr_auto] lg:items-center">
            <div>
              <span className="glass-pill">Contribute a Resource</span>
              <h2 className="font-display mt-4 max-w-2xl text-2xl font-extrabold text-white sm:text-3xl">
                Have a lesson plan or teaching toolkit worth sharing?
              </h2>
              <p className="mt-3 max-w-xl text-sm leading-7 text-slate-200/85">
                Send your material to the PTR Alumni Network with a brief classroom summary. Administrators review every submission before publishing to the library.
              </p>
            </div>
            <Link href="/contact" className="button-primary w-fit">
              Submit a Resource <ArrowUpRight className="size-4" />
            </Link>
          </div>
        </div>
      </PhotoBand>
    </main>
  );
}
