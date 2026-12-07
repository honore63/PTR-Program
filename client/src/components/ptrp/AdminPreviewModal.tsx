import { useState } from "react";
import { Building2, ExternalLink, Globe, Mail, MapPin, Monitor, Phone, Smartphone, Tablet, X } from "lucide-react";
import { PublicImage } from "./PublicImage";

export type AdminPreviewPayload = {
  kind: "profile" | "news" | "practice" | "resource" | "cohort";
  title: string;
  subtitle?: string;
  badge?: string;
  status?: string;
  imageUrl?: string;
  summary?: string;
  body?: string;
  meta?: Array<{ label: string; value?: string | number | null }>;
  email?: string;
  phone?: string;
  location?: string;
};

/**
 * Responsive desktop / tablet / mobile preview modal allowing administrators to inspect
 * how profiles, articles, best practices, or resources will render publicly before publishing.
 */
export function AdminPreviewModal({
  item,
  onClose,
}: {
  item: AdminPreviewPayload | null;
  onClose: () => void;
}) {
  const [viewport, setViewport] = useState<"desktop" | "tablet" | "mobile">("desktop");

  if (!item) return null;

  const frameWidth =
    viewport === "mobile"
      ? "max-w-[390px]"
      : viewport === "tablet"
        ? "max-w-[768px]"
        : "max-w-[1040px]";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Preview ${item.title}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-3xl border border-white/25 bg-slate-100/95 shadow-2xl backdrop-blur-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 bg-white/90 px-5 py-3.5">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#0284c7]">
              Public Render Preview · {item.kind}
            </p>
            <h3 className="font-display text-base font-extrabold text-[#0b2347]">{item.title}</h3>
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setViewport("desktop")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                  viewport === "desktop" ? "bg-white text-[#0b2347] shadow-xs" : "text-slate-500 hover:text-slate-700"
                }`}
              >
                <Monitor className="size-3.5" /> Desktop
              </button>
              <button
                type="button"
                onClick={() => setViewport("tablet")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                  viewport === "tablet" ? "bg-white text-[#0b2347] shadow-xs" : "text-slate-500 hover:text-slate-700"
                }`}
              >
                <Tablet className="size-3.5" /> Tablet
              </button>
              <button
                type="button"
                onClick={() => setViewport("mobile")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                  viewport === "mobile" ? "bg-white text-[#0b2347] shadow-xs" : "text-slate-500 hover:text-slate-700"
                }`}
              >
                <Smartphone className="size-3.5" /> Mobile
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close preview modal"
              className="inline-flex size-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
            >
              <X className="size-4" />
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto bg-[radial-gradient(circle_at_top,#e2eff8,#f4f8fc)] p-5">
          <div
            className={`mx-auto w-full ${frameWidth} overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-xl transition-all duration-300`}
          >
            <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/90 px-4 py-2 text-[11px] font-semibold text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <Globe className="size-3.5 text-[#0284c7]" />
                ptrprogram.vercel.app
              </span>
              {item.status && (
                <span className="rounded-full bg-slate-200/80 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-700">
                  Status: {item.status}
                </span>
              )}
            </div>

            <div className="p-6 sm:p-8">
              <div className={item.imageUrl ? "grid gap-6 md:grid-cols-[260px_1fr]" : "space-y-5"}>
                {item.imageUrl && (
                  <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
                    <PublicImage
                      src={item.imageUrl}
                      alt={item.title}
                      className="h-full max-h-[300px] w-full object-cover"
                    />
                  </div>
                )}
                <div className="min-w-0 space-y-3">
                  {item.badge && (
                    <span className="inline-flex rounded-full bg-[#e0f2fe] px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#0284c7]">
                      {item.badge}
                    </span>
                  )}
                  <h4 className="font-display text-2xl font-extrabold text-[#0b2347]">{item.title}</h4>
                  {item.subtitle && <p className="text-sm font-bold text-[#0284c7]">{item.subtitle}</p>}
                  {item.summary && <p className="text-sm leading-relaxed text-slate-600">{item.summary}</p>}
                  {item.body && (
                    <div className="rounded-2xl border border-slate-100 bg-slate-50/80 p-4 text-sm leading-relaxed text-slate-700 whitespace-pre-line">
                      {item.body}
                    </div>
                  )}

                  {item.meta && item.meta.some((m) => m.value !== undefined && m.value !== null && m.value !== "") && (
                    <dl className="grid gap-3 pt-2 sm:grid-cols-2">
                      {item.meta
                        .filter((m) => m.value !== undefined && m.value !== null && m.value !== "")
                        .map((m) => (
                          <div key={m.label} className="rounded-xl border border-slate-100 bg-slate-50 px-3.5 py-2.5">
                            <dt className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">{m.label}</dt>
                            <dd className="mt-0.5 text-sm font-semibold text-[#0b2347]">{String(m.value)}</dd>
                          </div>
                        ))}
                    </dl>
                  )}

                  {(item.email || item.phone || item.location) && (
                    <div className="flex flex-wrap gap-4 border-t border-slate-100 pt-3 text-xs font-semibold text-slate-600">
                      {item.location && (
                        <span className="inline-flex items-center gap-1.5">
                          <MapPin className="size-3.5 text-[#0284c7]" /> {item.location}
                        </span>
                      )}
                      {item.email && (
                        <span className="inline-flex items-center gap-1.5">
                          <Mail className="size-3.5 text-[#0284c7]" /> {item.email}
                        </span>
                      )}
                      {item.phone && (
                        <span className="inline-flex items-center gap-1.5">
                          <Phone className="size-3.5 text-[#0284c7]" /> {item.phone}
                        </span>
                      )}
                      <span className="ml-auto inline-flex items-center gap-1 text-[#0284c7]">
                        <Building2 className="size-3.5" /> PTR Alumni Network <ExternalLink className="size-3" />
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
