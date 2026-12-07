import { useState } from "react";
import {
  ArrowUpRight,
  AtSign,
  Facebook,
  Globe2,
  Instagram,
  Linkedin,
  Mail,
  MapPinned,
  Music2,
  Phone,
  Send,
  ShieldCheck,
  Youtube,
} from "lucide-react";
import { Link } from "wouter";
import { brand, copy, languageOptions, socialLinks, type Language } from "@/data/ptrp";
import { BrandMark } from "./BrandMark";
import { toast } from "sonner";
import { queryKeys, useApiQuery } from "@/lib/api";

const footerQuickLinks = [
  { label: "Home", href: "/" },
  { label: "About the Program", href: "/about" },
  { label: "Program Impact", href: "/impact" },
  { label: "Model Schools", href: "/network" },
  { label: "News & Activities", href: "/news" },
  { label: "Photo & Video Gallery", href: "/gallery" },
  { label: "Alumni Directory", href: "/alumni" },
  { label: "Resident Teachers", href: "/residents" },
  { label: "Program Team", href: "/team" },
  { label: "Teaching Resources", href: "/resources" },
  { label: "Partners", href: "/partners" },
  { label: "Join & Contact", href: "/contact" },
];

const socialIcons: Record<
  string,
  typeof AtSign | typeof Facebook | typeof Instagram | typeof Linkedin | typeof Music2 | typeof Send | typeof Youtube
> = {
  youtube: Youtube,
  tiktok: Music2,
  instagram: Instagram,
  facebook: Facebook,
  threads: Send,
  linkedin: Linkedin,
  x: AtSign,
};

const currentYear = new Date().getFullYear();

type SiteFooterProps = {
  language: Language;
  onLanguageChange?: (language: Language) => void;
  settings: Record<string, string>;
};

