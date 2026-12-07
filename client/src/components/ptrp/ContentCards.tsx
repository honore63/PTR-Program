import { motion, useInView, useReducedMotion } from "framer-motion";
import { ArrowUpRight, CheckCircle2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link } from "wouter";
import type { LucideIcon } from "lucide-react";

export function CountUp({ value, suffix = "" }: { value: number; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "-40px" });
  const reduceMotion = useReducedMotion();
  const [current, setCurrent] = useState(() => (reduceMotion ? value : 0));

  useEffect(() => {
    if (!inView) return;
    if (reduceMotion) {
      setCurrent(value);
      return;
    }
    const duration = 1050;
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const progress = Math.min((now - start) / duration, 1);
      setCurrent(Math.round((1 - Math.pow(1 - progress, 3)) * value));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [inView, reduceMotion, value]);

  return (
    <span ref={ref} className="tabular-nums">
      {current}
      {suffix}
    </span>
  );
}

export function StatCard({
  value,
  suffix,
  label,
  detail,
  icon: Icon,
  tone,
}: {
  value: number;
  suffix?: string;
  label: string;
  detail: string;
  icon: LucideIcon;
  tone: string;
}) {
  const reduceMotion = useReducedMotion();
  return (
    <motion.div
      initial={reduceMotion ? false : { opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-50px" }}
      transition={{ duration: reduceMotion ? 0 : 0.42, ease: [0.22, 1, 0.36, 1] }}
      className="stat-card"
    >
      <div className={`stat-icon stat-icon-${tone}`}>
        <Icon />
      </div>
      <p className="font-display tabular-nums mt-7 text-4xl font-extrabold tracking-[-0.05em] text-[#0b2347] sm:text-5xl">
        <CountUp value={value} suffix={suffix} />
      </p>
      <p className="mt-2.5 text-sm font-bold leading-snug text-[#0b2347]">{label}</p>
      <p className="mt-1 text-xs leading-relaxed text-[#5c7288]">{detail}</p>
    </motion.div>
  );
}

export function FeatureCard({
  icon: Icon,
  title,
  body,
  href,
  accent,
}: {
  icon: LucideIcon;
  title: string;
  body: string;
  href: string;
  accent: string;
}) {
  return (
    <Link href={href} className="feature-card group">
      <span className={`feature-icon feature-icon-${accent} size-11`}>
        <Icon />
      </span>
      <div className="mt-6 flex items-start justify-between gap-3">
        <h3 className="font-display text-xl font-extrabold tracking-[-0.03em] text-[#0b2347] transition-colors group-hover:text-[#0284c7]">
          {title}
        </h3>
        <ArrowUpRight className="mt-1 size-5 shrink-0 text-[#6b849d] transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[#0098d9]" />
      </div>
      <p className="mt-2.5 text-sm leading-relaxed text-[#52677d]">{body}</p>
      <span className="mt-6 inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.12em] text-[#0d9488]">
        Explore <span aria-hidden="true" className="transition-transform group-hover:translate-x-1">→</span>
      </span>
    </Link>
  );
}

export function StatusPill({ children }: { children: React.ReactNode }) {
  return (
    <span className="status-pill">
      <CheckCircle2 className="size-3.5" />
      {children}
    </span>
  );
}
