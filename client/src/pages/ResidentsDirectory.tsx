import { useMemo, useState } from "react";
import {
  ArrowUpRight,
  BadgeCheck,
  Building2,
  GraduationCap,
  Mail,
  Phone,
  Search,
  ShieldCheck,
  Sparkles,
  UserRound,
  UsersRound,
} from "lucide-react";
import { Link } from "wouter";
import { GlassPanel } from "@/components/ptrp/DesignSystem";
import { HoverPreviewImage } from "@/components/ptrp/HoverPreviewImage";
import { PageHero } from "@/components/ptrp/PageHero";
import { PublicImage } from "@/components/ptrp/PublicImage";
import { SectionHeading } from "@/components/ptrp/SectionHeading";
import { useApiQuery } from "@/lib/api";
import {
  featuredHonoreProfileSlug,
  featuredHonoreTuyishime,
  type ResidentTeacher,
  residentTeacherPhotoUrl,
  residentTeacherStatusColors,
  residentTeacherStatusLabels,
} from "@/data/ptrp";

export default function ResidentsDirectory() {
  const [query, setQuery] = useState("");
  const [schoolFilter, setSchoolFilter] = useState("All schools");
  const [districtFilter, setDistrictFilter] = useState("All districts");
  const [cohortFilter, setCohortFilter] = useState("All cohorts");
  const [practiceFilter, setPracticeFilter] = useState("All practices");
  const [sortBy, setSortBy] = useState("featured");
  const [visibleCount, setVisibleCount] = useState(12);

  const { data: teacherResponse, isLoading, error, refetch } = useApiQuery<ResidentTeacher[]>(
    ["api", "resident-teachers", "list"],
    "resident-teachers?limit=100",
  );
  const apiTeachers = Array.isArray(teacherResponse) ? teacherResponse : [featuredHonoreTuyishime];
  const teachers = apiTeachers.filter((t) => t.status === "approved" || t.status === "published");
  const directoryError =
    error instanceof Error
      ? error.message
      : teacherResponse !== undefined && !Array.isArray(teacherResponse)
        ? "The full resident directory is unavailable. Showing the featured profile while the API is disconnected."
        : null;

  const allSchools = useMemo(
    () => ["All schools", ...Array.from(new Set(teachers.map((t) => t.modelSchool).filter(Boolean))).sort()],
    [teachers],
  );
  const allDistricts = useMemo(
    () => ["All districts", ...Array.from(new Set(teachers.map((t: any) => t.district).filter(Boolean))).sort()],
    [teachers],
  );
  const allCohorts = useMemo(
    () => ["All cohorts", ...Array.from(new Set(teachers.map((t: any) => t.cohort).filter(Boolean))).sort()],
    [teachers],
  );

  const allPractices = useMemo(
    () => ["All practices", ...Array.from(new Set(teachers.map((t) => t.bestPractice).filter(Boolean))).sort()],
    [teachers],
  );

  const filtered = useMemo(() => {
    let result = [...teachers];
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      result = result.filter((t) =>
        `${t.fullName} ${t.modelSchool} ${(t as any).district || ""} ${t.bestPractice} ${t.position} ${t.subjects || ""}`.toLowerCase().includes(q),
      );
    }
    if (schoolFilter !== "All schools") result = result.filter((t) => t.modelSchool === schoolFilter);
    if (districtFilter !== "All districts") result = result.filter((t: any) => t.district === districtFilter);
    if (cohortFilter !== "All cohorts") result = result.filter((t: any) => t.cohort === cohortFilter);
    if (practiceFilter !== "All practices") result = result.filter((t) => t.bestPractice === practiceFilter);
    if (sortBy === "name") result.sort((a, b) => a.fullName.localeCompare(b.fullName));
    else if (sortBy === "school") result.sort((a, b) => (a.modelSchool || "").localeCompare(b.modelSchool || ""));
    else
      result.sort(
        (a, b) => (b.isFeatured ? 1 : 0) - (a.isFeatured ? 1 : 0) || (a.displayOrder || 0) - (b.displayOrder || 0),
      );
    return result;
  }, [teachers, query, schoolFilter, districtFilter, cohortFilter, practiceFilter, sortBy]);

  const featured = filtered.filter((t) => t.isFeatured);
  const regular = filtered.filter((t) => !t.isFeatured);

  return (
    <main>
      <PageHero
        eyebrow="Resident Teachers Directory"
        title="Meet Our Resident Teachers"
        description="Discover the resident teachers of the Primary Teacher Residency Program. Each approved profile highlights classroom innovations, best practices, and contributions to primary education."
        meta="Administrator-Reviewed Educator Profiles"
        icon={UsersRound}
      >
        <Link href="/register-resident" className="button-primary">
          Register as a Resident Teacher <ArrowUpRight className="size-4" />
        </Link>
        <Link href="/alumni" className="button-ghost-light">
          Alumni Directory
        </Link>
      </PageHero>

      <section className="bg-[#f5f9fc] py-20 md:py-28">
        <div className="mx-auto max-w-[1400px] px-5 md:px-8 lg:px-12">
          <div className="grid gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:items-start lg:gap-16">
            <div>
              <SectionHeading
                eyebrow="Directory Overview"
                title="Resident teachers across Rwanda."
                body="Approved resident teachers are showcased below. Filter by model school, best practice domain, or name."
              />
              <div className="mt-7 grid gap-4 sm:grid-cols-2">
                <GlassPanel tone="light" className="p-5">
                  <span className="flex size-10 items-center justify-center rounded-xl bg-[#0098d9]/12 text-[#0284c7]">
                    <Building2 className="size-5" />
                  </span>
                  <h3 className="font-display mt-4 text-base font-extrabold text-[#0b2347]">Model Schools</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#52677d]">
                    Educators practising across 17 demonstration schools nationwide.
                  </p>
                </GlassPanel>
                <GlassPanel tone="light" className="p-5">
                  <span className="flex size-10 items-center justify-center rounded-xl bg-[#0098d9]/12 text-[#0284c7]">
                    <BadgeCheck className="size-5" />
                  </span>
                  <h3 className="font-display mt-4 text-base font-extrabold text-[#0b2347]">Verified Submissions</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#52677d]">
                    Every registration is reviewed by an administrator prior to publication.
                  </p>
                </GlassPanel>
              </div>
            </div>

            <div className="rounded-2xl border border-[#0b2347] bg-gradient-to-br from-[#06142e] via-[#0b2347] to-[#113968] p-7 text-white shadow-xl sm:p-9">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <span className="glass-pill">Directory Standards</span>
                  <h2 className="font-display mt-4 text-2xl font-extrabold text-white">What you'll find here.</h2>
                </div>
                <ShieldCheck className="size-9 shrink-0 text-[#7dd3fc]" />
              </div>
              <ul className="mt-6 grid gap-2.5 sm:grid-cols-2">
                {[
                  "Approved public profiles",
                  "Model school placements",
                  "Documented best practices",
                  "Consent-based contact info",
                ].map((item) => (
                  <li
                    key={item}
                    className="flex items-center gap-2.5 rounded-xl border border-white/12 bg-white/[0.06] px-3.5 py-2.5 text-xs font-semibold text-slate-200"
                  >
                    <span className="size-1.5 shrink-0 rounded-full bg-[#38bdf8]" />
                    {item}
                  </li>
                ))}
              </ul>
              <div className="mt-6 border-t border-white/12 pt-5">
                <Link href="/register-resident" className="button-primary text-xs">
                  Submit Resident Profile <ArrowUpRight className="size-4" />
                </Link>
              </div>
            </div>
          </div>

          {/* Search & Filters */}
          <GlassPanel tone="light" className="mt-10 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
            <label className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 focus-within:border-[#0098d9]">
              <Search className="size-4 shrink-0 text-[#0284c7]" />
              <span className="sr-only">Search resident teachers</span>
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search name, school, or practice…"
                className="w-full bg-transparent text-sm text-[#0b2347] outline-none placeholder:text-slate-400"
              />
            </label>
            <label className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 focus-within:border-[#0098d9]">
              <Building2 className="size-4 shrink-0 text-[#0284c7]" />
              <span className="sr-only">Filter by school</span>
              <select
                value={schoolFilter}
                onChange={(e) => setSchoolFilter(e.target.value)}
                className="w-full bg-transparent text-sm font-semibold text-[#0b2347] outline-none"
              >
                {allSchools.map((s) => (
                  <option key={s as string} value={s as string}>
                    {s as string}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 focus-within:border-[#0098d9]">
              <GraduationCap className="size-4 shrink-0 text-[#0284c7]" />
              <span className="sr-only">Filter by best practice</span>
              <select
                value={practiceFilter}
                onChange={(e) => setPracticeFilter(e.target.value)}
                className="w-full bg-transparent text-sm font-semibold text-[#0b2347] outline-none"
              >
                {allPractices.map((p) => (
                  <option key={p as string} value={p as string}>
                    {p as string}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 focus-within:border-[#0098d9]">
              <UsersRound className="size-4 shrink-0 text-[#0284c7]" />
              <span className="sr-only">Sort resident teachers</span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="w-full bg-transparent text-sm font-semibold text-[#0b2347] outline-none"
              >
                <option value="featured">Featured first</option>
                <option value="name">Name (A–Z)</option>
                <option value="school">School (A–Z)</option>
              </select>
            </label>
            {allDistricts.length > 1 && (
              <select
                value={districtFilter}
                onChange={(e) => setDistrictFilter(e.target.value)}
                aria-label="Filter by district"
                className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-[#0b2347] outline-none focus:border-[#0098d9]"
              >
                {allDistricts.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            )}
            {allCohorts.length > 1 && (
              <select
                value={cohortFilter}
                onChange={(e) => setCohortFilter(e.target.value)}
                aria-label="Filter by cohort"
                className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-[#0b2347] outline-none focus:border-[#0098d9]"
              >
                {allCohorts.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            )}
          </GlassPanel>

          {directoryError && (
            <div
              role="status"
              className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs font-medium text-amber-900"
            >
              <p>{directoryError}</p>
              <button type="button" onClick={() => refetch()} className="font-bold underline underline-offset-2">
                Try again
              </button>
            </div>
          )}

          {isLoading && <p className="mt-8 text-sm text-slate-500">Loading resident teachers…</p>}

          {featured.length > 0 && (
            <section className="mt-12">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-xs font-extrabold uppercase tracking-wider text-[#0284c7]">Featured Educators</p>
                  <h3 className="font-display mt-1 text-2xl font-extrabold text-[#0b2347]">PTRP Featured Profiles</h3>
                </div>
                <span className="tabular-nums text-xs font-semibold text-slate-500">{featured.length} featured</span>
              </div>
              <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {featured.map((teacher) => (
                  <TeacherCard key={teacher.id} teacher={teacher} />
                ))}
              </div>
            </section>
          )}

          <section className={`mt-12 ${featured.length > 0 ? "border-t border-slate-200/80 pt-10" : ""}`}>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#0284c7]">Directory</p>
                <h3 className="font-display mt-1 text-2xl font-extrabold text-[#0b2347]">All Resident Teachers</h3>
              </div>
              <span className="tabular-nums text-xs font-semibold text-slate-500">{filtered.length} profiles</span>
            </div>
            <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {regular.length > 0 ? (
                regular.slice(0, visibleCount).map((teacher) => <TeacherCard key={teacher.id} teacher={teacher} />)
              ) : filtered.length === 0 ? (
                <div className="sm:col-span-3 rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
                  <UserRound className="mx-auto size-10 text-[#0284c7]" />
                  <p className="font-display mt-4 text-base font-bold text-[#0b2347]">No teachers match those filters.</p>
                  <button
                    type="button"
                    onClick={() => {
                      setQuery("");
                      setSchoolFilter("All schools");
                      setDistrictFilter("All districts");
                      setCohortFilter("All cohorts");
                      setPracticeFilter("All practices");
                      setSortBy("featured");
                    }}
                    className="button-secondary mt-4 text-xs"
                  >
                    Clear Filters
                  </button>
                </div>
              ) : null}
            </div>
            {regular.length > visibleCount && (
              <div className="mt-8 flex justify-center">
                <button type="button" onClick={() => setVisibleCount((c) => c + 12)} className="button-primary text-xs">
                  Load More Resident Teachers ({regular.length - visibleCount} remaining)
                </button>
              </div>
            )}
          </section>
        </div>
      </section>
    </main>
  );
}

function TeacherCard({ teacher }: { teacher: ResidentTeacher }) {
  const statusInfo = residentTeacherStatusLabels[teacher.status];
  const statusColor = residentTeacherStatusColors[teacher.status];
  const hasContact = Boolean(teacher.email || teacher.phone);
  const photoUrl = residentTeacherPhotoUrl(teacher.photoUrl);
  const detailHref = `/resident-teacher/${teacher.id === 0 ? featuredHonoreProfileSlug : teacher.id}`;

  return (
    <article className="surface-card glass-card-hover group flex h-full flex-col overflow-visible p-6">
      <div className="relative mb-5">
        {photoUrl ? (
          <HoverPreviewImage
            src={photoUrl}
            alt={`${teacher.fullName} portrait`}
            aspectClassName="aspect-[4/3]"
            objectPosition="center 20%"
            loading="lazy"
          />
        ) : (
          <div className="flex aspect-[4/3] w-full items-center justify-center rounded-xl border border-slate-100 bg-gradient-to-b from-[#eef5fa] to-[#f8fbfe] text-[#0284c7]">
            <UserRound className="size-12" strokeWidth={1.4} />
          </div>
        )}
        {teacher.isFeatured && (
          <span className="pointer-events-none absolute left-3 top-3 z-20 inline-flex items-center gap-1 rounded-full bg-[#0b2347]/85 px-2.5 py-1 text-[0.6rem] font-extrabold uppercase tracking-wider text-[#7dd3fc] backdrop-blur-md">
            <Sparkles className="size-3" /> Featured
          </span>
        )}
      </div>

      <div className="mb-2.5 flex items-center justify-between gap-2">
        <span className={`${statusColor} inline-flex items-center rounded-full px-2.5 py-0.5 text-[0.6rem] font-extrabold uppercase tracking-wider`}>
          {statusInfo}
        </span>
      </div>

      <Link href={detailHref} className="block">
        <h3 className="font-display text-xl font-extrabold leading-snug text-[#0b2347] transition-colors group-hover:text-[#0284c7]">
          {teacher.fullName}
        </h3>
      </Link>
      <p className="mt-1 text-xs font-extrabold uppercase tracking-wider text-[#0284c7]">{teacher.modelSchool}</p>
      <p className="mt-1.5 text-xs font-semibold text-slate-600">{teacher.position || "Resident Teacher"}</p>

      {teacher.bio && <p className="mt-3 line-clamp-3 text-xs leading-relaxed text-[#52677d]">{teacher.bio}</p>}

      {teacher.bestPractice && (
        <p className="mt-3 rounded-lg bg-teal-50/80 px-3 py-1.5 text-xs font-bold text-teal-800">
          Best practice: {teacher.bestPractice}
        </p>
      )}

      {hasContact && (
        <dl className="mt-4 grid gap-1.5 border-t border-slate-100 pt-3 text-xs">
          {teacher.email && (
            <div className="flex items-center gap-2">
              <Mail className="size-3.5 shrink-0 text-[#0284c7]" />
              <a href={`mailto:${teacher.email}`} className="truncate font-semibold text-[#0b2347] hover:text-[#0284c7]">
                {teacher.email}
              </a>
            </div>
          )}
          {teacher.phone && (
            <div className="flex items-center gap-2">
              <Phone className="size-3.5 shrink-0 text-[#0284c7]" />
              <span className="tabular-nums font-semibold text-[#0b2347]">{teacher.phone}</span>
            </div>
          )}
        </dl>
      )}

      <div className="mt-auto pt-5">
        <Link href={detailHref} className="button-secondary w-full py-2.5 text-xs">
          View Full Profile <ArrowUpRight className="size-3.5" />
        </Link>
      </div>
    </article>
  );
}