export function SiteFooter({ language, onLanguageChange, settings }: SiteFooterProps) {
  const t = copy[language];
  const { data: managedNavigation } = useApiQuery<
    Array<{ id: number; label: string; href: string; parentId: number | null }>
  >(queryKeys.publicNavigation, "navigation");
  const [newsletterEmail, setNewsletterEmail] = useState("");
  const [newsletterStatus, setNewsletterStatus] = useState<"idle" | "submitting" | "success" | "error">("idle");

  const quickLinks = managedNavigation?.length
    ? managedNavigation.filter((item) => item.parentId === null)
    : footerQuickLinks;
  const managedSocialLinks = socialLinks.map((item) => ({
    ...item,
    href: settings[`social.${item.key}`] || item.href,
  }));

  const handleNewsletterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsletterEmail.trim()) {
      setNewsletterStatus("error");
      toast.error("Please enter a valid email address.");
      return;
    }
    setNewsletterStatus("submitting");
    setTimeout(() => {
      setNewsletterStatus("success");
      setNewsletterEmail("");
      toast.success("Thank you for subscribing to PTR Alumni Network updates.");
    }, 500);
  };

  return (
    <footer className="site-footer relative overflow-hidden text-white">
      <div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_15%_0%,rgba(0,152,217,0.16),transparent_42%),radial-gradient(circle_at_85%_100%,rgba(20,184,166,0.12),transparent_40%)]"
        aria-hidden="true"
      />
      <div className="relative mx-auto max-w-[1400px] px-5 py-16 md:px-8 md:py-20 lg:px-12">
        <div className="grid gap-12 lg:grid-cols-[1.15fr_1fr_0.95fr_1.15fr] lg:gap-10">
          {/* Column 1: Brand & Identity */}
          <div>
            <BrandMark light logoUrl={settings.logoUrl} />
            <p className="mt-5 max-w-sm text-sm leading-relaxed text-slate-300">
              {settings.footerText || t.footer.description}
            </p>
            <p className="mt-4 text-xs font-semibold leading-relaxed text-[#7dd3fc]">
              {brand.subtitle}
            </p>
            <p className="mt-2 text-[0.68rem] font-extrabold uppercase tracking-[0.16em] text-slate-400">
              {settings.tagline || brand.tagline}
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-2.5">
              {managedSocialLinks.map((social) => {
                const Icon = socialIcons[social.key as keyof typeof socialIcons];
                return (
                  <a
                    key={social.key}
                    href={social.href}
                    target="_blank"
                    rel="noreferrer"
                    className="flex size-9 items-center justify-center rounded-xl border border-white/14 bg-white/[0.05] text-slate-300 backdrop-blur-md transition-all duration-200 hover:-translate-y-0.5 hover:border-[#38bdf8]/60 hover:bg-[#0098d9]/20 hover:text-white"
                    aria-label={`PTR Alumni Network on ${social.label}`}
                    title={social.label}
                  >
                    <Icon className="size-4" />
                  </a>
                );
              })}
            </div>
          </div>

          {/* Column 2: Explore */}
          <div>
            <h3 className="font-display mb-5 text-xs font-extrabold uppercase tracking-[0.18em] text-[#7dd3fc]">
              Explore Network
            </h3>
            <div className="grid grid-cols-2 gap-x-4 gap-y-2.5 sm:grid-cols-2">
              {quickLinks.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="footer-link inline-flex items-center gap-1 py-0.5 hover:translate-x-0.5"
                >
                  {item.label}
                </Link>
              ))}
            </div>
          </div>

          {/* Column 3: Contact Information */}
          <div>
            <h3 className="font-display mb-5 text-xs font-extrabold uppercase tracking-[0.18em] text-[#7dd3fc]">
              Programme Contact
            </h3>
            <div className="space-y-4">
              <div className="flex items-start gap-3.5">
                <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg border border-white/12 bg-white/[0.06] text-[#38bdf8]">
                  <Mail className="size-4" />
                </span>
                <div>
                  <p className="text-[0.65rem] font-bold uppercase tracking-[0.14em] text-slate-400">Official Email</p>
                  <a
                    href={`mailto:${settings.contactEmail || "info@ptr.rw"}`}
                    className="mt-0.5 block text-sm font-medium text-white transition-colors hover:text-[#7dd3fc]"
                  >
                    {settings.contactEmail || "info@ptr.rw"}
                  </a>
                </div>
              </div>
              <div className="flex items-start gap-3.5">
                <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg border border-white/12 bg-white/[0.06] text-[#38bdf8]">
                  <Phone className="size-4" />
                </span>
                <div>
                  <p className="text-[0.65rem] font-bold uppercase tracking-[0.14em] text-slate-400">Phone</p>
                  {settings.contactPhone ? (
                    <a
                      href={`tel:${settings.contactPhone.replace(/[^\d+]/g, "")}`}
                      className="mt-0.5 block text-sm font-medium text-white hover:text-[#7dd3fc]"
                    >
                      {settings.contactPhone}
                    </a>
                  ) : (
                    <p className="mt-0.5 text-sm text-slate-400">To be confirmed</p>
                  )}
                </div>
              </div>
              <div className="flex items-start gap-3.5">
                <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg border border-white/12 bg-white/[0.06] text-[#38bdf8]">
                  <MapPinned className="size-4" />
                </span>
                <div>
                  <p className="text-[0.65rem] font-bold uppercase tracking-[0.14em] text-slate-400">Host Footprint</p>
                  <p className="mt-0.5 text-sm leading-relaxed text-slate-300">
                    {settings.contactAddress || "TTC Save (Gisagara) · TTC de la Salle Byumba (Gicumbi) · 17 Model Schools, Rwanda"}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Column 4: Glassmorphic Updates & Portal Access */}
          <div>
            <div className="glass-panel-dark p-5 sm:p-6">
              <h3 className="font-display text-xs font-extrabold uppercase tracking-[0.18em] text-[#7dd3fc]">
                Stay Connected
              </h3>
              <p className="mt-2.5 text-xs leading-relaxed text-slate-300">
                Receive verified programme updates, classroom stories, and open teaching guides from the PTR Alumni Network.
              </p>
              <form onSubmit={handleNewsletterSubmit} className="mt-4 flex flex-col gap-2.5 sm:flex-row">
                <label className="sr-only" htmlFor="footer-newsletter-email">
                  Email address
                </label>
                <input
                  id="footer-newsletter-email"
                  type="email"
                  required
                  value={newsletterEmail}
                  onChange={(e) => setNewsletterEmail(e.target.value)}
                  placeholder="you@school.rw"
                  disabled={newsletterStatus === "submitting"}
                  className="min-w-0 flex-1 rounded-xl border border-white/16 bg-white/[0.08] px-3.5 py-2.5 text-sm text-white placeholder-slate-400 outline-none transition focus:border-[#38bdf8] focus:bg-white/[0.12]"
                />
                <button
                  type="submit"
                  disabled={newsletterStatus === "submitting"}
                  className="button-primary shrink-0 rounded-xl px-4 py-2.5 text-xs"
                >
                  {newsletterStatus === "submitting" ? "Saving…" : "Subscribe"}
                </button>
              </form>
              {newsletterStatus === "success" && (
                <p className="mt-2.5 text-xs font-semibold text-emerald-300">Subscribed to network updates.</p>
              )}
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/12 pt-4 text-xs">
                <Link href="/portal" className="inline-flex items-center gap-1.5 font-semibold text-slate-200 hover:text-[#7dd3fc]">
                  {t.nav.login} <ArrowUpRight className="size-3.5" />
                </Link>
                <Link href="/admin" className="inline-flex items-center gap-1.5 font-semibold text-slate-300 hover:text-[#7dd3fc]">
                  <ShieldCheck className="size-3.5 text-[#38bdf8]" /> Admin Portal
                </Link>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-5 border-t border-white/10 pt-7 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-xs leading-relaxed text-slate-400">
            <p className="font-medium text-slate-300">
              © {currentYear} {settings.siteName || brand.name} · Official community of the Primary Teacher Residency Program (PTRP), Rwanda.
            </p>
            <p className="mt-1">
              100 Teacher Residents · 12-Month Residency · 17 Model Schools · TTC Save &amp; TTC de la Salle Byumba.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-5 text-xs">
            {onLanguageChange && (
              <div className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.04] px-2.5 py-1">
                <Globe2 className="size-3.5 text-[#38bdf8]" />
                {languageOptions.map((opt) => (
                  <button
                    key={opt.code}
                    type="button"
                    onClick={() => onLanguageChange(opt.code)}
                    aria-pressed={language === opt.code}
                    className={`rounded px-1.5 py-0.5 text-[0.68rem] font-bold transition ${
                      language === opt.code ? "bg-[#0098d9] text-white" : "text-slate-400 hover:text-white"
                    }`}
                  >
                    {opt.shortLabel}
                  </button>
                ))}
              </div>
            )}
            <Link href="/about" className="footer-link text-xs">
              {t.footer.privacy}
            </Link>
            <Link href="/about" className="footer-link text-xs">
              {t.footer.terms}
            </Link>
            <Link
              href="/contact"
              className="inline-flex items-center gap-1 font-bold text-[#7dd3fc] transition-colors hover:text-white"
            >
              Contact <ArrowUpRight className="size-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
