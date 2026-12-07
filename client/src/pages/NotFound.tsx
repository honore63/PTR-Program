import { AlertCircle, ArrowLeft, ArrowUpRight } from "lucide-react";
import { Link } from "wouter";
import { type Language } from "@/data/ptrp";
import { GlassPanel } from "@/components/ptrp/DesignSystem";
import { useEffect } from "react";

const NOT_FOUND_PATH = "/404";

export default function NotFound({ language: _language }: { language: Language }) {
  useEffect(() => {
    const robots = document.createElement("meta");
    robots.name = "robots";
    robots.content = "noindex";
    document.head.appendChild(robots);

    if (window.location.pathname.replace(/\/$/, "") !== NOT_FOUND_PATH) {
      window.location.replace(NOT_FOUND_PATH);
    }

    return () => robots.remove();
  }, []);

  return (
    <main className="bg-[#f5f9fc] py-20 md:py-28">
      <div className="mx-auto max-w-[1200px] px-5 md:px-8">
        <div className="grid gap-10 lg:grid-cols-[1fr_1fr] lg:items-center">
          <div>
            <span className="glass-pill-light">
              <AlertCircle className="size-3.5 text-[#0284c7]" /> Error 404
            </span>
            <p className="font-display tabular-nums mt-5 text-6xl font-extrabold tracking-tight text-[#0b2347] sm:text-7xl">
              404
            </p>
            <h1 className="font-display mt-3 text-3xl font-extrabold text-[#0b2347]">Page Not Found</h1>
            <p className="mt-4 max-w-lg text-base leading-relaxed text-[#475b70]">
              The page you requested does not exist or may have moved. Use the links beside to return to verified PTR Alumni Network sections.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/" className="button-primary">
                <ArrowLeft className="size-4" /> Return to Homepage
              </Link>
              <Link href="/contact" className="button-secondary">
                Contact the Network
              </Link>
            </div>
          </div>

          <GlassPanel tone="light" className="p-7 sm:p-9">
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#0284c7]">Quick Destinations</p>
            <h2 className="font-display mt-2 text-xl font-extrabold text-[#0b2347]">Explore PTR Alumni Network</h2>
            <div className="mt-6 grid gap-2.5 sm:grid-cols-2">
              {[
                { label: "About the Programme", href: "/about" },
                { label: "Model Schools Map", href: "/network" },
                { label: "Programme Impact", href: "/impact" },
                { label: "News & Activities", href: "/news" },
                { label: "Teaching Resources", href: "/resources" },
                { label: "Alumni Directory", href: "/alumni" },
              ].map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-white px-4 py-3 text-xs font-bold text-[#0b2347] transition hover:border-[#0098d9] hover:text-[#0284c7]"
                >
                  <span>{item.label}</span>
                  <ArrowUpRight className="size-3.5 text-[#0284c7]" />
                </Link>
              ))}
            </div>
          </GlassPanel>
        </div>
      </div>
    </main>
  );
}
