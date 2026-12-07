import { useState } from "react";
import { Maximize2, X } from "lucide-react";
import { PublicImage, resolvePublicImageUrl } from "./PublicImage";

type HoverPreviewImageProps = {
  src: string;
  alt: string;
  className?: string;
  containerClassName?: string;
  objectPosition?: string;
  aspectClassName?: string;
  loading?: "eager" | "lazy";
  onOpenFull?: () => void;
};

/**
 * Displays an image cleanly in a card while revealing the complete, uncropped original
 * (`object-fit: contain`) in an elevated overflow-visible preview on desktop hover and
 * providing a tap-to-preview modal on mobile/touch devices.
 */
export function HoverPreviewImage({
  src,
  alt,
  className = "h-full w-full object-cover",
  containerClassName = "",
  objectPosition = "center 25%",
  aspectClassName = "aspect-[4/3]",
  loading = "lazy",
  onOpenFull,
}: HoverPreviewImageProps) {
  const [modalOpen, setModalOpen] = useState(false);

  const handleTap = () => {
    if (onOpenFull) {
      onOpenFull();
      return;
    }
    setModalOpen(true);
  };

  return (
    <>
      <div className={`group/img relative overflow-visible ${containerClassName}`}>
        <div
          className={`relative ${aspectClassName} w-full overflow-hidden rounded-xl bg-slate-100`}
        >
          <PublicImage
            src={src}
            alt={alt}
            objectPosition={objectPosition}
            loading={loading}
            className={`${className} transition-transform duration-300 group-hover/img:scale-[1.03]`}
          />
          <button
            type="button"
            onClick={handleTap}
            aria-label={`View full image: ${alt}`}
            className="absolute right-2.5 top-2.5 z-10 inline-flex size-8 items-center justify-center rounded-full border border-white/40 bg-[#0b2347]/75 text-white opacity-90 shadow-md backdrop-blur-sm transition hover:bg-[#0098d9] md:opacity-0 md:group-hover/img:opacity-100"
          >
            <Maximize2 className="size-3.5" />
          </button>
        </div>

        {/* Desktop hover floating full-aspect uncropped preview (overflow: visible) */}
        <div
          aria-hidden="true"
          className="pointer-events-none invisible absolute left-1/2 top-1/2 z-40 hidden w-[min(360px,135%)] -translate-x-1/2 -translate-y-1/2 scale-95 rounded-2xl border border-slate-200/90 bg-white p-2 opacity-0 shadow-2xl transition-all duration-200 md:block md:group-hover/img:visible md:group-hover/img:scale-100 md:group-hover/img:opacity-100"
        >
          <div className="flex max-h-[300px] w-full items-center justify-center overflow-hidden rounded-xl bg-slate-950/95 p-1">
            <img
              src={resolvePublicImageUrl(src)}
              alt=""
              loading="lazy"
              className="max-h-[288px] w-auto max-w-full object-contain"
            />
          </div>
          {alt && (
            <p className="mt-1.5 line-clamp-2 px-1.5 pb-0.5 text-[11px] font-medium leading-snug text-slate-600">
              {alt}
            </p>
          )}
        </div>
      </div>

      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={alt || "Full image preview"}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-sm"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="relative max-h-[90vh] max-w-4xl overflow-hidden rounded-2xl bg-white p-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              aria-label="Close image preview"
              className="absolute right-4 top-4 z-10 flex size-9 items-center justify-center rounded-full bg-slate-900/80 text-white hover:bg-[#0098d9]"
            >
              <X className="size-4" />
            </button>
            <img
              src={resolvePublicImageUrl(src)}
              alt={alt}
              className="max-h-[76vh] w-full rounded-xl bg-slate-950 object-contain"
            />
            {alt && <p className="mt-2.5 px-2 text-sm font-medium text-slate-700">{alt}</p>}
          </div>
        </div>
      )}
    </>
  );
}
