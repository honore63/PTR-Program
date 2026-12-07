import { ArrowUpRight, Globe2, Handshake, HeartHandshake, Landmark, Mail, School, Sparkles, UsersRound } from "lucide-react";
import { Link } from "wouter";
import { GlassPanel, PhotoBand } from "@/components/ptrp/DesignSystem";
import { PageHero } from "@/components/ptrp/PageHero";
import { PublicImage } from "@/components/ptrp/PublicImage";
import { SectionHeading } from "@/components/ptrp/SectionHeading";
import { queryKeys, useApiQuery } from "@/lib/api";
import { brand, partners as staticPartners } from "@/data/ptrp";

const initials = (shortName: string) => shortName.replace(/[^A-Za-z0-9]/g, "").slice(0, 4).toUpperCase();

type ApiPartner = {
  id: number;
  name: string;
  shortName: string;
  role: string;
  description: string | null;
  logoUrl: string | null;
  websiteUrl: string | null;
};

export default function PartnersPage() {
  const { data: apiPartners } = useApiQuery<ApiPartner[]>(queryKeys.publicPartners, "partners");
  const partners = Array.isArray(apiPartners) && apiPartners.length > 0
    ? apiPartners.map((p) => ({
        name: p.name,
        shortName: p.shortName,
        role: p.role,
        body: p.description || "",
        url: p.websiteUrl || "#",
        logo: p.logoUrl || "",
      }))
    : staticPartners;

  return (
    <main>
      <PageHero
        eyebrow="Programme Partners"
        title="Together, We Make Teachers Matter."
        description="PTRP was made possible by a collaborative partnership of government ministries, national education boards, universities, and implementing organizations united around quality primary education in Rwanda."
        meta={`${partners.length} Official Programme Partners`}
        icon={Handshake}
      >
        <a href="#partners" className="button-primary">
          Meet Our Partners <ArrowUpRight className="size-4" />
        </a>
        <a href="#partner-with-us" className="button-ghost-light">
          Partner With Us
        </a>
      </PageHero>

      <section id="partners" className="scroll-mt-24 bg-[#f5f9fc] py-20 md:py-28">
        <div className="mx-auto max-w-[1400px] px-5 md:px-8 lg:px-12">
          <SectionHeading
            eyebrow="Official Coalition"
            title="A shared commitment to teacher education."
            body="The pilot brought together national leadership, academic research, and implementation expertise to prepare 100 resident teachers for Rwanda's primary schools."
          />

          <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {partners.map((partner) => (
              <article key={partner.shortName} className="surface-card glass-card-hover group flex h-full flex-col p-7">
                <div className="flex items-start justify-between gap-4">
                  <span className="flex size-16 shrink-0 items-center justify-center rounded-2xl border border-slate-200/80 bg-white p-2.5 shadow-xs">
                    {partner.logo ? (
                      <PublicImage
                        src={partner.logo}
                        alt={`${partner.name} logo`}
                        className="h-11 w-12 object-contain transition-transform duration-300 group-hover:scale-105"
                        loading="lazy"
                      />
                    ) : (
                      <span className="text-xs font-extrabold tracking-wider text-[#0284c7]">
                        {initials(partner.shortName)}
                      </span>
                    )}
                  </span>
                  <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[0.6rem] font-extrabold uppercase tracking-wider text-slate-600">
                    {partner.shortName}
                  </span>
                </div>
                <p className="mt-6 text-xs font-extrabold uppercase tracking-wider text-[#0284c7]">{partner.role}</p>
                <h2 className="font-display mt-2 text-xl font-extrabold leading-snug text-[#0b2347] group-hover:text-[#0284c7]">
                  {partner.name}
                </h2>
                <p className="mt-3 flex-1 text-sm leading-relaxed text-[#52677d]">{partner.body}</p>
                <div className="mt-6 border-t border-slate-100 pt-4">
                  <a
                    href={partner.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#0284c7] hover:text-[#0098d9]"
                  >
                    Visit Official Website <ArrowUpRight className="size-4" />
                    <span className="sr-only">(opens in a new tab)</span>
                  </a>
                </div>
              </article>
            ))}
          </div>

          <p className="mt-6 text-xs text-slate-500">
            Partner names, links, and logos are presented from official programme launch records. Institutional descriptions and emblems are maintained respectfully as provided.
          </p>
        </div>
      </section>

      <PhotoBand image="storage/ptrp-pilot-launch.jpg" objectPosition="center 40%" overlay="navy" className="py-20 md:py-28">
        <div className="mx-auto max-w-[1400px] px-5 md:px-8 lg:px-12">
          <SectionHeading
            light
            eyebrow="Collaborative Model"
            title="No single institution prepares a teacher alone."
            body="Teacher residencies thrive when national policy, teacher training colleges, demonstration schools, universities, and funders align around learner success."
          />
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                icon: Landmark,
                title: "National Leadership",
                body: "MINEDUC and REB establish policy direction, curriculum alignment, and quality standards.",
              },
              {
                icon: School,
                title: "School Practice",
                body: "17 model schools open primary classrooms so residents learn by teaching alongside mentors.",
              },
              {
                icon: Globe2,
                title: "Academic Expertise",
                body: "University partners contribute research, pedagogical tools, and classroom observation evidence.",
              },
              {
                icon: UsersRound,
                title: "Field Implementation",
                body: "Implementing partners coordinate coaching, mentorship, and day-to-day programme delivery.",
              },
            ].map((item) => (
              <div key={item.title} className="glass-panel-dark glass-card-hover p-6">
                <span className="flex size-11 items-center justify-center rounded-xl border border-white/18 bg-white/10 text-[#7dd3fc]">
                  <item.icon className="size-5" />
                </span>
                <h3 className="font-display mt-6 text-lg font-extrabold text-white">{item.title}</h3>
                <p className="mt-2.5 text-sm leading-6 text-slate-200/85">{item.body}</p>
              </div>
            ))}
          </div>
        </div>
      </PhotoBand>

      <section id="partner-with-us" className="scroll-mt-24 bg-white py-20 md:py-28">
        <div className="mx-auto max-w-[1400px] px-5 md:px-8 lg:px-12">
          <div className="grid gap-12 lg:grid-cols-2 lg:items-start lg:gap-16">
            <div>
              <SectionHeading eyebrow="Partner With Us" title="Support the next chapter of the network." />
              <p className="mt-5 text-[1.02rem] leading-[1.85] text-[#475b70]">
                The PTR Alumni Network welcomes institutional collaborations that strengthen continuous teacher development, document classroom impact, and connect graduates nationwide.
              </p>
              <div className="mt-8 space-y-4">
                {[
                  {
                    icon: HeartHandshake,
                    title: "Programme & Alumni Support",
                    body: "Support regional alumni learning circles, professional workshops, or classroom teaching kits.",
                  },
                  {
                    icon: School,
                    title: "School & District Collaboration",
                    body: "Open primary classrooms for peer learning visits and mentor exchanges.",
                  },
                  {
                    icon: Sparkles,
                    title: "Research & Knowledge Sharing",
                    body: "Collaborate on classroom observation studies, CBC toolkits, and evidence briefs.",
                  },
                ].map((item) => (
                  <GlassPanel key={item.title} tone="frost" className="flex items-start gap-4 p-5">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#0098d9]/12 text-[#0284c7]">
                      <item.icon className="size-5" />
                    </span>
                    <div>
                      <h3 className="font-display text-sm font-extrabold text-[#0b2347]">{item.title}</h3>
                      <p className="mt-1 text-sm leading-6 text-[#52677d]">{item.body}</p>
                    </div>
                  </GlassPanel>
                ))}
              </div>
            </div>

            <GlassPanel tone="light" className="p-7 sm:p-9">
              <span className="glass-pill-light">Start a Conversation</span>
              <h2 className="font-display mt-4 text-2xl font-extrabold text-[#0b2347]">
                Tell us how your institution would like to collaborate.
              </h2>
              <p className="mt-3 text-sm leading-7 text-[#475b70]">
                Share a brief introduction to your organization and proposed partnership focus. Our administration responds through the confirmed network email channel.
              </p>
              <div className="mt-6 rounded-xl border border-slate-200/80 bg-white p-4">
                <p className="text-[0.62rem] font-extrabold uppercase tracking-wider text-slate-400">Official Email</p>
                <a
                  href="mailto:info@ptr.rw?subject=Partnership%20with%20PTR%20Alumni%20Network"
                  className="mt-1.5 inline-flex items-center gap-2 font-display text-lg font-extrabold text-[#0284c7] hover:underline"
                >
                  <Mail className="size-4" /> info@ptr.rw
                </a>
              </div>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link href="/contact" className="button-primary">
                  Contact the Network <ArrowUpRight className="size-4" />
                </Link>
                <Link href="/about" className="button-secondary">
                  About PTRP
                </Link>
              </div>
              <p className="mt-6 text-xs font-semibold text-slate-400">
                {brand.name} · {brand.tagline}
              </p>
            </GlassPanel>
          </div>
        </div>
      </section>

      <section className="cta-band py-16 md:py-20">
        <div className="mx-auto flex max-w-[1400px] flex-col gap-6 px-5 md:flex-row md:items-center md:justify-between md:px-8 lg:px-12">
          <div className="flex items-center gap-4">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-xl border border-white/18 bg-white/10 text-[#7dd3fc]">
              <Handshake className="size-6" />
            </span>
            <div>
              <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-[#7dd3fc]">Invest in Teachers</p>
              <p className="font-display mt-1 text-xl font-extrabold text-white">
                Strong institutional partnerships build strong primary classrooms.
              </p>
            </div>
          </div>
          <Link href="/contact" className="button-ghost-light">
            Get in Touch <ArrowUpRight className="size-4" />
          </Link>
        </div>
      </section>
    </main>
  );
}
