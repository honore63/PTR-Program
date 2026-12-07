import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ChevronDown, ChevronRight, Globe2, Menu, ShieldCheck, UserCheck, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "wouter";
import { copy, languageOptions, navItems, type Language } from "@/data/ptrp";
import { queryKeys, useApiQuery } from "@/lib/api";
import { BrandMark } from "./BrandMark";

const PRIMARY_COUNT = 6;

type NavigationRecord = { id?: number; label: string; href: string; parentId?: number | null };
type NavigationSection = { root: NavigationRecord; children: NavigationRecord[] };

type SiteNavProps = {
  language: Language;
  onLanguageChange?: (language: Language) => void;
  settings?: Record<string, string>;
};

export function SiteNav({ language, onLanguageChange, settings = {} }: SiteNavProps) {
  const [open, setOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const [expandedSection, setExpandedSection] = useState<string | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const [location] = useLocation();
  const moreRef = useRef<HTMLDivElement>(null);
  const langRef = useRef<HTMLDivElement>(null);
  const reduceMotion = useReducedMotion();
  const t = copy[language];
  const navigationQuery = useApiQuery<NavigationRecord[]>(queryKeys.publicNavigation, "navigation");

  const normalizePath = (path: string) => (path === "/" ? "/" : path.replace(/\/$/, ""));
  const isActive = (href: string) => normalizePath(location) === normalizePath(href);

  const managedItems = navigationQuery.data?.filter(
    (item) => item.parentId == null || navigationQuery.data?.some((parent) => parent.id === Number(item.parentId)),
  );
  const sourceItems: NavigationRecord[] = managedItems?.length ? managedItems : navItems;
  const rootItems = sourceItems.filter((item) => !("parentId" in item) || item.parentId == null);
  const childItems = sourceItems.filter((item) => "parentId" in item && item.parentId != null);
  const primaryItems = rootItems.slice(0, PRIMARY_COUNT);
  const moreSections: NavigationSection[] = rootItems
    .filter((root, index) => index >= PRIMARY_COUNT || childItems.some((child) => Number(child.parentId) === Number(root.id)))
    .map((root) => ({
      root,
      children: childItems.filter((child) => Number(child.parentId) === Number(root.id)),
    }));

  const moreGroups = [
    { label: "Stories & Media", hrefs: ["/videos", "/news", "/gallery"] },
    { label: "People & Directory", hrefs: ["/alumni", "/residents", "/team"] },
    { label: "Resources & Connect", hrefs: ["/practices", "/resources", "/partners", "/contact"] },
  ]
    .map(({ label, hrefs }) => ({
      label,
      sections: moreSections.filter(({ root }) => hrefs.includes(root.href)),
    }))
    .filter((group) => group.sections.length > 0);

  const categorizedHrefs = new Set(moreGroups.flatMap((group) => group.sections.map(({ root }) => root.href)));
  const uncategorizedSections = moreSections.filter(({ root }) => !categorizedHrefs.has(root.href));
  if (uncategorizedSections.length > 0) {
    moreGroups.push({ label: "More to Explore", sections: uncategorizedSections });
  }

  const moreActive = moreSections.some(
    ({ root, children }) => isActive(root.href) || children.some((child) => isActive(child.href)),
  );

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 16);
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    setOpen(false);
    setMoreOpen(false);
    setLangOpen(false);
    setMobileMoreOpen(false);
    setExpandedSection(null);
  }, [location]);

  useEffect(() => {
    const handlePointerDown = (event: MouseEvent) => {
      if (moreRef.current && !moreRef.current.contains(event.target as Node)) setMoreOpen(false);
      if (langRef.current && !langRef.current.contains(event.target as Node)) setLangOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMoreOpen(false);
        setLangOpen(false);
        setMobileMoreOpen(false);
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const currentLangOption = languageOptions.find((opt) => opt.code === language) ?? languageOptions[0];

  return (
    <header className={`site-nav ${scrolled ? "site-nav-scrolled" : ""}`} aria-label={settings.siteName || "PTR Alumni Network"}>
      <div className="mx-auto flex h-[74px] max-w-[1400px] items-center justify-between gap-4 px-5 md:px-8 lg:px-10">
        {/* Brand */}
        <div className="shrink-0">
          <BrandMark logoUrl={settings.logoUrl} />
        </div>

        {/* Primary navigation (desktop) */}
        <nav className="hidden shrink-0 flex-1 items-center justify-center gap-1.5 min-[1280px]:flex" aria-label="Primary navigation">
          {primaryItems.map((item) => {
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className="nav-link"
                onMouseEnter={() => setMoreOpen(false)}
              >
                {item.label}
                <span className="nav-link-underline" />
              </Link>
            );
          })}
          <div
            ref={moreRef}
            className="relative"
            onMouseEnter={() => setMoreOpen(true)}
            onMouseLeave={() => setMoreOpen(false)}
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setMoreOpen(false);
            }}
          >
            <button
              type="button"
              className="nav-link inline-flex items-center gap-1.5"
              aria-label="More pages"
              aria-haspopup="true"
              aria-expanded={moreOpen}
              aria-controls="more-pages-menu"
              aria-current={moreActive ? "page" : undefined}
              onClick={() => setMoreOpen((v) => !v)}
            >
              More
              <ChevronDown className={`size-3.5 transition-transform duration-200 ${moreOpen ? "rotate-180 text-[#0098d9]" : ""}`} />
              <span className="nav-link-underline" />
            </button>
            <AnimatePresence>
              {moreOpen && (
                <motion.div
                  id="more-pages-menu"
                  initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 6, scale: 0.98 }}
                  transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                  className="nav-more-menu"
                >
                  <div className="nav-more-panel">
                    <div className="nav-more-heading">
                      <span className="nav-more-eyebrow">Explore the Network</span>
                      <span className="nav-more-description">
                        Discover resident teachers, alumni profiles, teaching guides, partner institutions, and community media.
                      </span>
                    </div>
                    <div className="nav-more-grid">
                      {moreGroups.map((group) => (
                        <section className="nav-more-category" key={group.label}>
                          <h3 className="nav-more-category-title">{group.label}</h3>
                          {group.sections.map(({ root, children }) => (
                            <section className="nav-more-section" key={root.href}>
                              <Link
                                href={root.href}
                                aria-current={isActive(root.href) ? "page" : undefined}
                                className={`nav-more-section-title ${
                                  isActive(root.href) || children.some((child) => isActive(child.href)) ? "nav-more-section-active" : ""
                                }`}
                                onClick={() => setMoreOpen(false)}
                              >
                                {root.label}
                                <ChevronRight className="size-4 shrink-0" />
                              </Link>
                              {children.length > 0 && (
                                <ul className="nav-more-children">
                                  {children.map((child) => (
                                    <li key={child.href}>
                                      <Link
                                        href={child.href}
                                        aria-current={isActive(child.href) ? "page" : undefined}
                                        className="nav-more-child"
                                        onClick={() => setMoreOpen(false)}
                                      >
                                        {child.label}
                                      </Link>
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </section>
                          ))}
                        </section>
                      ))}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </nav>

        {/* Right actions (desktop, clean MINEDUC utility bar) */}
        <div className="hidden shrink-0 items-center gap-3 min-[1280px]:flex">
          {onLanguageChange && (
            <div ref={langRef} className="relative">
              <button
                type="button"
                onClick={() => setLangOpen((v) => !v)}
                aria-label={`Language: ${currentLangOption.label}`}
                aria-expanded={langOpen}
                aria-haspopup="listbox"
                className="inline-flex h-8 items-center gap-1.5 px-2 text-xs font-medium text-[#4b5563] transition hover:text-[#111827]"
              >
                <Globe2 className="size-3.5 text-[#0098d9]" />
                <span>{currentLangOption.label}</span>
                <ChevronDown className={`size-3 transition-transform ${langOpen ? "rotate-180" : ""}`} />
              </button>
              <AnimatePresence>
                {langOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 4 }}
                    transition={{ duration: 0.15 }}
                    className="absolute right-0 top-full z-50 mt-2 w-64 rounded-xl border border-slate-200 bg-white p-2 shadow-xl"
                    role="listbox"
                    aria-label="Select interface language"
                  >
                    {languageOptions.map((option) => {
                      const selected = option.code === language;
                      return (
                        <button
                          key={option.code}
                          type="button"
                          role="option"
                          aria-selected={selected}
                          onClick={() => {
                            onLanguageChange(option.code);
                            setLangOpen(false);
                          }}
                          className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-bold transition ${
                            selected ? "bg-[#0098d9]/10 text-[#0284c7]" : "text-[#111827] hover:bg-slate-100"
                          }`}
                        >
                          <span>{option.label}</span>
                          <span className="text-[0.65rem] uppercase tracking-wider text-slate-400">{option.shortLabel}</span>
                        </button>
                      );
                    })}
                    <p className="mt-1.5 border-t border-slate-100 px-2.5 pt-2 text-[0.65rem] leading-relaxed text-slate-500">
                      {t.nav.languageNote}
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}
          <span className="h-4 w-px bg-slate-300" aria-hidden="true" />
          <Link
            href="/admin"
            className="inline-flex items-center gap-1.5 text-[0.72rem] font-extrabold uppercase tracking-[0.06em] text-[#111827] transition hover:text-[#0098d9]"
            aria-label="Admin Portal"
          >
            <ShieldCheck className="size-3.5 text-[#0098d9]" /> ADMIN
          </Link>
          <Link
            href="/portal"
            className="inline-flex items-center gap-1.5 rounded bg-[#0098d9] px-3 py-1.5 text-[0.7rem] font-extrabold uppercase tracking-[0.06em] text-white transition hover:bg-[#0284c7]"
          >
            <UserCheck className="size-3.5" /> PORTAL
          </Link>
        </div>

        {/* Mobile toggle */}
        <div className="flex items-center gap-2 min-[1280px]:!hidden">
          {onLanguageChange && (
            <div className="flex items-center rounded-lg border border-[#0b2347]/12 bg-white/85 p-0.5">
              {languageOptions.map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => onLanguageChange(opt.code)}
                  aria-label={opt.label}
                  aria-pressed={language === opt.code}
                  className={`rounded-md px-2 py-1 text-[0.65rem] font-extrabold transition ${
                    language === opt.code ? "bg-[#0b2347] text-white" : "text-slate-600 hover:text-[#0b2347]"
                  }`}
                >
                  {opt.shortLabel}
                </button>
              ))}
            </div>
          )}
          <button
            type="button"
            className="icon-button"
            onClick={() => setOpen((value) => !value)}
            aria-expanded={open}
            aria-controls="mobile-nav"
            aria-label={open ? t.nav.close : t.nav.menu}
          >
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </div>

      {/* Mobile menu */}
      <AnimatePresence>
        {open && (
          <motion.div
            id="mobile-nav"
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="border-t border-[#0b2347]/10 bg-white/95 backdrop-blur-xl min-[1280px]:hidden"
          >
            <nav
              className="mx-auto flex max-h-[calc(100dvh-74px)] max-w-[1400px] flex-col gap-0.5 overflow-y-auto overscroll-contain px-5 py-4"
              aria-label="Mobile navigation"
            >
              {primaryItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  aria-current={isActive(item.href) ? "page" : undefined}
                  className="mobile-nav-link flex items-center justify-between gap-3 py-3"
                >
                  <span>{item.label}</span>
                  {isActive(item.href) && <span className="mobile-nav-current">Current</span>}
                </Link>
              ))}
              <section className="mobile-more pt-1">
                <button
                  type="button"
                  className={`mobile-nav-link flex w-full items-center justify-between gap-3 py-3 text-left ${
                    moreActive ? "mobile-nav-active" : ""
                  }`}
                  aria-expanded={mobileMoreOpen}
                  aria-controls="mobile-more-menu"
                  onClick={() => setMobileMoreOpen((value) => !value)}
                >
                  <span>More Pages</span>
                  <ChevronDown className={`size-4 transition-transform ${mobileMoreOpen ? "rotate-180" : ""}`} />
                </button>
                <AnimatePresence initial={false}>
                  {mobileMoreOpen && (
                    <motion.div
                      id="mobile-more-menu"
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2, ease: "easeOut" }}
                      className="mobile-more-content"
                    >
                      {moreGroups.map((group) => (
                        <section className="mobile-more-category" key={group.label}>
                          <h3 className="mobile-more-category-title">{group.label}</h3>
                          {group.sections.map(({ root, children }) => {
                            const sectionKey = root.href;
                            const sectionOpen = expandedSection === sectionKey;
                            const submenuId = `mobile-submenu-${sectionKey.replace(/[^a-z0-9]/gi, "-")}`;
                            return (
                              <section className="mobile-more-section" key={sectionKey}>
                                <div className="mobile-more-row">
                                  <Link
                                    href={root.href}
                                    onClick={() => setOpen(false)}
                                    aria-current={isActive(root.href) ? "page" : undefined}
                                    className={`mobile-more-title ${
                                      isActive(root.href) || children.some((child) => isActive(child.href)) ? "mobile-nav-active" : ""
                                    }`}
                                  >
                                    {root.label}
                                  </Link>
                                  {children.length > 0 && (
                                    <button
                                      type="button"
                                      className="mobile-more-toggle"
                                      aria-label={`${sectionOpen ? "Collapse" : "Expand"} ${root.label} links`}
                                      aria-expanded={sectionOpen}
                                      aria-controls={submenuId}
                                      onClick={() => setExpandedSection(sectionOpen ? null : sectionKey)}
                                    >
                                      <ChevronDown className={`size-4 transition-transform ${sectionOpen ? "rotate-180" : ""}`} />
                                    </button>
                                  )}
                                </div>
                                <AnimatePresence initial={false}>
                                  {sectionOpen && children.length > 0 && (
                                    <motion.div
                                      id={submenuId}
                                      initial={{ height: 0, opacity: 0 }}
                                      animate={{ height: "auto", opacity: 1 }}
                                      exit={{ height: 0, opacity: 0 }}
                                      transition={{ duration: 0.18, ease: "easeOut" }}
                                      className="mobile-submenu"
                                    >
                                      {children.map((child) => (
                                        <Link
                                          key={child.href}
                                          href={child.href}
                                          onClick={() => setOpen(false)}
                                          aria-current={isActive(child.href) ? "page" : undefined}
                                          className="mobile-submenu-link"
                                        >
                                          {child.label}
                                          {isActive(child.href) && <span className="mobile-nav-current">Current</span>}
                                        </Link>
                                      ))}
                                    </motion.div>
                                  )}
                                </AnimatePresence>
                              </section>
                            );
                          })}
                        </section>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </section>
              {language !== "en" && (
                <p className="mt-2 rounded-xl bg-[#f0f9ff] px-3.5 py-2.5 text-[0.7rem] leading-relaxed text-[#0369a1]">
                  {t.nav.languageNote}
                </p>
              )}
              <div className="my-3 h-px bg-slate-200/80" />
              <div className="grid gap-2.5 sm:grid-cols-2">
                <Link href="/portal" onClick={() => setOpen(false)} className="nav-login-mobile">
                  <UserCheck className="size-4" /> {t.nav.login}
                </Link>
                <Link
                  href="/admin"
                  onClick={() => setOpen(false)}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 font-display text-xs font-bold uppercase tracking-wider text-[#0b2347] transition hover:border-[#0098d9] hover:text-[#0284c7]"
                >
                  <ShieldCheck className="size-4 text-[#0098d9]" /> Admin Portal
                </Link>
              </div>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
