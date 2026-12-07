import { useEffect, useMemo, useState } from "react";
import {
  ArrowUpRight,
  BadgeCheck,
  Filter,
  GraduationCap,
  MapPinned,
  Search,
  ShieldCheck,
  UserRound,
  UsersRound,
} from "lucide-react";
import { Link } from "wouter";
import { GlassPanel } from "@/components/ptrp/DesignSystem";
import { PageHero } from "@/components/ptrp/PageHero";
import { PublicImage } from "@/components/ptrp/PublicImage";
import { SectionHeading } from "@/components/ptrp/SectionHeading";
import { apiRequest } from "@/lib/api";
import { alumniFields, featuredHonoreTuyishime, hostColleges, modelSchools, residentTeacherPhotoUrl } from "@/data/ptrp";

type AlumniProfile = {
  id: string;
  email: string | null;
  name: string;
  ttc: string | null;
  school: string;
  district: string;
  year: string | null;
  bio: string;
  photoUrl: string | null;
};

const featuredAlumniFallback: AlumniProfile = {
  id: "featured-honore",
  email: featuredHonoreTuyishime.email,
  name: featuredHonoreTuyishime.fullName,
  ttc: null,
  school: featuredHonoreTuyishime.modelSchool ?? "",
  district: modelSchools.find((school) => school.name === featuredHonoreTuyishime.modelSchool)?.district ?? "",
  year: null,
  bio: featuredHonoreTuyishime.bio ?? "",
  photoUrl: featuredHonoreTuyishime.photoUrl,
};

