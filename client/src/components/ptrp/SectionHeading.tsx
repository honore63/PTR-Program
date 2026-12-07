import { ArrowUpRight } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { Link } from "wouter";

type SectionHeadingProps = {
  eyebrow: string;
  title: string;
  body?: string;
  cta?: string;
  href?: string;
  light?: boolean;
};

export function SectionHeading({ eyebrow, title, body, cta, href, light = false }: SectionHeadingProps) {
  const reduceMotion = useReducedMotion();
  return (
    <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between md:gap-8">
      <div className="max-w-3xl">
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 8 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-60px" }}
          transition={{ duration: reduceMotion ? 0 : 0.35 }}
        >
          <span className={light ? "glass-pill" : "glass-pill-light"}>
            <span className={`size-1.5 rounded-full ${light ? "bg-[#38bdf8]" : "bg-[#0098d9]"}`} />
            {eyebrow}
          </span>
        </motion.div>
        <motion.h2
          initial={reduceMotion ? false : { opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-60px" }}
          transition={{ delay: reduceMotion ? 0 : 0.05, duration: reduceMotion ? 0 : 0.42 }}
          className={`font-display mt-4 max-w-2xl text-[1.85rem] font-extrabold leading-[1.12] tracking-[-0.03em] sm:text-4xl lg:text-[2.55rem] ${
            light ? "text-white" : "text-[#0b2347]"
          }`}
        >
          {title}
        </motion.h2>
        {body && (
          <motion.p
            initial={reduceMotion ? false : { opacity: 0, y: 10 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-60px" }}
            transition={{ delay: reduceMotion ? 0 : 0.1, duration: reduceMotion ? 0 : 0.42 }}
            className={`mt-3.5 max-w-2xl text-[0.96rem] leading-[1.75] ${
              light ? "text-slate-200/85" : "text-[#475b70]"
            }`}
          >
            {body}
          </motion.p>
        )}
      </div>
      {cta && href && (
        <Link
          href={href}
          className={`group inline-flex shrink-0 items-center gap-2 rounded-xl border px-4 py-2.5 font-display text-xs font-bold uppercase tracking-[0.06em] transition-all duration-200 ${
            light
              ? "border-white/22 bg-white/[0.08] text-white backdrop-blur-md hover:-translate-y-0.5 hover:border-[#7dd3fc] hover:bg-white/[0.15]"
              : "border-[#0098d9]/25 bg-white/90 text-[#0284c7] shadow-xs hover:-translate-y-0.5 hover:border-[#0098d9] hover:bg-[#f0f9ff]"
          }`}
        >
          {cta}
          <ArrowUpRight className="size-4 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
        </Link>
      )}
    </div>
  );
}
