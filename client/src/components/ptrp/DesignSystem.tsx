import { AnimatePresence, motion, useReducedMotion, type HTMLMotionProps } from "framer-motion";
import { AlertTriangle, X } from "lucide-react";
import { useEffect, type ReactNode } from "react";
import { PublicImage } from "./PublicImage";

type GlassTone = "light" | "dark" | "frost" | "solid";

type GlassPanelProps = {
  children: ReactNode;
  tone?: GlassTone;
  hover?: boolean;
  className?: string;
};

const toneClasses: Record<GlassTone, string> = {
  light: "glass-panel",
  dark: "glass-panel-dark text-white",
  frost: "glass-panel-frost",
  solid: "surface-card",
};

export function GlassPanel({ children, tone = "light", hover = false, className = "" }: GlassPanelProps) {
  return (
    <div className={`${toneClasses[tone]} ${hover ? "glass-card-hover" : ""} ${className}`.trim()}>
      {children}
    </div>
  );
}

type PhotoBandProps = {
  image: string;
  fallbackSrc?: string[];
  alt?: string;
  objectPosition?: string;
  overlay?: "navy" | "deep" | "teal";
  id?: string;
  className?: string;
  children: ReactNode;
};

const overlayClasses: Record<NonNullable<PhotoBandProps["overlay"]>, string> = {
  navy: "bg-[linear-gradient(115deg,rgba(6,20,46,0.93)_0%,rgba(11,35,71,0.85)_52%,rgba(8,47,73,0.78)_100%)]",
  deep: "bg-[linear-gradient(180deg,rgba(6,20,46,0.92)_0%,rgba(9,30,62,0.88)_55%,rgba(6,20,46,0.95)_100%)]",
  teal: "bg-[linear-gradient(120deg,rgba(6,20,46,0.94)_0%,rgba(11,35,71,0.84)_48%,rgba(13,110,128,0.76)_100%)]",
};

export function PhotoBand({
  overlay = "navy",
  id,
  className = "",
  children,
}: PhotoBandProps) {
  return (
    <section id={id} className={`relative isolate overflow-hidden bg-[#06142e] text-white ${className}`.trim()}>
      <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden" aria-hidden="true">
        <div className={`absolute inset-0 ${overlayClasses[overlay]}`} />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(56,189,248,0.16),transparent_46%),radial-gradient(circle_at_bottom_left,rgba(20,184,166,0.12),transparent_42%)]" />
      </div>
      {children}
    </section>
  );
}

type RevealProps = HTMLMotionProps<"div"> & {
  delay?: number;
  y?: number;
};

export function Reveal({ children, delay = 0, y = 18, className = "", ...rest }: RevealProps) {
  const reduceMotion = useReducedMotion();
  return (
    <motion.div
      initial={reduceMotion ? false : { opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: reduceMotion ? 0 : 0.48, delay: reduceMotion ? 0 : delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
      {...rest}
    >
      {children}
    </motion.div>
  );
}

export function StaggerGrid({ children, className = "" }: { children: ReactNode; className?: string }) {
  const reduceMotion = useReducedMotion();
  return (
    <motion.div
      initial={reduceMotion ? false : "hidden"}
      whileInView="visible"
      viewport={{ once: true, margin: "-50px" }}
      variants={{
        hidden: {},
        visible: { transition: { staggerChildren: reduceMotion ? 0 : 0.06 } },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({ children, className = "" }: { children: ReactNode; className?: string }) {
  const reduceMotion = useReducedMotion();
  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: reduceMotion ? 0 : 16 },
        visible: { opacity: 1, y: 0, transition: { duration: reduceMotion ? 0 : 0.42, ease: [0.22, 1, 0.36, 1] } },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

type ConfirmDialogProps = {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "danger" | "warning";
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  tone = "danger",
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !loading) onCancel();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, loading, onCancel]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-[#06142e]/65 p-4 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-dialog-title"
          aria-describedby="confirm-dialog-desc"
          onClick={() => !loading && onCancel()}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-white/80 bg-white/95 p-6 shadow-[0_28px_80px_rgba(6,20,46,0.32)] backdrop-blur-xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${tone === "danger" ? "bg-rose-50 text-rose-600 border border-rose-200/80" : "bg-amber-50 text-amber-600 border border-amber-200/80"}`}>
                <AlertTriangle className="size-5" />
              </div>
              <button
                type="button"
                onClick={onCancel}
                disabled={loading}
                aria-label="Close dialog"
                className="flex size-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="size-4" />
              </button>
            </div>
            <h3 id="confirm-dialog-title" className="mt-4 font-display text-lg font-bold tracking-tight text-[#0b2347]">
              {title}
            </h3>
            <p id="confirm-dialog-desc" className="mt-2 text-sm leading-relaxed text-slate-600">
              {description}
            </p>
            <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={onCancel}
                disabled={loading}
                className="button-secondary justify-center rounded-xl px-4 py-2.5 text-xs"
              >
                {cancelLabel}
              </button>
              <button
                type="button"
                onClick={onConfirm}
                disabled={loading}
                className={`inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold uppercase tracking-[0.06em] text-white shadow-sm transition ${
                  tone === "danger"
                    ? "bg-rose-600 hover:bg-rose-700 focus-visible:outline-rose-600"
                    : "bg-amber-600 hover:bg-amber-700 focus-visible:outline-amber-600"
                } disabled:opacity-60`}
              >
                {loading ? "Processing…" : confirmLabel}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
