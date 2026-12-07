import { useRef, useState } from "react";
import { ImagePlus, Loader2, Search, Trash2, UploadCloud, X } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { apiRequest, queryKeys, useApiQuery } from "@/lib/api";
import { PublicImage } from "./PublicImage";

export function MediaUploadField({
  label = "Image URL",
  value,
  onChange,
  placeholder = "/uploads/… or image URL",
  defaultAltText = "PTR Alumni Network image",
  hint,
}: {
  label?: string;
  value: string;
  onChange: (url: string) => void;
  placeholder?: string;
  defaultAltText?: string;
  hint?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();
  const [uploading, setUploading] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [search, setSearch] = useState("");

  const mediaQuery = useApiQuery<any[]>(queryKeys.adminMedia, "admin/media", pickerOpen);
  const images = (mediaQuery.data ?? []).filter(
    (m: any) =>
      m.mimeType?.startsWith("image/") &&
      m.status !== "archived" &&
      `${m.filename} ${m.altText ?? ""}`.toLowerCase().includes(search.toLowerCase()),
  );

  const handleUpload = async (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please select an image file (JPG, PNG, WebP, GIF, or SVG).");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error("Image uploads are limited to 10 MB.");
      return;
    }
    setUploading(true);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || "").split(",")[1] ?? "");
        reader.onerror = () => reject(reader.error ?? new Error("Unable to read image file."));
        reader.readAsDataURL(file);
      });
      const uploaded = await apiRequest<{ url: string }>("admin/media/upload", {
        method: "POST",
        body: {
          filename: file.name,
          mimeType: file.type,
          size: file.size,
          base64,
          altText: defaultAltText,
        },
      });
      onChange(uploaded.url);
      await queryClient.invalidateQueries({ queryKey: queryKeys.adminMedia });
      await queryClient.invalidateQueries({ queryKey: queryKeys.adminOverview });
      toast.success("Image uploaded to Media Library and linked.");
    } catch (err: any) {
      toast.error(err?.message || "Image upload failed.");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <div className="a4-field sm:col-span-full space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="a4-field-label">{label}</span>
        {hint && <span className="text-[11px] text-slate-400">{hint}</span>}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="a4-input mt-0 flex-1 min-w-[200px]"
        />
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif,image/svg+xml"
          className="hidden"
          onChange={(e) => void handleUpload(e.target.files?.[0])}
        />
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          className="no-print inline-flex items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-xs font-bold text-[#0284c7] hover:bg-sky-100 disabled:opacity-50"
        >
          {uploading ? <Loader2 className="size-3.5 animate-spin" /> : <UploadCloud className="size-3.5" />}
          <span>{uploading ? "Uploading…" : "Upload Image"}</span>
        </button>
        <button
          type="button"
          onClick={() => setPickerOpen(true)}
          className="no-print inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-[#0b2347] hover:border-sky-300 hover:bg-sky-50"
        >
          <ImagePlus className="size-3.5 text-[#0284c7]" />
          <span>Library</span>
        </button>
        {value && (
          <button
            type="button"
            onClick={() => onChange("")}
            className="no-print inline-flex items-center rounded-lg border border-rose-200 bg-rose-50 p-2 text-rose-600 hover:bg-rose-100"
            title="Clear image URL"
          >
            <Trash2 className="size-3.5" />
          </button>
        )}
      </div>

      {value && (
        <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50/70 p-2">
          <div className="media-frame h-14 w-24 shrink-0 rounded border border-slate-200 bg-slate-200">
            <PublicImage src={value} alt={defaultAltText} className="h-full w-full object-cover" />
          </div>
          <p className="truncate font-mono text-[11px] text-slate-600">{value}</p>
        </div>
      )}

      {pickerOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs"
          onClick={() => setPickerOpen(false)}
        >
          <div
            className="max-h-[84vh] w-full max-w-3xl overflow-hidden rounded-2xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <div>
                <h4 className="font-display text-base font-extrabold text-[#0b2347]">Select from Media Library</h4>
                <p className="text-xs text-slate-500">Choose an uploaded photograph or asset.</p>
              </div>
              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="size-4" />
              </button>
            </div>
            <div className="border-b border-slate-100 bg-slate-50/70 px-5 py-2.5">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter library images by filename or alt text…"
                  className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pl-9 pr-3 text-xs outline-none focus:border-[#0284c7]"
                />
              </div>
            </div>
            <div className="grid max-h-[60vh] grid-cols-2 gap-3 overflow-y-auto p-5 sm:grid-cols-4">
              {mediaQuery.isLoading ? (
                <p className="col-span-full py-10 text-center text-xs text-slate-500">Loading Media Library…</p>
              ) : images.length === 0 ? (
                <p className="col-span-full py-10 text-center text-xs text-slate-500">
                  No uploaded images match. Upload a new image using the Upload button.
                </p>
              ) : (
                images.map((img: any) => (
                  <button
                    key={img.id}
                    type="button"
                    onClick={() => {
                      onChange(img.url);
                      setPickerOpen(false);
                    }}
                    className="group overflow-hidden rounded-xl border border-slate-200 bg-white text-left transition hover:border-[#0284c7] hover:shadow-md"
                  >
                    <div className="media-frame aspect-[4/3] bg-slate-100">
                      <PublicImage src={img.url} alt={img.altText || img.filename} className="h-full w-full object-cover" />
                    </div>
                    <div className="p-2">
                      <p className="truncate text-[11px] font-bold text-[#0b2347]">{img.filename}</p>
                      <p className="truncate text-[10px] text-slate-400">{img.altText || "Click to insert"}</p>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
