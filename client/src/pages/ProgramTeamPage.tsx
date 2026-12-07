import { useMemo, useState } from "react";
import { Link } from "wouter";
import {
  ArrowUpRight,
  Building2,
  Camera,
  Mail,
  Phone,
  Search,
  ShieldCheck,
  Target,
  UserRound,
  UsersRound,
} from "lucide-react";
import { GlassPanel } from "@/components/ptrp/DesignSystem";
import { HoverPreviewImage } from "@/components/ptrp/HoverPreviewImage";
import { PageHero } from "@/components/ptrp/PageHero";
import { PublicImage } from "@/components/ptrp/PublicImage";
import { SectionHeading } from "@/components/ptrp/SectionHeading";
import {
  coordinatorsPlaceholder,
  mentorsPlaceholder,
  type ProgramTeamMember,
} from "@/data/ptrp";
import { queryKeys, useApiQuery } from "@/lib/api";

const organizations = ["All organizations", "TTC De La Salle Byumba", "De La Salle", "SAVE"];
const coordinatorOrganizations = ["TTC De La Salle Byumba", "SAVE"];

const roleBadge = (role: ProgramTeamMember["role"]) =>
  role === "coordinator"
    ? { label: "Coordinator of PTRP", color: "bg-[#0098d9]/90 text-white border border-white/25" }
    : { label: "Program Mentor", color: "bg-teal-600/90 text-white border border-white/25" };

