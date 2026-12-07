import {
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  Compass,
  GraduationCap,
  HeartHandshake,
  Laptop,
  MapPinned,
  School,
  Sparkles,
  Target,
  UsersRound,
} from "lucide-react";
import { Link } from "wouter";
import { CountUp } from "@/components/ptrp/ContentCards";
import { GlassPanel, PhotoBand, Reveal } from "@/components/ptrp/DesignSystem";
import { PageHero } from "@/components/ptrp/PageHero";
import { PublicImage } from "@/components/ptrp/PublicImage";
import { SectionHeading } from "@/components/ptrp/SectionHeading";
import {
  hostColleges,
  keyNumbers,
  officialPilot,
  partners,
  programOverview,
  visionMission,
} from "@/data/ptrp";

export default function AboutPage() {
  return (
    <main>
      <PageHero
        eyebrow="About the Programme"
        title="A 12-month residency that prepared 100 teachers for Rwanda's classrooms."
        description="The Primary Teacher Residency Program (PTRP) is the programme. The PTR Alumni Network is its official digital community — formed by the resident teachers who completed the pilot and the partners who made it possible."
        meta="100 Residents · 2 Host TTCs · 17 Model Schools"
      >
        <a href="#program" className="button-primary">
          Explore the Programme <ArrowUpRight className="size-4" />
        </a>
        <Link href="/network" className="button-ghost-light">
          Meet the Model Schools
        </Link>
      </PageHero>

      {/* What is PTRP */}
      <section id="program" className="scroll-mt-24 bg-[#f5f9fc] py-20 md:py-28">
        <div className="mx-auto max-w-[1400px] px-5 md:px-8 lg:px-12">
          <div className="grid gap-12 lg:grid-cols-[1.05fr_0.95fr] lg:items-start lg:gap-16">
            <Reveal>
              <SectionHeading eyebrow="What is PTRP?" title="A bridge between teacher training and the classroom." />
              <p className="mt-6 text-[1.02rem] leading-[1.85] text-[#475b70]">{programOverview.whatIs}</p>
              <GlassPanel tone="light" className="mt-7 border-l-4 border-l-[#0098d9] p-6">
                <p className="text-sm font-semibold leading-7 text-[#0b2347]">
                  The pilot was launched to demonstrate the value of investing in teachers — equipping graduates with pedagogical knowledge, practical skills, and classroom confidence to respond to the diverse learning needs of pupils.
                </p>
                <a
                  href={officialPilot.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-3 inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#0284c7] hover:text-[#0098d9]"
                >
                  Official MINEDUC Launch Record (4 October 2023) <ArrowUpRight className="size-3.5" />
                </a>
              </GlassPanel>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link href="/impact" className="button-primary">
                  See Programme Impact <ArrowUpRight className="size-4" />
                </Link>
                <Link href="/gallery" className="button-secondary">
                  View Photo Gallery
                </Link>
              </div>
            </Reveal>

            <Reveal delay={0.1} className="grid grid-cols-2 gap-4 self-start">
              {keyNumbers.map((stat, idx) => (
                <GlassPanel
                  key={stat.label}
                  tone="light"
                  hover
                  className={`p-5 sm:p-6 ${idx === keyNumbers.length - 1 ? "col-span-2 sm:col-span-2" : ""}`}
                >
                  <div className="flex items-center justify-between">
                    <span className="flex size-10 items-center justify-center rounded-xl bg-[#0098d9]/12 text-[#0284c7]">
                      <stat.icon className="size-5" />
                    </span>
                  </div>
                  <p className="font-display tabular-nums mt-5 text-3xl font-extrabold tracking-tight text-[#0b2347] sm:text-4xl">
                    <CountUp value={stat.value} suffix={stat.suffix} />
                  </p>
                  <p className="mt-1.5 text-xs font-extrabold uppercase tracking-wider text-[#0b2347]">{stat.label}</p>
                  <p className="mt-1 text-xs text-slate-500">{stat.detail}</p>
                </GlassPanel>
              ))}
            </Reveal>
          </div>
        </div>
      </section>

      {/* How the Program Worked */}
      <section className="bg-white py-20 md:py-28">
        <div className="mx-auto max-w-[1400px] px-5 md:px-8 lg:px-12">
          <SectionHeading
            eyebrow="Residency Structure"
            title="40% classroom instruction. 60% guided practice."
            body="Residents spent 12 months moving purposefully between structured learning at host colleges and real primary demonstration classrooms with mentors beside them."
          />
          <div className="mt-12 grid gap-6 lg:grid-cols-2">
            {programOverview.howItWorked.map((item, index) => (
              <div key={item.title} className="surface-card glass-card-hover relative overflow-hidden p-7 sm:p-9">
                <span className="font-display tabular-nums pointer-events-none absolute right-6 top-5 text-[4.5rem] font-extrabold leading-none tracking-tighter text-[#0098d9]/10">
                  {index === 0 ? "40" : "60"}%
                </span>
                <span className="relative flex size-12 items-center justify-center rounded-xl bg-[#0098d9]/12 text-[#0284c7]">
                  {index === 0 ? <BookOpen className="size-5" /> : <School className="size-5" />}
                </span>
                <h3 className="font-display relative mt-7 text-2xl font-extrabold tracking-tight text-[#0b2347]">
                  {item.title}
                </h3>
                <p className="relative mt-3 max-w-md text-sm leading-7 text-[#475b70]">{item.body}</p>
                <div className="relative mt-7 h-2.5 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#0098d9] to-[#14b8a6]"
                    style={{ width: index === 0 ? "40%" : "60%" }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* What Residents Learned & Received */}
      <section className="bg-[#eef5fa] py-20 md:py-28">
        <div className="mx-auto max-w-[1400px] px-5 md:px-8 lg:px-12">
          <SectionHeading
            eyebrow="Curriculum & Support"
            title="Practical skills for the realities of Rwandan classrooms."
            body="The residency focused on Competency-Based Curriculum (CBC) delivery, evidence-based pedagogy, English proficiency, and digital literacy."
          />
          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {programOverview.learned.map((item, index) => {
              const icons = [Sparkles, GraduationCap, UsersRound];
              const Icon = icons[index] ?? Sparkles;
              return (
                <GlassPanel key={item.title} tone="light" hover className="p-7">
                  <span className="flex size-12 items-center justify-center rounded-xl bg-[#0098d9]/12 text-[#0284c7]">
                    <Icon className="size-5" />
                  </span>
                  <h3 className="font-display mt-7 text-xl font-extrabold text-[#0b2347]">{item.title}</h3>
                  <p className="mt-3 text-sm leading-7 text-[#475b70]">{item.body}</p>
                </GlassPanel>
              );
            })}
          </div>

          <GlassPanel tone="light" className="mt-10 grid gap-8 p-7 lg:grid-cols-[0.85fr_1.15fr] lg:items-center lg:p-10">
            <div>
              <span className="glass-pill-light">Resident Support</span>
              <h3 className="font-display mt-4 text-2xl font-extrabold text-[#0b2347]">
                Support that made daily practice possible.
              </h3>
              <p className="mt-3 text-sm leading-7 text-[#475b70]">
                The residency combined dedicated mentorship, digital tools, and demonstration school placements so residents could learn by doing.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              {[
                { icon: UsersRound, label: "Mentorship", body: programOverview.received[0] },
                { icon: Laptop, label: "Technology", body: programOverview.received[1] },
                { icon: School, label: "Practice", body: programOverview.received[2] },
              ].map((item) => (
                <div key={item.label} className="rounded-xl border border-slate-200/80 bg-white p-5">
                  <item.icon className="size-5 text-[#0284c7]" />
                  <p className="mt-4 text-[0.66rem] font-extrabold uppercase tracking-[0.12em] text-[#0284c7]">
                    {item.label}
                  </p>
                  <p className="mt-1.5 text-sm font-semibold leading-6 text-[#0b2347]">{item.body}</p>
                </div>
              ))}
            </div>
          </GlassPanel>
        </div>
      </section>

      {/* Host Colleges Photo-Backed Glass Band */}
      <PhotoBand image="storage/ptrp-pilot-launch.jpg" objectPosition="center 40%" overlay="navy" className="py-20 md:py-28">
        <div className="mx-auto max-w-[1400px] px-5 md:px-8 lg:px-12">
          <SectionHeading
            light
            eyebrow="Host Institutions"
            title="Two host colleges. Seventeen model schools."
            body="The 100 resident teachers were hosted equally across two Teacher Training Colleges, paired with guided teaching practice in primary demonstration schools."
            cta="Explore Model Schools"
            href="/network"
          />
          <div className="mt-12 grid gap-6 md:grid-cols-2">
            {hostColleges.map((college) => (
              <div key={college.name} className="glass-panel-dark glass-card-hover p-7 sm:p-9">
                <div className="flex items-start justify-between gap-5">
                  <div>
                    <p className="text-[0.66rem] font-extrabold uppercase tracking-[0.16em] text-[#7dd3fc]">
                      {college.district}
                    </p>
                    <h3 className="font-display mt-2.5 text-2xl font-extrabold text-white">{college.name}</h3>
                  </div>
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-white/18 bg-white/10 text-[#7dd3fc]">
                    <MapPinned className="size-5" />
                  </span>
                </div>
                <p className="mt-4 text-sm leading-7 text-slate-200/85">{college.body}</p>
                <p className="mt-5 border-t border-white/12 pt-4 text-xs font-bold uppercase tracking-wider text-[#7dd3fc]">
                  50 Resident Teachers Hosted
                </p>
              </div>
            ))}
          </div>
        </div>
      </PhotoBand>

      {/* Partners & Timeline */}
      <section className="bg-white py-20 md:py-28">
        <div className="mx-auto max-w-[1400px] px-5 md:px-8 lg:px-12">
          <SectionHeading
            eyebrow="Programme Coalition"
            title="A shared institutional commitment to teacher education."
            body={programOverview.launchedBy}
            cta="Meet Our Partners"
            href="/partners"
          />
          <div className="mt-10 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            {partners.map((partner) => (
              <a
                key={partner.shortName}
                href={partner.url}
                target="_blank"
                rel="noreferrer"
                className="surface-card glass-card-hover group flex min-h-[120px] flex-col items-center justify-center gap-3 p-4 text-center"
              >
                {partner.logo ? (
                  <PublicImage
                    src={partner.logo}
                    alt={`${partner.name} logo`}
                    className="h-10 max-w-[100px] object-contain transition-transform group-hover:scale-105"
                    loading="lazy"
                  />
                ) : (
                  <span className="text-xs font-extrabold text-[#0284c7]">{partner.shortName}</span>
                )}
                <span className="text-xs font-bold text-[#0b2347] group-hover:text-[#0284c7]">{partner.shortName}</span>
              </a>
            ))}
          </div>

          {/* Timeline */}
          <div className="mt-20">
            <SectionHeading
              eyebrow="Programme Timeline"
              title="From pilot launch to a living alumni network."
              body="The pilot launched in October 2023, culminating in the commissioning of 100 resident teachers on 5 August 2024."
            />
            <div className="mt-10 grid gap-5 md:grid-cols-4">
              {programOverview.timeline.map((item, index) => (
                <GlassPanel key={item.title} tone="frost" hover className="relative p-6">
                  <div className="flex items-center gap-3">
                    <span className="tabular-nums flex size-8 items-center justify-center rounded-lg bg-[#0098d9] text-xs font-extrabold text-white">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <span className="text-xs font-extrabold uppercase tracking-wider text-[#0284c7]">{item.date}</span>
                  </div>
                  <h3 className="font-display mt-5 text-lg font-extrabold leading-snug text-[#0b2347]">{item.title}</h3>
                  <p className="mt-2.5 text-sm leading-6 text-[#52677d]">{item.body}</p>
                </GlassPanel>
              ))}
            </div>
            <p className="mt-4 text-xs text-slate-500">
              Note: The exact 2023 cohort start date remains to be confirmed by programme administrators; the official launch record is dated 4 October 2023.
            </p>
          </div>
        </div>
      </section>

      {/* Vision, Mission, Objectives, Values */}
      <section className="bg-[#f5f9fc] py-20 md:py-28">
        <div className="mx-auto max-w-[1400px] px-5 md:px-8 lg:px-12">
          <SectionHeading eyebrow="Identity & Values" title="What the PTR Alumni Network stands for." />
          <div className="mt-10 grid gap-6 lg:grid-cols-2">
            <GlassPanel tone="light" className="p-7 sm:p-9">
              <span className="flex size-12 items-center justify-center rounded-xl bg-[#0098d9]/12 text-[#0284c7]">
                <Compass className="size-5" />
              </span>
              <h3 className="font-display mt-6 text-2xl font-extrabold text-[#0b2347]">Our Vision</h3>
              <p className="mt-3 text-base leading-relaxed text-[#475b70]">{visionMission.vision}</p>
            </GlassPanel>
            <div className="rounded-2xl border border-[#0b2347] bg-gradient-to-br from-[#06142e] via-[#0b2347] to-[#113968] p-7 text-white shadow-xl sm:p-9">
              <span className="flex size-12 items-center justify-center rounded-xl border border-white/18 bg-white/10 text-[#7dd3fc]">
                <Target className="size-5" />
              </span>
              <h3 className="font-display mt-6 text-2xl font-extrabold text-white">Our Mission</h3>
              <p className="mt-3 text-base leading-relaxed text-slate-200/90">{visionMission.mission}</p>
            </div>
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-[1.12fr_0.88fr]">
            <div className="surface-card p-7 sm:p-9">
              <p className="eyebrow text-[#0284c7]">
                <span className="eyebrow-dot" /> Network Objectives
              </p>
              <ul className="mt-6 grid gap-4 sm:grid-cols-2">
                {visionMission.objectives.map((objective, index) => (
                  <li key={objective} className="flex items-start gap-3 text-sm leading-6 text-[#475b70]">
                    <span className="tabular-nums flex size-6 shrink-0 items-center justify-center rounded-md bg-[#0098d9]/12 text-xs font-extrabold text-[#0284c7]">
                      {index + 1}
                    </span>
                    {objective}
                  </li>
                ))}
              </ul>
            </div>
            <div className="surface-card flex flex-col justify-between p-7 sm:p-9">
              <div>
                <p className="eyebrow text-[#0284c7]">
                  <span className="eyebrow-dot" /> Core Values
                </p>
                <div className="mt-5 flex flex-wrap gap-2">
                  {visionMission.values.map((value) => (
                    <span
                      key={value.title}
                      title={value.body}
                      className="rounded-xl border border-slate-200 bg-[#f8fbfe] px-3.5 py-2 text-xs font-bold text-[#0b2347]"
                    >
                      {value.title}
                    </span>
                  ))}
                </div>
              </div>
              <div className="mt-7 border-t border-slate-200/80 pt-5">
                <p className="text-[0.65rem] font-extrabold uppercase tracking-[0.14em] text-slate-400">Our Motto</p>
                <p className="font-display mt-1.5 text-xl font-extrabold text-[#0b2347]">{visionMission.motto}</p>
              </div>
            </div>
          </div>

          <GlassPanel tone="light" className="mt-8 flex flex-wrap items-center justify-between gap-5 p-6 sm:p-7">
            <div className="flex items-center gap-4">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-[#0098d9]/12 text-[#0284c7]">
                <HeartHandshake className="size-6" />
              </span>
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#0284c7]">From Programme to Network</p>
                <p className="font-display mt-0.5 text-base font-extrabold text-[#0b2347]">
                  PTR Alumni Network is the official digital community of PTRP.
                </p>
              </div>
            </div>
            <Link href="/contact" className="button-primary">
              Join the Network <ArrowUpRight className="size-4" />
            </Link>
          </GlassPanel>
        </div>
      </section>

      <section className="cta-band py-16 md:py-20">
        <div className="mx-auto flex max-w-[1400px] flex-col gap-6 px-5 md:flex-row md:items-center md:justify-between md:px-8 lg:px-12">
          <div className="flex items-center gap-4">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-xl border border-white/18 bg-white/10 text-[#7dd3fc]">
              <CalendarDays className="size-6" />
            </span>
            <div>
              <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-[#7dd3fc]">5 August 2024</p>
              <p className="font-display mt-1 text-xl font-extrabold text-white">
                100 residents commissioned. A lifelong network begins.
              </p>
            </div>
          </div>
          <Link href="/gallery" className="button-ghost-light">
            See the Journey <ArrowUpRight className="size-4" />
          </Link>
        </div>
      </section>
    </main>
  );
}
