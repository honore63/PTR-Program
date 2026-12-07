import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  MapPinned,
  Search,
  School,
  UsersRound,
} from "lucide-react";
import { Link } from "wouter";
import { GlassPanel, PhotoBand } from "@/components/ptrp/DesignSystem";
import { ModelSchoolsMap } from "@/components/ptrp/ModelSchoolsMap";
import { PageHero } from "@/components/ptrp/PageHero";
import { PublicImage } from "@/components/ptrp/PublicImage";
import { SectionHeading } from "@/components/ptrp/SectionHeading";
import { hostColleges, modelSchools, type ModelSchool } from "@/data/ptrp";
import { verifiedPublications, verifiedVideos } from "@/data/socialArchive";
import { apiRequest, queryKeys, useApiQuery } from "@/lib/api";

export default function SchoolsPage() {
  const [district, setDistrict] = useState("All districts");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState(1);
  const [apiSchools, setApiSchools] = useState<ModelSchool[] | null>(null);
  const { data: schoolSocialRows } = useApiQuery<any[]>(queryKeys.socialPosts, "social/posts?limit=60");

  useEffect(() => {
    let cancelled = false;
    apiRequest<any[]>("schools")
      .then((rows) => {
        if (!Array.isArray(rows) || rows.length === 0) throw new Error("The model schools API returned an invalid response.");
        const schools = rows.map((row): ModelSchool => {
          const name = String(row.name ?? "");
          const schoolDistrict = String(row.district ?? "");
          const fallback = modelSchools.find((school) => school.name.toLowerCase() === name.toLowerCase());
          const latitude = Number(row.latitude);
          const longitude = Number(row.longitude);
          if (!name || !schoolDistrict || !Number.isInteger(Number(row.id))) {
            throw new Error("The model schools API returned an invalid record.");
          }
          let position: [number, number];
          if (Number.isFinite(latitude) && Number.isFinite(longitude)) {
            position = [latitude, longitude];
          } else if (fallback) {
            position = fallback.position;
          } else {
            throw new Error(`Missing map coordinates for ${name}.`);
          }
          return {
            id: Number(row.id),
            name,
            district: schoolDistrict,
            position,
            mapQuery: fallback?.mapQuery ?? `${name} ${schoolDistrict} Rwanda`,
            address: fallback?.address ?? schoolDistrict,
            locationIsApproximate: fallback?.locationIsApproximate ?? true,
            ...(fallback?.note ? { note: fallback.note } : {}),
          };
        });
        if (!cancelled) setApiSchools(schools);
      })
      .catch((error) => {
        console.error("Model schools API error", error);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const schools = apiSchools ?? modelSchools;
  const districts = useMemo(
    () => ["All districts", ...Array.from(new Set(schools.map((school) => school.district))).sort((a, b) => a.localeCompare(b))],
    [schools],
  );
  const filtered = useMemo(
    () =>
      schools.filter((school) => {
        const matchesDistrict = district === "All districts" || school.district === district;
        const matchesQuery = `${school.name} ${school.district}`.toLowerCase().includes(query.trim().toLowerCase());
        return matchesDistrict && matchesQuery;
      }),
    [schools, district, query],
  );

  const selected = filtered.find((school) => school.id === selectedId) ?? filtered[0];
  const directionsUrl = selected
    ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(selected.mapQuery)}`
    : undefined;

  const selectedSchoolMedia = useMemo(() => {
    if (!selected) return [];
    const nameLower = selected.name.toLowerCase();
    const dbMatches = (schoolSocialRows ?? [])
      .filter((r) => {
        const sn = String(r.schoolName ?? "").toLowerCase();
        const msg = `${r.title ?? ""} ${r.message ?? ""}`.toLowerCase();
        return sn === nameLower || msg.includes(nameLower);
      })
      .map((r) => ({
        title: r.title || r.message?.slice(0, 80) || "School Activity",
        imageUrl: r.thumbnailUrl || r.mediaUrl || "",
        sourceUrl: r.postUrl || "",
        attribution: r.attribution || r.authorName || "PTR Alumni Network",
      }));
    const archiveMatches = [...verifiedPublications, ...verifiedVideos]
      .filter((a) => a.schoolName?.toLowerCase() === nameLower)
      .map((a) => ({
        title: a.title,
        imageUrl: "imageUrl" in a ? a.imageUrl : a.thumbnailUrl,
        sourceUrl: a.postUrl,
        attribution: "sourceName" in a ? a.sourceName : a.attribution,
      }));
    return [...dbMatches, ...archiveMatches];
  }, [schoolSocialRows, selected]);

  return (
    <main>
      <PageHero
        eyebrow="Model Schools Network"
        title="Our 17 model demonstration schools."
        description="Model schools are the primary demonstration classrooms where resident teachers put evidence-based pedagogy into daily practice alongside experienced mentors."
        meta="17 Schools · Interactive Map & Directions"
        icon={MapPinned}
      >
        <a href="#school-map" className="button-primary">
          Explore Interactive Map <ArrowUpRight className="size-4" />
        </a>
        <a href="#school-list" className="button-ghost-light">
          Browse School Directory
        </a>
      </PageHero>

      {/* Interactive Map + Frosted Glass Inspector */}
      <section id="school-map" className="scroll-mt-24 bg-[#f5f9fc] py-20 md:py-28">
        <div className="mx-auto max-w-[1400px] px-5 md:px-8 lg:px-12">
          <SectionHeading
            eyebrow="School Locations"
            title="Explore the model school network."
            body="All 17 model schools are plotted on this interactive OpenStreetMap view. Select any numbered marker to inspect school details and Google Maps directions."
          />

          <div className="mt-10 grid gap-6 lg:grid-cols-[1.12fr_0.88fr]">
            <div className="overflow-hidden rounded-2xl border border-white/90 bg-white shadow-[0_22px_58px_-16px_rgba(7,25,53,0.14)]">
              <ModelSchoolsMap schools={filtered} selectedSchool={selected} onSelectSchool={setSelectedId} />
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-slate-200/80 bg-[#f8fbfe] px-5 py-3.5 text-[0.66rem] font-bold uppercase tracking-wider text-slate-600">
                <span className="inline-flex items-center gap-2">
                  <span className="size-3 rounded-full bg-[#0098d9]" /> Matched school listing
                </span>
                <span className="inline-flex items-center gap-2">
                  <span className="size-3 rounded-full bg-[#d97706]" /> Area-level reference
                </span>
                <span className="ml-auto text-slate-400">Map data &copy; OpenStreetMap contributors</span>
              </div>
            </div>

            <GlassPanel tone="light" className="flex flex-col p-6 sm:p-8">
              {selected ? (
                <>
                  <div className="flex items-center justify-between gap-3">
                    <span className="glass-pill-light">Selected School Profile</span>
                    <span className="tabular-nums rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-extrabold text-[#0b2347]">
                      #{String(selected.id).padStart(2, "0")}
                    </span>
                  </div>

                  <div className="mt-5 flex items-start justify-between gap-4">
                    <div>
                      <h2 className="font-display text-2xl font-extrabold leading-snug text-[#0b2347] sm:text-3xl">
                        {selected.name}
                      </h2>
                      <p className="mt-1 text-xs font-extrabold uppercase tracking-wider text-[#0284c7]">
                        {selected.district} District · Rwanda
                      </p>
                    </div>
                    <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-[#0098d9]/12 text-[#0284c7]">
                      <School className="size-6" />
                    </span>
                  </div>

                  <div className="mt-6 grid gap-3 sm:grid-cols-2">
                    <div className="rounded-xl border border-slate-200/80 bg-white p-4">
                      <p className="text-[0.62rem] font-extrabold uppercase tracking-wider text-slate-400">District</p>
                      <p className="mt-1.5 text-sm font-bold text-[#0b2347]">{selected.district}</p>
                    </div>
                    <div className="rounded-xl border border-slate-200/80 bg-white p-4">
                      <p className="text-[0.62rem] font-extrabold uppercase tracking-wider text-slate-400">Sector / Address</p>
                      <p className="mt-1.5 text-sm font-bold text-[#0b2347]">{selected.address || "Not available"}</p>
                    </div>
                  </div>

                  {selected.note && (
                    <div className="mt-4 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/80 p-4">
                      <AlertCircle className="mt-0.5 size-4 shrink-0 text-amber-600" />
                      <p className="text-xs leading-relaxed text-amber-900">{selected.note}</p>
                    </div>
                  )}

                  {selected.locationIsApproximate ? (
                    <div className="mt-4 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/80 p-4">
                      <AlertCircle className="mt-0.5 size-4 shrink-0 text-amber-600" />
                      <p className="text-xs leading-relaxed text-amber-900">
                        This marker is an area-level reference from Google Maps search results rather than a verified school gate. Confirm directions before travelling.
                      </p>
                    </div>
                  ) : (
                    <div className="mt-4 flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
                      <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />
                      <p className="text-xs leading-relaxed text-emerald-900">
                        Location matched to a Google Maps school listing. Confirm destination details before travelling.
                      </p>
                    </div>
                  )}

                  <div className="mt-auto flex flex-wrap items-center gap-3 pt-7">
                    <a href={directionsUrl} target="_blank" rel="noreferrer" className="button-primary text-xs">
                      Google Maps Directions <ArrowUpRight className="size-4" />
                    </a>
                    <Link href="/contact" className="button-secondary text-xs">
                      Suggest Update
                    </Link>
                  </div>

                  <div className="mt-6 border-t border-slate-200/80 pt-5">
                    <p className="text-[0.65rem] font-extrabold uppercase tracking-wider text-slate-500">
                      Verified Activities &amp; Media — {selected.name}
                    </p>
                    {selectedSchoolMedia.length > 0 ? (
                      <div className="mt-3 space-y-2.5">
                        {selectedSchoolMedia.map((item, idx) => (
                          <a
                            key={`${item.title}-${idx}`}
                            href={item.sourceUrl || "#"}
                            target="_blank"
                            rel="noreferrer"
                            className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-2.5 transition hover:border-[#0098d9]"
                          >
                            {item.imageUrl && (
                              <div className="media-frame size-12 shrink-0 rounded-lg bg-[#06142e]">
                                <PublicImage src={item.imageUrl} alt={item.title} className="h-full w-full object-cover" loading="lazy" />
                              </div>
                            )}
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-xs font-bold text-[#0b2347]">{item.title}</p>
                              <p className="text-[11px] text-slate-500">{item.attribution}</p>
                            </div>
                            <ArrowUpRight className="size-3.5 shrink-0 text-[#0284c7]" />
                          </a>
                        ))}
                      </div>
                    ) : (
                      <p className="mt-2 text-xs leading-relaxed text-slate-500">
                        No school-specific photographs have been tagged for {selected.name} yet. Administrators can tag imported media to this school in the Admin Social Media Studio.
                      </p>
                    )}
                  </div>
                </>
              ) : (
                <div className="my-auto py-10 text-center">
                  <School className="mx-auto size-10 text-[#0284c7]" />
                  <p className="font-display mt-4 text-base font-bold text-[#0b2347]">No school matches these filters.</p>
                  <p className="mt-1 text-xs text-slate-500">Reset search or district filters below to view all 17 schools.</p>
                </div>
              )}
            </GlassPanel>
          </div>
        </div>
      </section>

      {/* Filterable Directory */}
      <section id="school-list" className="scroll-mt-24 bg-white py-20 md:py-28">
        <div className="mx-auto max-w-[1400px] px-5 md:px-8 lg:px-12">
          <SectionHeading
            eyebrow="School Directory"
            title="Find a model school by name or district."
            body="Selecting any card focuses the interactive map above and updates its Google Maps directions."
          />

          <GlassPanel tone="frost" className="mt-8 flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
            <label className="flex flex-1 items-center gap-3 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 focus-within:border-[#0098d9] focus-within:ring-2 focus-within:ring-[#0098d9]/15">
              <Search className="size-4 shrink-0 text-[#0284c7]" />
              <span className="sr-only">Search schools</span>
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search by school name or district…"
                className="w-full bg-transparent text-sm text-[#0b2347] outline-none placeholder:text-slate-400"
              />
            </label>
            <label className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 focus-within:border-[#0098d9]">
              <MapPinned className="size-4 shrink-0 text-[#0284c7]" />
              <span className="sr-only">Filter by district</span>
              <select
                value={district}
                onChange={(event) => setDistrict(event.target.value)}
                className="bg-transparent text-sm font-semibold text-[#0b2347] outline-none"
              >
                {districts.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </label>
            <span className="tabular-nums px-2 text-xs font-extrabold uppercase tracking-wider text-slate-500">
              {filtered.length} of {schools.length} schools
            </span>
          </GlassPanel>

          <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((school) => {
              const isSelected = selected?.id === school.id;
              return (
                <button
                  key={school.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(school.id);
                    document.getElementById("school-map")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
                  }}
                  className={`surface-card glass-card-hover group flex h-full flex-col p-6 text-left ${
                    isSelected ? "!border-[#0098d9] ring-2 ring-[#0098d9]/20" : ""
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <span className="tabular-nums flex size-10 items-center justify-center rounded-xl bg-[#0098d9]/12 text-xs font-extrabold text-[#0284c7]">
                      {String(school.id).padStart(2, "0")}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[0.6rem] font-extrabold uppercase tracking-wider ${
                        school.note ? "bg-amber-50 text-amber-700" : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {school.note ? "Note attached" : "Model school"}
                    </span>
                  </div>
                  <h3 className="font-display mt-5 text-lg font-extrabold leading-snug text-[#0b2347] group-hover:text-[#0284c7]">
                    {school.name}
                  </h3>
                  <p className="mt-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">{school.district}</p>
                  {school.note && (
                    <p className="mt-3 border-l-2 border-amber-400 pl-3 text-xs leading-5 text-amber-800">{school.note}</p>
                  )}
                  <span className="mt-auto inline-flex items-center gap-1.5 pt-5 text-xs font-extrabold uppercase tracking-wider text-[#0284c7]">
                    {isSelected ? "Selected on map" : "Focus on map"} <ArrowUpRight className="size-3.5" />
                  </span>
                </button>
              );
            })}
          </div>

          {filtered.length === 0 && (
            <div className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-12 text-center">
              <School className="mx-auto size-9 text-[#0284c7]" />
              <p className="font-display mt-4 text-base font-bold text-[#0b2347]">No schools match that filter.</p>
              <button
                type="button"
                onClick={() => {
                  setDistrict("All districts");
                  setQuery("");
                }}
                className="button-secondary mt-4 text-xs"
              >
                Reset Filters
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Host Colleges */}
      <PhotoBand image="gallery/gallery-05.jpg" objectPosition="center 25%" overlay="navy" className="py-20 md:py-28">
        <div className="mx-auto max-w-[1400px] px-5 md:px-8 lg:px-12">
          <SectionHeading
            light
            eyebrow="Host Teacher Training Colleges"
            title="Where the residency year began."
            body="The 100 resident teachers completed structured pedagogical instruction across two host Teacher Training Colleges."
          />
          <div className="mt-10 grid gap-6 md:grid-cols-2">
            {hostColleges.map((college) => {
              const collegeMedia = [...verifiedPublications, ...verifiedVideos].filter(
                (item) => item.schoolName?.toLowerCase() === college.name.toLowerCase(),
              );
              return (
                <div key={college.name} className="glass-panel-dark glass-card-hover flex flex-col p-7 sm:p-9">
                  <div className="flex items-start justify-between gap-5">
                    <div>
                      <p className="text-xs font-extrabold uppercase tracking-wider text-[#7dd3fc]">{college.district}</p>
                      <h3 className="font-display mt-2.5 text-2xl font-extrabold text-white">{college.name}</h3>
                    </div>
                    <Building2 className="size-8 shrink-0 text-[#7dd3fc]" />
                  </div>
                  <p className="mt-4 flex-1 text-sm leading-7 text-slate-200/85">{college.body}</p>
                  {collegeMedia.length > 0 && (
                    <div className="mt-5 space-y-2 border-t border-white/12 pt-4">
                      <p className="text-[0.62rem] font-extrabold uppercase tracking-wider text-[#7dd3fc]">
                        Verified Launch &amp; Training Records
                      </p>
                      {collegeMedia.map((m) => (
                        <a
                          key={m.postUrl}
                          href={m.postUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center justify-between gap-2 rounded-xl border border-white/14 bg-white/[0.06] px-3 py-2 text-xs font-semibold text-white transition hover:border-[#38bdf8]"
                        >
                          <span className="truncate">{m.title}</span>
                          <ArrowUpRight className="size-3.5 shrink-0 text-[#7dd3fc]" />
                        </a>
                      ))}
                    </div>
                  )}
                  <div className="mt-6 flex items-center gap-3.5 border-t border-white/12 pt-5">
                    <span className="flex size-10 items-center justify-center rounded-xl bg-white/10 text-[#7dd3fc]">
                      <UsersRound className="size-5" />
                    </span>
                    <div>
                      <p className="text-[0.62rem] font-extrabold uppercase tracking-wider text-slate-300">Residents Hosted</p>
                      <p className="font-display tabular-nums text-lg font-extrabold text-white">50 Resident Teachers</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-8 flex items-start gap-3 rounded-2xl border border-amber-300/30 bg-amber-500/10 p-5 text-xs leading-relaxed text-amber-100 backdrop-blur-md">
            <AlertCircle className="mt-0.5 size-5 shrink-0 text-amber-300" />
            <p>
              <strong>Verification note:</strong> All 17 school names are listed as provided in official programme records. GS St Jean Paul II is noted as recently called ES Save. A Google Maps result places GS Nyarusange in Rwamagana; its exact district and entrance coordinates remain subject to administrator verification.
            </p>
          </div>
        </div>
      </PhotoBand>
    </main>
  );
}