export default function ProgramTeamPage() {
  const [query, setQuery] = useState("");
  const [orgFilter, setOrgFilter] = useState("All organizations");
  const [roleFilter, setRoleFilter] = useState("All");

  const coordinatorQuery = useApiQuery<ProgramTeamMember[]>(queryKeys.publicCoordinators, "coordinators");
  const mentorQuery = useApiQuery<ProgramTeamMember[]>(queryKeys.publicMentors, "mentors");
  const stakeholderQuery = useApiQuery<any[]>(queryKeys.publicStakeholders, "stakeholders");
  const coordinators = coordinatorQuery.data ?? coordinatorsPlaceholder;
  const mentors = mentorQuery.data ?? mentorsPlaceholder;
  const stakeholders = stakeholderQuery.data ?? [];
  const allMembers = [...coordinators, ...mentors];

  const filtered = useMemo(() => {
    return allMembers.filter((member) => {
      const matchesQuery = `${member.fullName} ${member.organization} ${member.responsibilities ?? ""}`
        .toLowerCase()
        .includes(query.trim().toLowerCase());
      const matchesOrg = orgFilter === "All organizations" || member.organization === orgFilter;
      const matchesRole = roleFilter === "All" || member.role === roleFilter.toLowerCase();
      return matchesQuery && matchesOrg && matchesRole;
    });
  }, [allMembers, query, orgFilter, roleFilter]);

  const visibleCoordinators = filtered.filter(
    (member) => member.role === "coordinator" && member.isVisible && member.status === "published",
  );
  const visibleMentors = filtered.filter(
    (member) => member.role === "mentor" && member.isVisible && member.status === "published",
  );
  const visibleStakeholders = useMemo(() => {
    const q = query.trim().toLowerCase();
    return stakeholders.filter((s: any) => {
      const matchesQ =
        !q ||
        `${s.fullName} ${s.position ?? ""} ${s.organization ?? ""} ${s.categoryName ?? ""}`
          .toLowerCase()
          .includes(q);
      const matchesOrg = orgFilter === "All organizations" || s.organization === orgFilter;
      return matchesQ && matchesOrg;
    });
  }, [stakeholders, query, orgFilter]);

  return (
    <main>
      <PageHero
        eyebrow="Programme Team"
        title="Meet Our Programme Coordinators and Mentors"
        description="PTRP coordinators and mentors guide resident teachers through structured instruction, school placements, and classroom mentorship at TTC de la Salle Byumba and TTC Save."
        meta="TTC de la Salle Byumba · TTC Save"
        icon={Building2}
      >
        <a href="#team" className="button-primary">
          Explore Team Directory <ArrowUpRight className="size-4" />
        </a>
        <Link href="/contact" className="button-ghost-light">
          Contact the Programme
        </Link>
      </PageHero>

      <section className="bg-[#f5f9fc] py-20 md:py-24">
        <div className="mx-auto max-w-[1400px] px-5 md:px-8 lg:px-12">
          <div className="grid gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:items-start lg:gap-14">
            <div>
              <SectionHeading eyebrow="Programme Leadership" title="Who guides the residency." />
              <p className="mt-5 text-[1.02rem] leading-[1.85] text-[#475b70]">
                Programme coordinators at TTC de la Salle Byumba and SAVE oversee residency operations and school partnerships, while programme mentors coach resident teachers directly inside demonstration classrooms.
              </p>
              <div className="mt-7 grid gap-4 sm:grid-cols-2">
                {coordinatorOrganizations.map((org) => {
                  const count = coordinators.filter((member) => member.organization === org).length;
                  return (
                    <GlassPanel key={org} tone="light" className="p-5">
                      <p className="text-[0.64rem] font-extrabold uppercase tracking-wider text-[#0284c7]">{org}</p>
                      <p className="font-display tabular-nums mt-1.5 text-lg font-extrabold text-[#0b2347]">
                        {count} Coordinator{count === 1 ? "" : "s"}
                      </p>
                    </GlassPanel>
                  );
                })}
              </div>
              <div className="mt-6 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50/75 p-5 text-xs leading-relaxed text-amber-900">
                <ShieldCheck className="mt-0.5 size-5 shrink-0 text-amber-600" />
                <p>
                  <strong>Profile status:</strong> Verified coordinator records are published below. Mentor profiles remain in draft until reviewed and published by administrators.
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-[#0b2347] bg-gradient-to-br from-[#06142e] via-[#0b2347] to-[#113968] p-7 text-white shadow-xl sm:p-9">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <span className="glass-pill">Team Structure</span>
                  <h2 className="font-display mt-4 text-2xl font-extrabold text-white">Roles and responsibilities.</h2>
                </div>
                <Building2 className="size-9 shrink-0 text-[#7dd3fc]" />
              </div>
              <div className="mt-6 grid gap-3.5">
                {[
                  {
                    title: "Programme Coordinator",
                    body: "Coordinates residency instruction, demonstration school placements, and cohort support at each host college.",
                    icon: Target,
                  },
                  {
                    title: "Programme Mentor",
                    body: "Observes lessons, models learner-centred teaching, and mentors resident teachers during classroom practice.",
                    icon: UserRound,
                  },
                ].map((item) => (
                  <div key={item.title} className="rounded-xl border border-white/12 bg-white/[0.06] p-4">
                    <div className="flex items-center gap-2.5">
                      <item.icon className="size-4 text-[#7dd3fc]" />
                      <h3 className="font-display text-sm font-extrabold text-white">{item.title}</h3>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-200/85">{item.body}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="team" className="scroll-mt-24 bg-white py-20 md:py-24">
        <div className="mx-auto max-w-[1400px] px-5 md:px-8 lg:px-12">
          <SectionHeading
            eyebrow="Team Directory"
            title="Coordinators and mentors by organization."
            body="Filter by host organization or role to explore published leadership profiles."
          />

          <GlassPanel tone="frost" className="mt-8 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr]">
            <label className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 focus-within:border-[#0098d9]">
              <Search className="size-4 shrink-0 text-[#0284c7]" />
              <span className="sr-only">Search team members</span>
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search by name or organization…"
                className="w-full bg-transparent text-sm text-[#0b2347] outline-none placeholder:text-slate-400"
              />
            </label>
            <label className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 focus-within:border-[#0098d9]">
              <Building2 className="size-4 shrink-0 text-[#0284c7]" />
              <span className="sr-only">Filter by organization</span>
              <select
                value={orgFilter}
                onChange={(event) => setOrgFilter(event.target.value)}
                className="w-full bg-transparent text-sm font-semibold text-[#0b2347] outline-none"
              >
                {organizations.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 focus-within:border-[#0098d9]">
              <ShieldCheck className="size-4 shrink-0 text-[#0284c7]" />
              <span className="sr-only">Filter by role</span>
              <select
                value={roleFilter}
                onChange={(event) => setRoleFilter(event.target.value)}
                className="w-full bg-transparent text-sm font-semibold text-[#0b2347] outline-none"
              >
                <option value="All">All roles</option>
                <option value="coordinator">Program Coordinator</option>
                <option value="mentor">Program Mentor</option>
              </select>
            </label>
          </GlassPanel>

          {(coordinatorQuery.isError || mentorQuery.isError) && (
            <p role="status" className="mt-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900">
              The live team directory could not be refreshed. Showing verified coordinator records.
            </p>
          )}

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <p className="tabular-nums text-xs font-extrabold uppercase tracking-wider text-slate-500">
              {visibleCoordinators.length} coordinators · {visibleMentors.length} published mentors
            </p>
          </div>

          <section className="mt-8" aria-labelledby="coordinators-heading">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#0284c7]">Programme Leadership</p>
                <h3 id="coordinators-heading" className="font-display mt-1.5 text-2xl font-extrabold text-[#0b2347]">
                  PTRP Programme Coordinators
                </h3>
              </div>
              <span className="tabular-nums text-xs font-semibold text-slate-500">{visibleCoordinators.length} profiles</span>
            </div>
            <div className="mt-6 grid gap-6 md:grid-cols-2">
              {visibleCoordinators.length ? (
                visibleCoordinators.map((member) => <TeamMemberCard key={member.id} member={member} />)
              ) : (
                <p className="md:col-span-2 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-10 text-center text-sm text-slate-500">
                  No published coordinator profiles match those filters.
                </p>
              )}
            </div>
          </section>

          <section className="mt-12 border-t border-slate-200/80 pt-10" aria-labelledby="mentors-heading">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-teal-700">Mentor Directory</p>
                <h3 id="mentors-heading" className="font-display mt-1.5 text-2xl font-extrabold text-[#0b2347]">
                  PTRP Programme Mentors
                </h3>
              </div>
              <span className="tabular-nums text-xs font-semibold text-slate-500">{visibleMentors.length} published profiles</span>
            </div>
            {visibleMentors.length ? (
              <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {visibleMentors.map((member) => (
                  <TeamMemberCard key={member.id} member={member} />
                ))}
              </div>
            ) : (
              <p className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6 text-sm leading-6 text-slate-600">
                Mentor profiles remain in their administrator-managed review queue and will appear here once published.
              </p>
            )}
          </section>

          {visibleStakeholders.length > 0 && (
            <section className="mt-12 border-t border-slate-200/80 pt-10" aria-labelledby="stakeholders-heading">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-xs font-extrabold uppercase tracking-wider text-indigo-700">
                    Programme Governance &amp; Stakeholders
                  </p>
                  <h3 id="stakeholders-heading" className="font-display mt-1.5 text-2xl font-extrabold text-[#0b2347]">
                    Leadership, School Heads &amp; Facilitators
                  </h3>
                </div>
                <span className="tabular-nums text-xs font-semibold text-slate-500">
                  {visibleStakeholders.length} published profiles
                </span>
              </div>
              <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {visibleStakeholders.map((person: any) => (
                  <article key={person.id} className="surface-card glass-card-hover overflow-visible">
                    <div className="relative p-2 pb-0">
                      {person.photoUrl ? (
                        <HoverPreviewImage
                          src={person.photoUrl}
                          alt={`Portrait of ${person.fullName}`}
                          aspectClassName="aspect-[16/10]"
                          objectPosition="center 20%"
                          loading="lazy"
                        />
                      ) : (
                        <div className="flex aspect-[16/10] flex-col items-center justify-center gap-2 rounded-xl bg-gradient-to-br from-[#071935] via-[#1e3a5f] to-[#0284c7] text-[#7dd3fc]">
                          <UserRound className="size-9" strokeWidth={1.5} />
                          <span className="text-xs font-semibold text-slate-200/80">PTRP Stakeholder</span>
                        </div>
                      )}
                      <span className="pointer-events-none absolute left-5 top-5 z-20 rounded-full border border-white/25 bg-[#0b2347]/85 px-3 py-1 text-[0.62rem] font-extrabold uppercase tracking-wider text-white backdrop-blur-md">
                        {person.categoryName || "Stakeholder"}
                      </span>
                    </div>
                    <div className="p-6">
                      <h4 className="font-display text-xl font-extrabold text-[#0b2347]">{person.fullName}</h4>
                      <p className="mt-1 text-xs font-extrabold uppercase tracking-wider text-[#0284c7]">
                        {[person.position, person.organization].filter(Boolean).join(" · ")}
                      </p>
                      {(person.bio || person.achievements) && (
                        <p className="mt-3 line-clamp-3 text-sm leading-6 text-[#52677d]">
                          {person.bio || person.achievements}
                        </p>
                      )}
                      {(person.email || person.district) && (
                        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs font-semibold text-slate-600">
                          {person.district && <span>{person.district}</span>}
                          {person.email && (
                            <a href={`mailto:${person.email}`} className="text-[#0284c7] hover:underline">
                              {person.email}
                            </a>
                          )}
                        </div>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            </section>
          )}
        </div>
      </section>
    </main>
  );
}

function TeamMemberCard({ member }: { member: ProgramTeamMember }) {
  const isCoordinator = member.role === "coordinator";
  const roleInfo = roleBadge(member.role);
  const phoneDigits = member.phone?.replace(/\D/g, "");

  return (
    <article className="surface-card glass-card-hover overflow-visible">
      <div className="relative p-2 pb-0">
        {member.photoUrl ? (
          <HoverPreviewImage
            src={member.photoUrl}
            alt={`Portrait of ${member.fullName}`}
            aspectClassName="aspect-[16/10]"
            objectPosition="center 20%"
            loading="lazy"
          />
        ) : (
          <div className="flex aspect-[16/10] flex-col items-center justify-center gap-2 rounded-xl bg-gradient-to-br from-[#071935] via-[#0e325c] to-[#0284c7] text-[#7dd3fc]">
            <Camera className="size-9" strokeWidth={1.5} />
            <span className="text-xs font-semibold text-slate-200/80">Official portrait pending</span>
          </div>
        )}
        <span
          className={`pointer-events-none absolute left-5 top-5 z-20 rounded-full px-3 py-1 text-[0.62rem] font-extrabold uppercase tracking-wider backdrop-blur-md ${roleInfo.color}`}
        >
          {roleInfo.label}
        </span>
      </div>
      <div className="p-6">
        <h4 className="font-display text-xl font-extrabold text-[#0b2347]">{member.fullName}</h4>
        <p className="mt-1 text-xs font-extrabold uppercase tracking-wider text-[#0284c7]">{member.organization}</p>
        {!isCoordinator && member.responsibilities && (
          <p className="mt-3 text-sm leading-6 text-[#52677d]">{member.responsibilities}</p>
        )}
        <div className="mt-5 grid gap-2.5 border-t border-slate-100 pt-4 text-sm">
          {member.email ? (
            <a
              href={`mailto:${member.email}`}
              className="flex min-w-0 items-center gap-2.5 font-semibold text-[#1e3a5f] hover:text-[#0284c7]"
            >
              <Mail className="size-4 shrink-0 text-[#0284c7]" />
              <span className="break-all">{member.email}</span>
            </a>
          ) : isCoordinator ? (
            <div className="flex items-center gap-2.5 text-xs text-slate-400">
              <Mail className="size-4 shrink-0" />
              <span>Email not yet listed</span>
            </div>
          ) : null}
          {member.phone && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <a
                href={`tel:${member.phone.replace(/[^\d+]/g, "")}`}
                className="inline-flex items-center gap-2.5 font-semibold text-[#1e3a5f] hover:text-[#0284c7]"
              >
                <Phone className="size-4 shrink-0 text-[#0284c7]" />
                <span className="tabular-nums">{member.phone}</span>
              </a>
              {phoneDigits && (
                <a
                  href={`https://wa.me/${phoneDigits}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700 hover:bg-emerald-100"
                  aria-label={`Message ${member.fullName} on WhatsApp`}
                >
                  WhatsApp <ArrowUpRight className="size-3.5" />
                </a>
              )}
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
