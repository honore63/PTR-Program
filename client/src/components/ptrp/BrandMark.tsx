import { useState } from "react";
import { GraduationCap } from "lucide-react";
import { Link } from "wouter";

type BrandMarkProps = {
  compact?: boolean;
  light?: boolean;
  logoUrl?: string;
  asLink?: boolean;
};

export function BrandMark({ compact = false, light = false, logoUrl, asLink = true }: BrandMarkProps) {
  const [logoFailed, setLogoFailed] = useState(false);

  const content = (
    <>
      <span className={`brand-mark ${light ? "brand-mark-light" : ""}`} aria-hidden="true">
        {logoUrl && !logoFailed ? (
          <img
            src={logoUrl}
            alt=""
            className="h-full w-full object-contain p-1.5"
            onError={() => setLogoFailed(true)}
          />
        ) : (
          <GraduationCap className="size-6" />
        )}
      </span>
      <span className="leading-none">
        <span className={`font-display block text-[1.15rem] font-extrabold uppercase tracking-[-0.02em] sm:text-[1.25rem] ${light ? "text-white" : "text-[#111827]"}`}>
          PTR ALUMNI
        </span>
        {!compact && (
          <span className={`mt-1 block text-[0.56rem] font-bold uppercase tracking-[0.14em] ${light ? "text-white/70" : "text-[#6b7280]"}`}>
            PTRP · RWANDA
          </span>
        )}
      </span>
    </>
  );

  if (!asLink) {
    return <span className="inline-flex items-center gap-3">{content}</span>;
  }

  return (
    <Link href="/" className="group inline-flex items-center gap-3" aria-label="PTR Alumni Network home">
      {content}
    </Link>
  );
}
