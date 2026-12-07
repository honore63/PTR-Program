import { useState } from "react";
import {
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  GraduationCap,
  HeartHandshake,
  Laptop,
  MessageCircle,
  PlayCircle,
  School,
  Sparkles,
  UsersRound,
} from "lucide-react";
import { Link } from "wouter";
import { CountUp } from "@/components/ptrp/ContentCards";
import { GlassPanel, PhotoBand, Reveal } from "@/components/ptrp/DesignSystem";
import { PageHero } from "@/components/ptrp/PageHero";
import { PublicImage } from "@/components/ptrp/PublicImage";
import { SectionHeading } from "@/components/ptrp/SectionHeading";
import { impactContent, keyNumbers, programOverview } from "@/data/ptrp";
import { verifiedPublications, verifiedVideos } from "@/data/socialArchive";
import { formatArchiveDate } from "@/components/ptrp/socialHelpers";
import { queryKeys, useApiQuery } from "@/lib/api";

const focusIcons = [GraduationCap, MessageCircle, Laptop, Sparkles];

type ApiImpactRecord = {
  id: number;
  title: string;
  category: string;
  metricValue: string | null;
  metricLabel: string | null;
  description: string;
  period: string | null;
  sourceNote: string | null;
  imageUrl: string | null;
};

export default function ImpactPage() {
  const [videoIdx, setVideoIdx] = useState(0);
  const { data: liveImpacts = [] } = useApiQuery<ApiImpactRecord[]>(queryKeys.publicImpact, "impact");
  const featuredImpactVideos = verifiedVideos.slice(0, 3);
  const currentVideo = featuredImpactVideos[videoIdx] ?? verifiedVideos[0];
  const partnerReports = verifiedPublications.filter((p) => p.sourceUrl);
  return (
    <main>
      <PageHero
        eyebrow="Impact in Education Today"
        title="From Residents to Education Leaders"
        description="On 5 August 2024, 100 Primary Teacher Residents graduated from PTRP. The commissioning ceremony marked the beginning of a sustained journey toward educational excellence across Rwanda."
        meta="Commissioned 5 August 2024 · Kigali"
      >
        <a href="#impact-focus" className="button-primary">
          Explore Impact Focus <ArrowUpRight className="size-4" />
        </a>
        <Link href="/news" className="button-ghost-light">
          Read Programme Stories
        </Link>
      </PageHero>

      {/* Milestone Narrative */}
      <section className="bg-[#f5f9fc] py-20 md:py-28">
        <div className="mx-auto max-w-[1400px] px-5 md:px-8 lg:px-12">
          <div className="grid gap-12 lg:grid-cols-[1.04fr_0.96fr] lg:items-center lg:gap-16">
            <Reveal>
              <SectionHeading eyebrow="The Milestone" title="More than a graduation." />
              {impactContent.paragraphs.map((paragraph) => (
                <p key={paragraph} className="mt-5 text-[1.02rem] leading-[1.85] text-[#475b70]">
                  {paragraph}
                </p>
              ))}
              <div className="mt-8 flex flex-wrap gap-3">
                <Link href="/about" className="button-primary">
                  About the Programme <ArrowUpRight className="size-4" />
                </Link>
                <Link href="/gallery" className="button-secondary">
                  View Commissioning Gallery
                </Link>
              </div>
            </Reveal>

            <Reveal delay={0.1}>
              <div className="overflow-hidden rounded-2xl border border-white/90 bg-white p-2.5 shadow-[0_24px_64px_-16px_rgba(7,25,53,0.16)]">
                <div className="overflow-hidden rounded-xl bg-[#06142e]">
                  <PublicImage
                    src="gallery/gallery-01.jpg"
                    alt="The first PTRP cohort at the commissioning celebration in Kigali"
                    className="aspect-[16/10] w-full object-cover"
                    loading="lazy"
                  />
                </div>
                <div className="mt-2.5 grid grid-cols-3 divide-x divide-slate-200/80 rounded-xl bg-[#f8fbfe] py-4">
                  {keyNumbers.slice(0, 3).map((stat) => (
                    <div key={stat.label} className="px-3 text-center">
                      <p className="font-display tabular-nums text-2xl font-extrabold tracking-tight text-[#0b2347] sm:text-3xl">
                        <CountUp value={stat.value} suffix={stat.suffix} />
                      </p>
                      <p className="mt-1 text-[0.62rem] font-extrabold uppercase leading-4 tracking-wider text-slate-500">
                        {stat.label}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* Image-Backed Focus Areas */}
      <PhotoBand
        id="impact-focus"
        image="storage/ptrp-residents-3.jpg"
        objectPosition="center 35%"
        overlay="teal"
        className="scroll-mt-24 py-20 md:py-28"
      >
        <div className="mx-auto max-w-[1400px] px-5 md:px-8 lg:px-12">
          <SectionHeading
            light
            eyebrow="Impact Focus Areas"
            title="What changed for teachers and learners."
            body="The pilot strengthened pedagogical practice, language fluency, digital literacy, and professional readiness to respond to diverse pupil needs."
          />
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {impactContent.focusAreas.map((area, index) => {
              const Icon = focusIcons[index] ?? Sparkles;
              return (
                <div key={area.title} className="glass-panel-dark glass-card-hover p-6">
                  <span className="flex size-11 items-center justify-center rounded-xl border border-white/18 bg-white/10 text-[#7dd3fc]">
                    <Icon className="size-5" />
                  </span>
                  <h3 className="font-display mt-6 text-lg font-extrabold text-white">{area.title}</h3>
                  <p className="mt-2.5 text-sm leading-6 text-slate-200/85">{area.body}</p>
                </div>
              );
            })}
          </div>
        </div>
      </PhotoBand>

      {/* Verified Impact Milestones from Database */}
      {liveImpacts.length > 0 && (
        <section className="bg-white pt-16 pb-6 md:pt-24">
          <div className="mx-auto max-w-[1400px] px-5 md:px-8 lg:px-12">
            <SectionHeading
              eyebrow="Verified Milestones"
              title="Documented programme achievements."
              body="Official metrics and institutional milestones published by PTR Alumni Network administrators."
            />
            <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {liveImpacts.map((rec) => (
                <GlassPanel key={rec.id} tone="light" hover className="flex flex-col p-6">
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-[#0098d9]/12 px-3 py-1 text-[0.62rem] font-extrabold uppercase tracking-wider text-[#0284c7]">
                      {rec.category}
                    </span>
                    {rec.period && <span className="text-xs font-semibold text-slate-400">{rec.period}</span>}
                  </div>
                  {rec.metricValue && (
                    <p className="font-display mt-4 text-3xl font-extrabold text-[#0b2347]">
                      {rec.metricValue} <span className="text-sm font-semibold text-slate-500">{rec.metricLabel}</span>
                    </p>
                  )}
                  <h3 className="font-display mt-2 text-lg font-extrabold text-[#0b2347]">{rec.title}</h3>
                  <p className="mt-2 flex-1 text-sm leading-relaxed text-[#52677d]">{rec.description}</p>
                  {rec.sourceNote && (
                    <p className="mt-4 border-t border-slate-100 pt-3 text-[11px] font-medium text-slate-400">
                      Source: {rec.sourceNote}
                    </p>
                  )}
                </GlassPanel>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Evidence & Data Integrity */}
      <section className="bg-white py-20 md:py-28">
        <div className="mx-auto max-w-[1400px] px-5 md:px-8 lg:px-12">
          <div className="grid gap-6 lg:grid-cols-2">
            <GlassPanel tone="frost" hover className="p-7 sm:p-9">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <span className="glass-pill-light">Alumni Placement</span>
                  <h2 className="font-display mt-4 text-2xl font-extrabold text-[#0b2347]">
                    {impactContent.whereAlumniWork.title}
                  </h2>
                </div>
                <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-[#0098d9]/12 text-[#0284c7]">
                  <School className="size-6" />
                </span>
              </div>
              <p className="mt-4 text-sm leading-7 text-[#475b70]">{impactContent.whereAlumniWork.body}</p>
              <Link
                href="/alumni"
                className="mt-6 inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#0284c7] hover:text-[#0098d9]"
              >
                Browse Alumni Directory <ArrowUpRight className="size-4" />
              </Link>
            </GlassPanel>

            <div className="rounded-2xl border border-[#0b2347] bg-gradient-to-br from-[#06142e] via-[#0b2347] to-[#113968] p-7 text-white shadow-xl sm:p-9">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <span className="glass-pill">Classroom Evidence</span>
                  <h2 className="font-display mt-4 text-2xl font-extrabold text-white">
                    {impactContent.classroomResults.title}
                  </h2>
                </div>
                <span className="flex size-12 shrink-0 items-center justify-center rounded-xl border border-white/18 bg-white/10 text-[#7dd3fc]">
                  <BarChart3 className="size-6" />
                </span>
              </div>
              <p className="mt-4 text-sm leading-7 text-slate-200/85">{impactContent.classroomResults.body}</p>
              <Link
                href="/contact"
                className="mt-6 inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#7dd3fc] hover:text-white"
              >
                Share Classroom Evidence <ArrowUpRight className="size-4" />
              </Link>
            </div>
          </div>

          <div className="mt-6 flex items-start gap-4 rounded-2xl border border-emerald-200/80 bg-emerald-50/60 p-6">
            <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-700" />
            <div>
              <h3 className="font-display text-sm font-extrabold text-[#0b2347]">Commitment to Data Integrity</h3>
              <p className="mt-1.5 text-sm leading-7 text-[#475b70]">
                The PTR Alumni Network publishes verified programme information only. Where placement or classroom indicators are not yet verified, we state so transparently and invite alumni and partners to submit evidence for administrator review.
              </p>
            </div>
          </div>

          {/* Verified Partner Research & Publications */}
          <div className="mt-14">
            <SectionHeading
              eyebrow="Verified Partner Reporting"
              title="Published impact findings & official records."
              body="Direct documentation published by MINEDUC, Rwanda Basic Education Board (REB), Florida State University Learning Systems Institute, and Isomo Academy."
            />
            <div className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {partnerReports.slice(0, 6).map((report) => (
                <article key={report.slug} className="surface-card glass-card-hover flex flex-col overflow-hidden">
                  <div className="media-frame aspect-[16/10] w-full bg-[#06142e]">
                    <PublicImage src={report.imageUrl} alt={report.title} className="h-full w-full object-cover" loading="lazy" />
                  </div>
                  <div className="flex flex-1 flex-col p-5">
                    <div className="flex items-center justify-between gap-2 text-[0.66rem] font-bold text-slate-500">
                      <span className="rounded-full bg-[#0098d9]/10 px-2.5 py-0.5 font-extrabold uppercase text-[#0284c7]">
                        {report.sourceName}
                      </span>
                      <span>{report.date}</span>
                    </div>
                    <h3 className="font-display mt-3 text-base font-extrabold leading-snug text-[#0b2347]">{report.title}</h3>
                    <p className="mt-2 flex-1 text-xs leading-relaxed text-[#52677d]">{report.excerpt}</p>
                    <a
                      href={report.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-4 inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#0284c7] hover:text-[#0098d9]"
                    >
                      View Verified Source <ArrowUpRight className="size-3.5" />
                    </a>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Alumni Stories */}
      <section className="bg-[#eef5fa] py-20 md:py-28">
        <div className="mx-auto max-w-[1400px] px-5 md:px-8 lg:px-12">
          <SectionHeading
            eyebrow="Alumni Stories"
            title="The human impact of the residency model."
            body="Approved alumni stories highlight real classroom reflections, schools, and districts as graduates consent to share their journeys."
            cta="Share Your Story"
            href="/contact"
          />
          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {impactContent.stories.map((story, index) => (
              <GlassPanel key={index} tone="light" hover className="flex h-full flex-col p-6 sm:p-7">
                <div className="flex items-center justify-between gap-3">
                  <span className="rounded-full bg-[#0098d9]/10 px-3 py-1 text-[0.62rem] font-extrabold uppercase tracking-wider text-[#0284c7]">
                    {story.label}
                  </span>
                  <span className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[0.6rem] font-bold uppercase tracking-wider text-slate-500">
                    Awaiting Profile
                  </span>
                </div>
                <div className="mt-5 flex size-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#e0f2fe] to-[#f0f9ff] text-[#0284c7]">
                  <UsersRound className="size-6" strokeWidth={1.6} />
                </div>
                <h3 className="font-display mt-5 text-lg font-extrabold leading-snug text-[#0b2347]">{story.title}</h3>
                <p className="mt-2.5 flex-1 text-sm leading-6 text-[#52677d]">{story.body}</p>
                <Link
                  href="/contact"
                  className="mt-6 inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#0284c7] hover:text-[#0098d9]"
                >
                  Submit a Story <ArrowUpRight className="size-4" />
                </Link>
              </GlassPanel>
            ))}
          </div>
        </div>
      </section>

      {/* Official Cohort Videos */}
      <section className="bg-white py-20 md:py-24">
        <div className="mx-auto max-w-[1400px] px-5 md:px-8 lg:px-12">
          <div className="grid gap-8 lg:grid-cols-[0.88fr_1.12fr] lg:items-center">
            <GlassPanel tone="frost" className="p-7 sm:p-9">
              <span className="glass-pill-light">Watch Official Coverage</span>
              <p className="mt-3 text-xs font-bold uppercase tracking-wider text-[#0284c7]">
                {currentVideo.channelName} · {formatArchiveDate(currentVideo.publishedAt)}
              </p>
              <h2 className="font-display mt-2 text-2xl font-extrabold tracking-tight text-[#0b2347]">
                {currentVideo.title}
              </h2>
              <p className="mt-3 text-sm leading-7 text-[#475b70]">{currentVideo.description}</p>
              <div className="mt-5 space-y-2">
                {featuredImpactVideos.map((v, i) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setVideoIdx(i)}
                    className={`flex w-full items-center gap-2.5 rounded-xl border px-3 py-2 text-left text-xs font-bold transition ${
                      i === videoIdx
                        ? "border-[#0098d9] bg-[#e0f2fe]/60 text-[#0b2347]"
                        : "border-slate-200 bg-white text-slate-600 hover:border-[#0098d9]/40"
                    }`}
                  >
                    <PlayCircle className="size-4 shrink-0 text-[#0284c7]" />
                    <span className="truncate">{v.title}</span>
                  </button>
                ))}
              </div>
              <div className="mt-6 flex flex-wrap gap-2.5">
                <a href={currentVideo.postUrl} target="_blank" rel="noreferrer" className="button-primary text-xs">
                  Open on YouTube <ArrowUpRight className="size-4" />
                </a>
                <Link href="/videos" className="button-secondary text-xs">
                  All PTRP Videos <PlayCircle className="size-4" />
                </Link>
              </div>
            </GlassPanel>
            <div className="social-video-card">
              <div className="social-video-frame aspect-video w-full">
                <iframe
                  key={currentVideo.embedUrl}
                  src={currentVideo.embedUrl}
                  title={currentVideo.title}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
                  referrerPolicy="strict-origin-when-cross-origin"
                  allowFullScreen
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="cta-band py-16 md:py-20">
        <div className="mx-auto flex max-w-[1400px] flex-col gap-6 px-5 md:flex-row md:items-center md:justify-between md:px-8 lg:px-12">
          <div className="flex items-center gap-4">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-xl border border-white/18 bg-white/10 text-[#7dd3fc]">
              <HeartHandshake className="size-6" />
            </span>
            <div>
              <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-[#7dd3fc]">{programOverview.title}</p>
              <p className="font-display mt-1 text-xl font-extrabold text-white">
                Help us document classroom impact across Rwanda.
              </p>
            </div>
          </div>
          <Link href="/contact" className="button-ghost-light">
            Contact the Network <ArrowUpRight className="size-4" />
          </Link>
        </div>
      </section>
    </main>
  );
}
