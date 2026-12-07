import { useState } from "react";
import { Link, useRoute } from "wouter";
import {
  ArrowLeft,
  ArrowUpRight,
  Building2,
  ExternalLink,
  Link as LinkIcon,
  Mail,
  Phone,
  ShieldCheck,
  Sparkles,
  UsersRound,
} from "lucide-react";
import { toast } from "sonner";
import { GlassPanel } from "@/components/ptrp/DesignSystem";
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

export default function ResidentTeacherDetail() {
  const [, params] = useRoute("/resident-teacher/:id");
  const profileId = params?.id;
  const teacherId = Number(profileId);
  const [isSharing, setIsSharing] = useState(false);

  const { data: apiTeacher, isLoading, error } = useApiQuery<ResidentTeacher>(
    ["api", "resident-teacher", String(teacherId)],
    Number.isInteger(teacherId) && teacherId > 0 ? `resident-teachers/${teacherId}` : "",
  );
  const isBundledProfile = profileId === featuredHonoreProfileSlug;
  const teacher = isBundledProfile ? featuredHonoreTuyishime : apiTeacher;

  if (!isBundledProfile && isLoading) {
    return (
      <main className="flex min-h-[70vh] items-center justify-center bg-[#f5f9fc]">
        <div className="text-center">
          <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-2xl bg-[#0098d9]/12 text-[#0284c7]">
            <UsersRound className="size-6 animate-pulse" />
          </div>
          <p className="text-sm font-medium text-slate-600">Loading resident teacher profile…</p>
        </div>
      </main>
    );
  }

  if (error || !teacher) {
    return (
      <main className="flex min-h-[70vh] items-center justify-center bg-[#f5f9fc] px-6 py-20">
        <GlassPanel tone="light" className="max-w-md p-8 text-center">
          <ShieldCheck className="mx-auto size-12 text-slate-400" />
          <h2 className="font-display mt-4 text-2xl font-extrabold text-[#0b2347]">Profile not found</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            The resident teacher profile you are looking for does not exist or is awaiting administrator publication.
          </p>
          <Link href="/residents" className="button-primary mt-6">
            <ArrowLeft className="size-4" /> Browse Resident Directory
          </Link>
        </GlassPanel>
      </main>
    );
  }

  const statusInfo =
    residentTeacherStatusLabels[teacher.status as keyof typeof residentTeacherStatusLabels] || teacher.status;
  const statusColor =
    residentTeacherStatusColors[teacher.status as keyof typeof residentTeacherStatusColors] || "bg-slate-100 text-slate-700";
  const photoUrl = residentTeacherPhotoUrl(teacher.photoUrl);

  const shareProfile = () => {
    setIsSharing(true);
    if (navigator.share) {
      navigator
        .share({
          title: `${teacher.fullName} — PTR Alumni Network`,
          text: `${teacher.fullName} is a resident teacher at ${teacher.modelSchool}.`,
          url: window.location.href,
        })
        .finally(() => setIsSharing(false));
    } else {
      navigator.clipboard.writeText(window.location.href).then(() => {
        setIsSharing(false);
        toast.success("Profile link copied to clipboard.");
      });
    }
  };

  return (
    <main className="bg-[#f5f9fc]">
      <PageHero
        eyebrow="Resident Teachers Directory"
        title={`${teacher.fullName} — Resident Teacher`}
        description={
          teacher.bio || `${teacher.modelSchool ?? "PTRP Model School"} · Verified Resident Teacher profile.`
        }
        imageCredit={isBundledProfile ? "Photo provided by Honore Tuyishime" : "Photo: MINEDUC · PTR Alumni Network"}
      >
        <Link href="/residents" className="button-ghost-light">
          <ArrowLeft className="size-4" /> Back to Directory
        </Link>
        <button type="button" onClick={shareProfile} disabled={isSharing} className="button-primary">
          <ExternalLink className="size-4" /> {isSharing ? "Sharing…" : "Share Profile"}
        </button>
      </PageHero>

      <div className="mx-auto max-w-[1400px] px-5 py-14 md:px-8 md:py-20 lg:px-12">
        <article className="grid gap-10 lg:grid-cols-[0.55fr_1fr] lg:items-start">
          {/* Portrait & Contact Column */}
          <div className="space-y-5">
            <div className="surface-card relative overflow-hidden p-3">
              {photoUrl ? (
                <PublicImage
                  src={photoUrl}
                  alt={`${teacher.fullName} — Professional portrait`}
                  className="aspect-[3/4] max-h-[560px] w-full rounded-xl bg-gradient-to-b from-[#eef5fa] to-white object-contain"
                  loading="eager"
                />
              ) : (
                <div className="flex aspect-[3/4] max-h-[560px] w-full items-center justify-center rounded-xl bg-[#eef5fa] text-[#0284c7]">
                  <UsersRound className="size-16" strokeWidth={1.4} />
                </div>
              )}
              {teacher.isFeatured && (
                <span className="absolute left-6 top-6 inline-flex items-center gap-1.5 rounded-full bg-[#0b2347]/85 px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-[#7dd3fc] backdrop-blur-md">
                  <Sparkles className="size-3.5" /> Featured Educator
                </span>
              )}
            </div>

            <div className="grid gap-3">
              {teacher.email && (
                <a
                  href={`mailto:${teacher.email}`}
                  className="surface-card glass-card-hover flex items-center gap-3.5 px-4 py-3.5"
                >
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#0098d9]/12 text-[#0284c7]">
                    <Mail className="size-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[0.62rem] font-extrabold uppercase tracking-wider text-slate-400">Email</p>
                    <p className="truncate text-sm font-bold text-[#0b2347]">{teacher.email}</p>
                  </div>
                </a>
              )}
              {teacher.phone && (
                <a
                  href={`tel:${teacher.phone}`}
                  className="surface-card glass-card-hover flex items-center gap-3.5 px-4 py-3.5"
                >
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#0098d9]/12 text-[#0284c7]">
                    <Phone className="size-4" />
                  </span>
                  <div>
                    <p className="text-[0.62rem] font-extrabold uppercase tracking-wider text-slate-400">Phone</p>
                    <p className="tabular-nums text-sm font-bold text-[#0b2347]">{teacher.phone}</p>
                  </div>
                </a>
              )}
              {teacher.modelSchool && (
                <div className="surface-card flex items-center gap-3.5 px-4 py-3.5">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#0098d9]/12 text-[#0284c7]">
                    <Building2 className="size-4" />
                  </span>
                  <div>
                    <p className="text-[0.62rem] font-extrabold uppercase tracking-wider text-slate-400">Model School</p>
                    <p className="text-sm font-bold text-[#0b2347]">{teacher.modelSchool}</p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Details Column */}
          <div className="space-y-8">
            <GlassPanel tone="light" className="p-7 sm:p-9">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className={`${statusColor} inline-flex items-center rounded-full px-3 py-1 text-xs font-extrabold uppercase tracking-wider`}>
                  {statusInfo}
                </span>
                {teacher.isFeatured && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#0098d9]/12 px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-[#0284c7]">
                    Featured Profile
                  </span>
                )}
              </div>

              <h1 className="font-display mt-4 text-3xl font-extrabold tracking-tight text-[#0b2347] sm:text-4xl">
                {teacher.fullName}
              </h1>
              <p className="mt-2 text-sm font-bold uppercase tracking-wider text-[#0284c7]">
                {teacher.position || "Resident Teacher"}
              </p>

              {teacher.bestPractice && (
                <div className="mt-5 inline-flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50/80 px-4 py-2 text-xs font-extrabold uppercase tracking-wider text-teal-800">
                  Best Practice Domain: {teacher.bestPractice}
                </div>
              )}

              {teacher.bio && (
                <div className="mt-7 border-t border-slate-200/80 pt-6">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-[#0284c7]">Professional Biography</p>
                  <p className="mt-2.5 text-base leading-relaxed text-[#475b70]">{teacher.bio}</p>
                </div>
              )}

              {teacher.contributions && (
                <div className="mt-7 border-t border-slate-200/80 pt-6">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-[#0284c7]">
                    Programme Contributions &amp; Achievements
                  </p>
                  <p className="mt-2.5 text-base leading-relaxed text-[#475b70]">{teacher.contributions}</p>
                </div>
              )}

              <div className="mt-7 grid gap-6 border-t border-slate-200/80 pt-6 sm:grid-cols-2">
                {teacher.subjects && (
                  <div>
                    <p className="mb-2.5 text-xs font-extrabold uppercase tracking-wider text-slate-500">
                      Subjects &amp; Specialization
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {teacher.subjects
                        .split(/[;,]\s*/)
                        .filter(Boolean)
                        .map((subj) => (
                          <span
                            key={subj}
                            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#0b2347]"
                          >
                            {subj.trim()}
                          </span>
                        ))}
                    </div>
                  </div>
                )}

                {teacher.skills && (
                  <div>
                    <p className="mb-2.5 text-xs font-extrabold uppercase tracking-wider text-slate-500">
                      Skills &amp; Interests
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {teacher.skills
                        .split(/[;,]\s*/)
                        .filter(Boolean)
                        .map((skill) => (
                          <span
                            key={skill}
                            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#0b2347]"
                          >
                            {skill.trim()}
                          </span>
                        ))}
                    </div>
                  </div>
                )}
              </div>

              {teacher.submittedAt && (
                <p className="mt-6 text-xs font-semibold text-slate-400">
                  Profile submitted {new Date(teacher.submittedAt).toLocaleDateString()}
                </p>
              )}
            </GlassPanel>

            {teacher.bestPractices && teacher.bestPractices.length > 0 && (
              <section>
                <SectionHeading eyebrow="Best Practices" title="Areas of classroom excellence." />
                <div className="mt-6 grid gap-5 sm:grid-cols-2">
                  {teacher.bestPractices.map((bp) => (
                    <GlassPanel key={bp.id} tone="light" hover className="p-6">
                      <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-[0.62rem] font-extrabold uppercase tracking-wider text-teal-700">
                        {bp.category}
                      </span>
                      <h4 className="font-display mt-3 text-lg font-extrabold text-[#0b2347]">{bp.title}</h4>
                      <p className="mt-2.5 text-sm leading-6 text-[#52677d]">{bp.description}</p>
                      {bp.mediaUrl && (
                        <div className="mt-4">
                          {bp.mediaType === "image" ? (
                            <PublicImage
                              src={bp.mediaUrl}
                              alt={bp.title}
                              className="h-36 w-full rounded-xl object-cover"
                              loading="lazy"
                            />
                          ) : (
                            bp.mediaType && (
                              <a
                                href={bp.mediaUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="button-secondary mt-2 w-full justify-start text-xs"
                              >
                                <LinkIcon className="size-4" /> {bp.mediaType.toUpperCase()} Resource <ArrowUpRight className="ml-auto size-3.5" />
                              </a>
                            )
                          )}
                        </div>
                      )}
                    </GlassPanel>
                  ))}
                </div>
              </section>
            )}
          </div>
        </article>
      </div>
    </main>
  );
}
