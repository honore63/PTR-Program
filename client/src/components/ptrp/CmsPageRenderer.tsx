import { Link } from "wouter";
import { ArrowUpRight, FileText } from "lucide-react";
import { PublicImage } from "./PublicImage";
import { PageHero } from "./PageHero";
import { GlassPanel } from "./DesignSystem";

export type CmsPageSection = {
  type: "text" | "image" | "cards" | "callout";
  title?: string;
  body?: string;
  imageUrl?: string;
  imageAlt?: string;
  items?: Array<{ title: string; body?: string; imageUrl?: string; href?: string }>;
  buttonLabel?: string;
  buttonHref?: string;
};

export type CmsPageLayout = {
  eyebrow?: string;
  heroImage?: string;
  heroImageAlt?: string;
  sections: CmsPageSection[];
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isOptionalText(value: unknown, maxLength: number) {
  return value === undefined || (typeof value === "string" && value.length <= maxLength);
}

function isSafeHref(href: string) {
  if (href.startsWith("/") && !href.startsWith("//")) return true;
  try {
    const url = new URL(href);
    return (url.protocol === "http:" || url.protocol === "https:") && !url.username && !url.password;
  } catch {
    return false;
  }
}

function isOptionalSafeHref(value: unknown) {
  return value === undefined || (typeof value === "string" && value.length <= 2000 && (value === "" || isSafeHref(value)));
}

function isCmsPageLayout(value: unknown): value is CmsPageLayout {
  if (!isRecord(value) || !Array.isArray(value.sections) || value.sections.length > 100) return false;
  if (
    !isOptionalText(value.eyebrow, 120)
    || !isOptionalText(value.heroImageAlt, 255)
    || !isOptionalText(value.heroImage, 2000)
    || !isOptionalSafeHref(value.heroImage)
  ) return false;

  for (const section of value.sections) {
    if (!isRecord(section) || !["text", "image", "cards", "callout"].includes(String(section.type))) return false;
    if (
      !isOptionalText(section.title, 255)
      || !isOptionalText(section.body, 20000)
      || !isOptionalText(section.imageAlt, 255)
      || !isOptionalText(section.buttonLabel, 120)
      || !isOptionalText(section.imageUrl, 2000)
      || !isOptionalSafeHref(section.imageUrl)
      || !isOptionalSafeHref(section.buttonHref)
    ) return false;

    if (section.items !== undefined) {
      if (!Array.isArray(section.items) || section.items.length > 30) return false;
      for (const item of section.items) {
        if (!isRecord(item) || typeof item.title !== "string" || !item.title.trim() || item.title.length > 255) return false;
        if (
          !isOptionalText(item.body, 10000)
          || !isOptionalText(item.imageUrl, 2000)
          || !isOptionalSafeHref(item.imageUrl)
          || !isOptionalSafeHref(item.href)
        ) return false;
      }
    }
  }
  return true;
}

export function parseCmsPageLayout(body: string): CmsPageLayout | null {
  try {
    const parsed: unknown = JSON.parse(body);
    return isCmsPageLayout(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function CmsLink({ href, children, className }: { href: string; children: React.ReactNode; className: string }) {
  if (!isSafeHref(href)) return null;
  if (/^https?:\/\//i.test(href)) {
    return <a href={href} className={className} target="_blank" rel="noreferrer">{children}</a>;
  }
  return <Link href={href} className={className}>{children}</Link>;
}

export function CmsPageRenderer({ title, summary, layout }: { title: string; summary: string; layout: CmsPageLayout }) {
  return (
    <main>
      <PageHero
        eyebrow={layout.eyebrow || "Website"}
        title={title}
        description={summary}
        icon={FileText}
        image={layout.heroImage}
        imageAlt={layout.heroImageAlt || ""}
      />
      {layout.sections.map((section, index) => (
        <section key={`${section.type}-${index}`} className={`${index % 2 ? "bg-[#eef5fa]" : "bg-[#f7fafd]"} py-14 md:py-20`}>
          <div className="mx-auto max-w-[1280px] px-5 md:px-8 lg:px-10">
            {section.title && (
              <h2 className="font-display text-2xl font-extrabold tracking-[-0.03em] text-[#0b2347] md:text-3xl">
                {section.title}
              </h2>
            )}
            {section.type === "text" && section.body && (
              <GlassPanel tone="light" className="mt-5 max-w-4xl p-6 sm:p-8">
                <div className="space-y-4 text-[0.98rem] leading-8 text-[#475b70]">
                  {section.body.split(/\n{2,}/).map((paragraph, paragraphIndex) => (
                    <p key={paragraphIndex}>{paragraph}</p>
                  ))}
                </div>
              </GlassPanel>
            )}
            {section.type === "image" && section.imageUrl && (
              <figure className="mt-6 max-w-4xl overflow-hidden rounded-2xl border border-white/80 bg-white p-2 shadow-[0_20px_50px_-14px_rgba(7,25,53,0.12)]">
                <PublicImage src={section.imageUrl} alt={section.imageAlt || section.title || ""} className="max-h-[560px] w-full rounded-xl object-cover" loading="lazy" />
                {section.body && <figcaption className="px-3 py-2.5 text-sm text-slate-600">{section.body}</figcaption>}
              </figure>
            )}
            {section.type === "cards" && section.items && (
              <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {section.items.map((item, itemIndex) => (
                  <GlassPanel key={`${item.title}-${itemIndex}`} tone="light" hover className="overflow-hidden">
                    {item.imageUrl && (
                      <div className="overflow-hidden">
                        <PublicImage src={item.imageUrl} alt="" className="aspect-[16/9] w-full object-cover transition-transform duration-500 hover:scale-105" loading="lazy" />
                      </div>
                    )}
                    <div className="p-6">
                      <h3 className="font-display text-lg font-extrabold text-[#0b2347]">{item.title}</h3>
                      {item.body && <p className="mt-2.5 text-sm leading-relaxed text-[#52677d]">{item.body}</p>}
                      {item.href && (
                        <CmsLink href={item.href} className="mt-5 inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#0284c7] hover:text-[#0098d9]">
                          Learn more <ArrowUpRight className="size-4" />
                        </CmsLink>
                      )}
                    </div>
                  </GlassPanel>
                ))}
              </div>
            )}
            {section.type === "callout" && (
              <div className="mt-6 rounded-2xl border border-white/15 bg-gradient-to-br from-[#06142e] via-[#0b2347] to-[#0e3963] p-7 text-white shadow-[0_24px_60px_-14px_rgba(7,25,53,0.3)] md:p-10">
                {section.body && <p className="max-w-3xl text-base leading-relaxed text-slate-200/90">{section.body}</p>}
                {section.buttonLabel && section.buttonHref && (
                  <CmsLink href={section.buttonHref} className="button-primary mt-6">
                    {section.buttonLabel}
                    <ArrowUpRight className="size-4" />
                  </CmsLink>
                )}
              </div>
            )}
          </div>
        </section>
      ))}
    </main>
  );
}