export default function AlumniPage() {
  const [query, setQuery] = useState("");
  const [district, setDistrict] = useState("All districts");
  const [ttc, setTtc] = useState("All host TTCs");
  const [apiProfiles, setApiProfiles] = useState<AlumniProfile[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    apiRequest<any[]>("alumni")
      .then((rows) => {
        if (!Array.isArray(rows)) throw new Error("The alumni API returned an invalid response.");
        const profiles = rows
          .map((row): AlumniProfile => {
            const school = String(row.schoolName ?? "Not listed");
            const modelSchool = modelSchools.find((item) => item.name.toLowerCase() === school.toLowerCase());
            return {
              id: String(row.id),
              email: row.email ?? null,
              name: String(row.fullName ?? ""),
              ttc: row.hostTtc ?? null,
              school,
              district: modelSchool?.district ?? "",
              year: row.graduationYear == null ? null : String(row.graduationYear),
              bio: String(row.bio ?? ""),
              photoUrl: row.photoUrl ?? null,
            };
          })
          .filter((profile) => profile.name);
        if (!cancelled) setApiProfiles(profiles);
      })
      .catch((error) => {
        console.error("Alumni directory API error", error);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const profiles = apiProfiles ?? [featuredAlumniFallback];
  const districts = useMemo(
    () => [
      "All districts",
      ...Array.from(new Set(profiles.map((profile) => profile.district).filter(Boolean))).sort((a, b) => a.localeCompare(b)),
    ],
    [profiles],
  );
  const filtered = useMemo(
    () =>
      profiles.filter((profile) => {
        const matchesQuery = `${profile.name} ${profile.school} ${profile.district} ${profile.ttc}`
          .toLowerCase()
          .includes(query.trim().toLowerCase());
        const matchesDistrict = district === "All districts" || profile.district === district;
        const matchesTtc = ttc === "All host TTCs" || profile.ttc === ttc;
        return matchesQuery && matchesDistrict && matchesTtc;
      }),
    [profiles, district, query, ttc],
  );

  return (
    <main>
      <PageHero
        eyebrow="Alumni Directory"
        title="Meet Our Alumni"
        description="The PTR Alumni Network connects graduates of the Primary Teacher Residency Program across Rwanda. Only verified members who have consented to public listing appear in this directory."
        meta="Consent-First Member Profiles"
        icon={UsersRound}
      >
        <a href="#directory" className="button-primary">
          Browse Directory <ArrowUpRight className="size-4" />
        </a>
        <Link href="/contact" className="button-ghost-light">
          Request Membership Listing
        </Link>
      </PageHero>

      <section className="bg-[#f5f9fc] py-20 md:py-28">
        <div className="mx-auto max-w-[1400px] px-5 md:px-8 lg:px-12">
          <div className="grid gap-12 lg:grid-cols-[1.05fr_0.95fr] lg:items-start lg:gap-16">
            <div>
              <SectionHeading eyebrow="Graduate Community" title="Trained, practising primary educators." />
              <p className="mt-5 text-[1.02rem] leading-[1.85] text-[#475b70]">
                Commissioned on 5 August 2024, the inaugural PTRP cohort serves primary learners across Rwanda while continuing peer collaboration, lesson sharing, and professional growth.
              </p>
              <div className="mt-7 grid gap-4 sm:grid-cols-2">
                {hostColleges.map((college) => (
                  <GlassPanel key={college.name} tone="light" className="p-5">
                    <p className="text-[0.64rem] font-extrabold uppercase tracking-wider text-[#0284c7]">{college.district}</p>
                    <p className="font-display mt-1.5 text-base font-extrabold text-[#0b2347]">{college.name}</p>
                    <p className="tabular-nums mt-2 text-xs font-bold text-slate-500">50 residents hosted</p>
                  </GlassPanel>
                ))}
              </div>
              <div className="mt-6 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50/70 p-5 text-xs leading-relaxed text-amber-900">
                <ShieldCheck className="mt-0.5 size-5 shrink-0 text-amber-600" />
                <p>
                  <strong>Privacy &amp; verification:</strong> Profiles appear here only after administrator verification and member consent. Personal contact details are never published without explicit permission.
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-[#0b2347] bg-gradient-to-br from-[#06142e] via-[#0b2347] to-[#113968] p-7 text-white shadow-xl sm:p-9">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <span className="glass-pill">Member Profile Fields</span>
                  <h2 className="font-display mt-4 text-2xl font-extrabold text-white">What alumni can share.</h2>
                </div>
                <BadgeCheck className="size-9 shrink-0 text-[#7dd3fc]" />
              </div>
              <ul className="mt-6 grid gap-2.5 sm:grid-cols-2">
                {alumniFields.map((field) => (
                  <li
                    key={field}
                    className="flex items-center gap-2.5 rounded-xl border border-white/12 bg-white/[0.06] px-3.5 py-2.5 text-xs font-semibold text-slate-200"
                  >
                    <span className="size-1.5 shrink-0 rounded-full bg-[#38bdf8]" />
                    {field}
                  </li>
                ))}
              </ul>
              <div className="mt-7 border-t border-white/12 pt-5">
                <p className="text-xs leading-relaxed text-slate-300">
                  Every directory entry is reviewed by an administrator before publication. Members may request edits or removal at any time.
                </p>
                <Link href="/contact" className="button-primary mt-5 text-xs">
                  Join the Directory <ArrowUpRight className="size-4" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="directory" className="scroll-mt-24 bg-white py-20 md:py-28">
        <div className="mx-auto max-w-[1400px] px-5 md:px-8 lg:px-12">
          <SectionHeading
            eyebrow="Directory Search"
            title="Find alumni by name, school, or district."
            body="Explore approved graduate profiles across Rwanda's model and partner schools."
          />

          <GlassPanel tone="frost" className="mt-8 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr]">
            <label className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 focus-within:border-[#0098d9]">
              <Search className="size-4 shrink-0 text-[#0284c7]" />
              <span className="sr-only">Search alumni</span>
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search by name, school, or district…"
                className="w-full bg-transparent text-sm text-[#0b2347] outline-none placeholder:text-slate-400"
              />
            </label>
            <label className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 focus-within:border-[#0098d9]">
              <MapPinned className="size-4 shrink-0 text-[#0284c7]" />
              <span className="sr-only">Filter by district</span>
              <select
                value={district}
                onChange={(event) => setDistrict(event.target.value)}
                className="w-full bg-transparent text-sm font-semibold text-[#0b2347] outline-none"
              >
                {districts.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 focus-within:border-[#0098d9]">
              <Filter className="size-4 shrink-0 text-[#0284c7]" />
              <span className="sr-only">Filter by host TTC</span>
              <select
                value={ttc}
                onChange={(event) => setTtc(event.target.value)}
                className="w-full bg-transparent text-sm font-semibold text-[#0b2347] outline-none"
              >
                {["All host TTCs", ...hostColleges.map((college) => college.name)].map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </label>
          </GlassPanel>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 text-xs font-bold uppercase tracking-wider text-slate-500">
            <p className="tabular-nums">
              {filtered.length} of {profiles.length} approved profile{profiles.length === 1 ? "" : "s"}
            </p>
            <Link href="/residents" className="text-[#0284c7] hover:underline">
              Also view Resident Teachers Directory →
            </Link>
          </div>

          <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((profile) => (
              <article key={profile.id} className="surface-card glass-card-hover flex h-full flex-col p-6">
                <div className="flex items-start justify-between gap-4">
                  {profile.photoUrl ? (
                    <PublicImage
                      src={residentTeacherPhotoUrl(profile.photoUrl) ?? ""}
                      alt={`Portrait of ${profile.name}`}
                      className="size-16 rounded-2xl border border-slate-200 object-cover shadow-xs"
                    />
                  ) : (
                    <div className="flex size-16 items-center justify-center rounded-2xl bg-[#e0f2fe] text-[#0284c7]">
                      <UserRound className="size-7" strokeWidth={1.5} />
                    </div>
                  )}
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[0.6rem] font-extrabold uppercase tracking-wider text-emerald-700">
                    <BadgeCheck className="size-3.5" /> Verified
                  </span>
                </div>
                <h3 className="font-display mt-5 text-xl font-extrabold text-[#0b2347]">{profile.name}</h3>
                <p className="mt-1 text-xs font-extrabold uppercase tracking-wider text-[#0284c7]">
                  {profile.year ? `Cohort ${profile.year}` : "PTRP Alumni Member"}
                </p>
                <p className="mt-3.5 flex-1 text-sm leading-relaxed text-[#52677d]">{profile.bio}</p>
                <dl className="mt-5 grid gap-2 border-t border-slate-100 pt-4 text-xs">
                  <div className="flex items-start justify-between gap-3">
                    <dt className="font-bold uppercase tracking-wider text-slate-400">School</dt>
                    <dd className="text-right font-semibold text-[#0b2347]">{profile.school}</dd>
                  </div>
                  <div className="flex items-start justify-between gap-3">
                    <dt className="font-bold uppercase tracking-wider text-slate-400">District</dt>
                    <dd className="text-right font-semibold text-[#0b2347]">{profile.district || "Rwanda"}</dd>
                  </div>
                  <div className="flex items-start justify-between gap-3">
                    <dt className="font-bold uppercase tracking-wider text-slate-400">Host TTC</dt>
                    <dd className="text-right font-semibold text-[#0b2347]">{profile.ttc || "Not listed"}</dd>
                  </div>
                </dl>
              </article>
            ))}

            {filtered.length === 0 && (
              <div className="sm:col-span-2 lg:col-span-3 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-12 text-center">
                <UsersRound className="mx-auto size-9 text-[#0284c7]" />
                <p className="font-display mt-4 text-base font-bold text-[#0b2347]">
                  {profiles.length ? "No alumni match those filters yet." : "No approved alumni profiles are published yet."}
                </p>
                {profiles.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setQuery("");
                      setDistrict("All districts");
                      setTtc("All host TTCs");
                    }}
                    className="button-secondary mt-4 text-xs"
                  >
                    Clear Filters
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="bg-[#eef5fa] py-20 md:py-24">
        <div className="mx-auto max-w-[1400px] px-5 md:px-8 lg:px-12">
          <div className="grid gap-6 lg:grid-cols-3">
            {[
              {
                icon: GraduationCap,
                title: "Verified Training",
                body: "Every listed alumnus completed the Primary Teacher Residency Program cohort.",
              },
              {
                icon: MapPinned,
                title: "National Reach",
                body: "Graduates teach in primary schools across districts from Nyagatare to Rusizi.",
              },
              {
                icon: ShieldCheck,
                title: "Member-Controlled",
                body: "Graduates control what appears publicly; personal contact details require explicit consent.",
              },
            ].map((item) => (
              <GlassPanel key={item.title} tone="light" hover className="p-6 sm:p-7">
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

      <section className="cta-band py-16 md:py-20">
        <div className="mx-auto flex max-w-[1400px] flex-col gap-6 px-5 md:flex-row md:items-center md:justify-between md:px-8 lg:px-12">
          <div className="flex items-center gap-4">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-xl border border-white/18 bg-white/10 text-[#7dd3fc]">
              <UsersRound className="size-6" />
            </span>
            <div>
              <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-[#7dd3fc]">Grow the Directory</p>
              <p className="font-display mt-1 text-xl font-extrabold text-white">
                Add your verified PTRP graduate profile to the network.
              </p>
            </div>
          </div>
          <Link href="/contact" className="button-ghost-light">
            Join the Network <ArrowUpRight className="size-4" />
          </Link>
        </div>
      </section>
    </main>
  );
}
