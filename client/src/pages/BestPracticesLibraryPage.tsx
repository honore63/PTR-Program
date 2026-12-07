import { useMemo, useState } from "react";
import { Link } from "wouter";
import { ArrowUpRight, BookOpen, FileText, Lightbulb, MessageSquare, School, Search, Sparkles, Star } from "lucide-react";
import { GlassPanel } from "@/components/ptrp/DesignSystem";
import { PageHero } from "@/components/ptrp/PageHero";
import { PublicImage } from "@/components/ptrp/PublicImage";
import { SectionHeading } from "@/components/ptrp/SectionHeading";
import { queryKeys, useApiQuery } from "@/lib/api";
import { bestPracticeCategories, residentTeacherPhotoUrl } from "@/data/ptrp";

type PublicBestPractice = {
  id: number;
  teacherId: number;
  teacherName: string | null;
  teacherPhoto: string | null;
  resolvedSchool: string | null;
  resolvedCohort: string | null;
  title: string;
  category: string;
  subject: string | null;
  educationLevel: string | null;
  strategy: string | null;
  description: string;
  isFeatured: number | boolean;
  attachmentCount: number;
  commentCount: number;
  publishedAt: string | null;
};

export default function BestPracticesLibraryPage() {
  const [search, setSearch] = useState("");
  const [schoolFilter, setSchoolFilter] = useState("All");
  const [subjectFilter, setSubjectFilter] = useState("All");
  const [levelFilter, setLevelFilter] = useState("All");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [cohortFilter, setCohortFilter] = useState("All");
  const [featuredOnly, setFeaturedOnly] = useState(false);

  const { data: practices = [], isLoading } = useApiQuery<PublicBestPractice[]>(
    queryKeys.publicBestPractices,
    "public/best-practices?limit=100",
  );

  const schools = useMemo(() => ["All", ...Array.from(new Set(practices.map((p) => p.resolvedSchool).filter(Boolean) as string[])).sort()], [practices]);
  const subjects = useMemo(() => ["All", ...Array.from(new Set(practices.map((p) => p.subject).filter(Boolean) as string[])).sort()], [practices]);
  const levels = useMemo(() => ["All", ...Array.from(new Set(practices.map((p) => p.educationLevel).filter(Boolean) as string[])).sort()], [practices]);
  const cohorts = useMemo(() => ["All", ...Array.from(new Set(practices.map((p) => p.resolvedCohort).filter(Boolean) as string[])).sort()], [practices]);

  const filtered = useMemo(() => {
    return practices.filter((p) => {
      if (featuredOnly && !p.isFeatured) return false;
      if (schoolFilter !== "All" && p.resolvedSchool !== schoolFilter) return false;
      if (subjectFilter !== "All" && p.subject !== subjectFilter) return false;
      if (levelFilter !== "All" && p.educationLevel !== levelFilter) return false;
      if (categoryFilter !== "All" && p.category !== categoryFilter) return false;
      if (cohortFilter !== "All" && p.resolvedCohort !== cohortFilter) return false;
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return `${p.title} ${p.description} ${p.strategy || ""} ${p.subject || ""} ${p.teacherName || ""} ${p.resolvedSchool || ""}`.toLowerCase().includes(q);
    });
  }, [practices, featuredOnly, schoolFilter, subjectFilter, levelFilter, categoryFilter, cohortFilter, search]);

  return (
    <main>
      <PageHero
        eyebrow="Best Teaching Practices Library"
        title="Classroom Innovations Made by Teachers, for Teachers."
        description="Explore verified, administrator-reviewed teaching practices, classroom strategies, and lesson innovations documented by PTRP resident teachers across Rwanda's model schools."
        meta={`${practices.length} Published Practices`}
        icon={Lightbulb}
      >
        <Link href="/resident-portal" className="button-primary">
          Share via Residents Portal <ArrowUpRight className="size-4" />
        </Link>
        <Link href="/resources" className="button-ghost-light">
          Downloadable Guides
        </Link>
      </PageHero>

      <section className="bg-[#f5f9fc] py-20 md:py-24">
        <div className="mx-auto max-w-[1400px] px-5 md:px-8 lg:px-12">
          <SectionHeading
            eyebrow="Search & Filter Library"
            title="Discover proven classroom practices."
            body="Filter by model school, subject, education level, pedagogical strategy, or cohort."
          />

          <GlassPanel tone="light" className="mt-8 space-y-4 p-5">
            <div className="grid gap-3 md:grid-cols-[1fr_auto]">
              <label className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-2.5 focus-within:border-[#0098d9]">
                <Search className="size-4 shrink-0 text-[#0284c7]" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search by keyword, strategy, teacher name, or school..."
                  className="w-full bg-transparent text-sm text-[#0b2347] outline-none placeholder:text-slate-400"
                />
              </label>
              <button
                type="button"
                onClick={() => setFeaturedOnly((v) => !v)}
                className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-extrabold uppercase tracking-wider transition ${
                  featuredOnly ? "border-amber-400 bg-amber-50 text-amber-800" : "border-slate-200 bg-white text-slate-600"
                }`}
              >
                <Star className={`size-4 ${featuredOnly ? "fill-amber-400 text-amber-500" : ""}`} /> Featured Only
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700">
                <option value="All">All Strategies / Categories</option>
                {bestPracticeCategories.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <select value={schoolFilter} onChange={(e) => setSchoolFilter(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700">
                {schools.map((s) => <option key={s} value={s}>{s === "All" ? "All Model Schools" : s}</option>)}
              </select>
              <select value={subjectFilter} onChange={(e) => setSubjectFilter(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700">
                {subjects.map((s) => <option key={s} value={s}>{s === "All" ? "All Subjects" : s}</option>)}
              </select>
              <select value={levelFilter} onChange={(e) => setLevelFilter(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700">
                {levels.map((l) => <option key={l} value={l}>{l === "All" ? "All Levels" : l}</option>)}
              </select>
              <select value={cohortFilter} onChange={(e) => setCohortFilter(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700">
                {cohorts.map((c) => <option key={c} value={c}>{c === "All" ? "All Cohorts" : c}</option>)}
              </select>
            </div>
          </GlassPanel>

          <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map((bp) => (
              <article key={bp.id} className="surface-card glass-card-hover flex flex-col justify-between p-6">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0098d9]/12 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#0284c7]">
                      <Sparkles className="size-3.5" /> {bp.category}
                    </span>
                    {Boolean(bp.isFeatured) && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-700">
                        <Star className="size-3 fill-amber-400 text-amber-500" /> Featured
                      </span>
                    )}
                  </div>

                  <h2 className="font-display mt-4 text-xl font-extrabold leading-snug text-[#0b2347]">
                    <Link href={`/practices/${bp.id}`} className="hover:text-[#0284c7]">{bp.title}</Link>
                  </h2>

                  <p className="mt-2.5 line-clamp-3 text-sm leading-relaxed text-[#52677d]">{bp.description}</p>

                  <div className="mt-4 flex flex-wrap gap-1.5 text-[11px] font-semibold text-slate-600">
                    {bp.subject && <span className="rounded-md bg-slate-100 px-2 py-0.5">{bp.subject}</span>}
                    {bp.educationLevel && <span className="rounded-md bg-slate-100 px-2 py-0.5">{bp.educationLevel}</span>}
                    {bp.resolvedCohort && <span className="rounded-md bg-slate-100 px-2 py-0.5">{bp.resolvedCohort}</span>}
                  </div>
                </div>

                <div className="mt-6 border-t border-slate-100 pt-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <div className="size-9 shrink-0 overflow-hidden rounded-full border border-slate-200 bg-slate-100">
                        {bp.teacherPhoto ? (
                          <PublicImage src={residentTeacherPhotoUrl(bp.teacherPhoto) ?? bp.teacherPhoto} alt={bp.teacherName || "Resident"} objectPosition="center 20%" className="h-full w-full object-cover" />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-xs font-bold text-[#0284c7]">
                            {(bp.teacherName || "PT").slice(0, 2).toUpperCase()}
                          </div>
                        )}
                      </div>
                      <div>
                        <p className="text-xs font-bold text-[#0b2347]">{bp.teacherName || "PTRP Resident"}</p>
                        <p className="flex items-center gap-1 text-[11px] text-slate-500"><School className="size-3" /> {bp.resolvedSchool || "PTRP School"}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2.5 text-xs font-semibold text-slate-400">
                      {bp.attachmentCount > 0 && <span className="inline-flex items-center gap-1"><FileText className="size-3.5" /> {bp.attachmentCount}</span>}
                      <span className="inline-flex items-center gap-1"><MessageSquare className="size-3.5" /> {bp.commentCount || 0}</span>
                    </div>
                  </div>
                  <Link href={`/practices/${bp.id}`} className="mt-4 inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#0284c7] hover:underline">
                    Read Practice & Discussion <ArrowUpRight className="size-3.5" />
                  </Link>
                </div>
              </article>
            ))}

            {!isLoading && filtered.length === 0 && (
              <div className="md:col-span-2 lg:col-span-3 surface-card p-12 text-center">
                <BookOpen className="mx-auto size-10 text-[#0284c7]" />
                <h3 className="font-display mt-4 text-lg font-extrabold text-[#0b2347]">No matching best practices found</h3>
                <p className="mt-1 text-sm text-slate-500">Try clearing filters or explore downloadable guides in Resources.</p>
              </div>
            )}
          </div>
        </div>
      </section>
    </main>
  );
}
