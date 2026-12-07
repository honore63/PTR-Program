import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import {
  Camera,
  Check,
  Eraser,
  Eye,
  FileText,
  ImagePlus,
  Loader2,
  PenTool,
  Plus,
  Replace,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { resolveMediaUrl } from "@/lib/api";
import { useA4FormContext } from "./A4DocumentShell";
import {
  formatFileSize,
  getA4AttachmentPreviewSrc,
  uploadA4Attachment,
  uploadA4SignatureDataUrl,
  validateA4UploadFile,
} from "./a4Helpers";
import type { A4Attachment } from "./types";

/* -------------------------------------------------------------------------- */
/* Structural Paper Containers                                                */
/* -------------------------------------------------------------------------- */

export function A4Section({
  number,
  title,
  subtitle,
  id,
  children,
}: {
  number?: string | number;
  title: string;
  subtitle?: string;
  id?: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className="a4-section">
      <div className="a4-section-header">
        <h3 className="a4-section-title">
          {number !== undefined ? `Section ${number} — ${title}` : title}
        </h3>
        {subtitle && <span className="a4-section-sub">{subtitle}</span>}
      </div>
      <div className="a4-section-body">{children}</div>
    </section>
  );
}

export function A4FieldGrid({
  columns = 2,
  children,
}: {
  columns?: 1 | 2 | 3;
  children: ReactNode;
}) {
  const colsClass =
    columns === 1
      ? "grid-cols-1"
      : columns === 3
        ? "grid-cols-1 sm:grid-cols-3"
        : "grid-cols-1 sm:grid-cols-2";
  return <div className={`grid gap-3 ${colsClass}`}>{children}</div>;
}

function FieldFrame({
  label,
  required,
  error,
  hint,
  fullWidth,
  htmlFor,
  children,
}: {
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
  fullWidth?: boolean;
  htmlFor?: string;
  children: ReactNode;
}) {
  return (
    <div className={`a4-field ${fullWidth ? "sm:col-span-full" : ""} ${error ? "a4-field-error" : ""}`}>
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={htmlFor} className="a4-field-label">
          {label}
          {required && <span className="ml-0.5 text-rose-600" aria-hidden="true">*</span>}
        </label>
        {error && (
          <span role="alert" className="text-[11px] font-semibold text-rose-600">
            {error}
          </span>
        )}
      </div>
      {children}
      {hint && !error && <p className="mt-1 text-[10.5px] text-slate-500">{hint}</p>}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Core Interactive Paper Fields                                              */
/* -------------------------------------------------------------------------- */

export function A4Input({
  label,
  value,
  onChange,
  type = "text",
  placeholder,
  required,
  error,
  hint,
  fullWidth,
  disabled,
  maxLength,
  autoComplete,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  placeholder?: string;
  required?: boolean;
  error?: string;
  hint?: string;
  fullWidth?: boolean;
  disabled?: boolean;
  maxLength?: number;
  autoComplete?: string;
}) {
  const id = useId();
  const { mode } = useA4FormContext();

  return (
    <FieldFrame label={label} required={required} error={error} hint={hint} fullWidth={fullWidth} htmlFor={id}>
      {mode === "preview" ? (
        <div className="a4-print-value">{value?.trim() || "—"}</div>
      ) : (
        <input
          id={id}
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          disabled={disabled}
          maxLength={maxLength}
          autoComplete={autoComplete}
          className={`a4-input ${error ? "border-rose-400 bg-rose-50/40" : ""}`}
        />
      )}
    </FieldFrame>
  );
}

export function A4DateInput({
  label,
  value,
  onChange,
  required,
  error,
  hint,
  fullWidth,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  error?: string;
  hint?: string;
  fullWidth?: boolean;
}) {
  return (
    <A4Input
      type="date"
      label={label}
      value={value}
      onChange={onChange}
      required={required}
      error={error}
      hint={hint}
      fullWidth={fullWidth}
    />
  );
}

export function A4Select({
  label,
  value,
  onChange,
  options,
  placeholder = "Select an option",
  required,
  error,
  hint,
  fullWidth,
  disabled,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
  placeholder?: string;
  required?: boolean;
  error?: string;
  hint?: string;
  fullWidth?: boolean;
  disabled?: boolean;
}) {
  const id = useId();
  const { mode } = useA4FormContext();
  const selectedLabel = options.find((o) => o.value === value)?.label || value;

  return (
    <FieldFrame label={label} required={required} error={error} hint={hint} fullWidth={fullWidth} htmlFor={id}>
      {mode === "preview" ? (
        <div className="a4-print-value">{selectedLabel?.trim() || "—"}</div>
      ) : (
        <select
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
          className={`a4-input ${error ? "border-rose-400 bg-rose-50/40" : ""}`}
        >
          <option value="">{placeholder}</option>
          {options.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      )}
    </FieldFrame>
  );
}

export function A4Textarea({
  label,
  value,
  onChange,
  rows = 4,
  placeholder,
  required,
  error,
  hint,
  fullWidth = true,
  maxLength,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  rows?: number;
  placeholder?: string;
  required?: boolean;
  error?: string;
  hint?: string;
  fullWidth?: boolean;
  maxLength?: number;
}) {
  const id = useId();
  const { mode } = useA4FormContext();

  return (
    <FieldFrame label={label} required={required} error={error} hint={hint} fullWidth={fullWidth} htmlFor={id}>
      {mode === "preview" ? (
        <div className="a4-print-value whitespace-pre-wrap leading-relaxed min-h-[2.6rem]">
          {value?.trim() || "—"}
        </div>
      ) : (
        <textarea
          id={id}
          rows={rows}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          maxLength={maxLength}
          className={`a4-input a4-textarea ${error ? "border-rose-400 bg-rose-50/40" : ""}`}
        />
      )}
    </FieldFrame>
  );
}

export function A4RadioGroup({
  label,
  value,
  onChange,
  options,
  required,
  error,
  fullWidth,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
  required?: boolean;
  error?: string;
  fullWidth?: boolean;
}) {
  const name = useId();
  const { mode } = useA4FormContext();

  return (
    <FieldFrame label={label} required={required} error={error} fullWidth={fullWidth}>
      <div className="mt-1 flex flex-wrap gap-3">
        {options.map((opt) => {
          const checked = value === opt.value;
          if (mode === "preview") {
            return (
              <span key={opt.value} className="inline-flex items-center gap-1.5 text-xs text-slate-800">
                <span className={`inline-flex size-3.5 items-center justify-center rounded-full border text-[9px] font-bold ${
                  checked ? "border-[#0b2347] bg-[#0b2347] text-white" : "border-slate-400"
                }`}>
                  {checked ? "●" : ""}
                </span>
                <span className={checked ? "font-semibold text-[#0b2347]" : "text-slate-500"}>{opt.label}</span>
              </span>
            );
          }
          return (
            <label key={opt.value} className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:border-sky-300">
              <input
                type="radio"
                name={name}
                value={opt.value}
                checked={checked}
                onChange={() => onChange(opt.value)}
                className="accent-[#0b2347]"
              />
              <span>{opt.label}</span>
            </label>
          );
        })}
      </div>
    </FieldFrame>
  );
}

export function A4CheckboxGroup({
  label,
  values,
  onChange,
  options,
  required,
  error,
  fullWidth = true,
}: {
  label: string;
  values: string[];
  onChange: (values: string[]) => void;
  options: { value: string; label: string }[];
  required?: boolean;
  error?: string;
  fullWidth?: boolean;
}) {
  const { mode } = useA4FormContext();

  const toggle = (val: string) => {
    if (values.includes(val)) onChange(values.filter((v) => v !== val));
    else onChange([...values, val]);
  };

  return (
    <FieldFrame label={label} required={required} error={error} fullWidth={fullWidth}>
      <div className="mt-1 flex flex-wrap gap-2.5">
        {options.map((opt) => {
          const checked = values.includes(opt.value);
          if (mode === "preview") {
            return (
              <span key={opt.value} className="inline-flex items-center gap-1.5 text-xs text-slate-800">
                <span className={`inline-flex size-3.5 items-center justify-center rounded-[2px] border text-[9px] font-bold ${
                  checked ? "border-[#0b2347] bg-[#0b2347] text-white" : "border-slate-400"
                }`}>
                  {checked ? "✓" : ""}
                </span>
                <span className={checked ? "font-semibold text-[#0b2347]" : "text-slate-500"}>{opt.label}</span>
              </span>
            );
          }
          return (
            <label key={opt.value} className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:border-sky-300">
              <input
                type="checkbox"
                checked={checked}
                onChange={() => toggle(opt.value)}
                className="accent-[#0b2347]"
              />
              <span>{opt.label}</span>
            </label>
          );
        })}
      </div>
    </FieldFrame>
  );
}

/* -------------------------------------------------------------------------- */
/* Repeatable Dynamic Table                                                   */
/* -------------------------------------------------------------------------- */

export interface A4TableColumn {
  key: string;
  label: string;
  placeholder?: string;
  widthClass?: string;
}

export function A4RepeatableTable({
  label,
  columns,
  rows,
  onChange,
  emptyRow,
  addLabel = "Add Entry Row",
}: {
  label: string;
  columns: A4TableColumn[];
  rows: Record<string, string>[];
  onChange: (nextRows: Record<string, string>[]) => void;
  emptyRow: () => Record<string, string>;
  addLabel?: string;
}) {
  const { mode } = useA4FormContext();

  const updateCell = (rowIndex: number, key: string, val: string) => {
    const next = rows.map((r, i) => (i === rowIndex ? { ...r, [key]: val } : r));
    onChange(next);
  };

  const removeRow = (rowIndex: number) => {
    if (rows.length <= 1) {
      onChange([emptyRow()]);
      return;
    }
    onChange(rows.filter((_, i) => i !== rowIndex));
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="a4-field-label">{label}</span>
        {mode === "edit" && (
          <button
            type="button"
            onClick={() => onChange([...rows, emptyRow()])}
            className="no-print inline-flex items-center gap-1 rounded border border-sky-200 bg-sky-50 px-2.5 py-1 text-[11px] font-bold text-[#0284c7] hover:bg-sky-100"
          >
            <Plus className="size-3" />
            <span>{addLabel}</span>
          </button>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="a4-table">
          <thead>
            <tr>
              <th className="w-8 text-center">#</th>
              {columns.map((col) => (
                <th key={col.key} className={col.widthClass}>{col.label}</th>
              ))}
              {mode === "edit" && <th className="no-print w-10 text-center">Del</th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, rowIdx) => (
              <tr key={rowIdx}>
                <td className="text-center text-[11px] font-bold text-slate-500">{rowIdx + 1}</td>
                {columns.map((col) => (
                  <td key={col.key}>
                    {mode === "preview" ? (
                      <span className="block px-1 py-0.5 text-xs text-slate-800">{row[col.key] || "—"}</span>
                    ) : (
                      <input
                        type="text"
                        value={row[col.key] || ""}
                        onChange={(e) => updateCell(rowIdx, col.key, e.target.value)}
                        placeholder={col.placeholder}
                        className="w-full bg-transparent px-1.5 py-1 text-xs text-slate-900 outline-none focus:bg-sky-50/60"
                      />
                    )}
                  </td>
                ))}
                {mode === "edit" && (
                  <td className="no-print text-center">
                    <button
                      type="button"
                      onClick={() => removeRow(rowIdx)}
                      title="Remove row"
                      className="inline-flex size-6 items-center justify-center rounded text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Passport Photograph Upload (Letterhead / Profile Slot)                     */
/* -------------------------------------------------------------------------- */

export function A4PhotoUpload({
  photoUrl,
  previewUrl,
  formType,
  onUploaded,
  onRemove,
  compact = false,
}: {
  photoUrl?: string | null;
  previewUrl?: string | null;
  formType: string;
  onUploaded: (attachment: A4Attachment) => void;
  onRemove: () => void;
  compact?: boolean;
}) {
  const { mode } = useA4FormContext();
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const src = previewUrl || (photoUrl ? (resolveMediaUrl(photoUrl) ?? photoUrl) : null);

  const handleSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const validationErr = validateA4UploadFile(file, { imagesOnly: true, maxMb: 5 });
    if (validationErr) {
      toast.error(validationErr);
      return;
    }
    setUploading(true);
    try {
      const att = await uploadA4Attachment(file, formType, "portrait");
      onUploaded(att);
      toast.success(att.isLocalOnly ? "Portrait attached for PDF/print preview." : "Passport photograph uploaded securely.");
    } catch (err: any) {
      toast.error(err?.message || "Failed to upload photograph.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className={`a4-passport-box ${compact ? "h-24 w-20" : "h-32 w-24"}`}>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        onChange={handleSelect}
        className="hidden"
      />
      {src ? (
        <>
          <img src={src} alt="Applicant portrait" className="h-full w-full object-cover" />
          {mode === "edit" && (
            <div className="no-print absolute inset-x-0 bottom-0 flex justify-center gap-1 bg-slate-900/70 p-1">
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="rounded px-1.5 py-0.5 text-[10px] font-semibold text-white hover:bg-white/20"
                title="Replace photo"
              >
                <Replace className="size-3" />
              </button>
              <button
                type="button"
                onClick={onRemove}
                className="rounded px-1.5 py-0.5 text-[10px] font-semibold text-rose-200 hover:bg-rose-500/40"
                title="Remove photo"
              >
                <Trash2 className="size-3" />
              </button>
            </div>
          )}
        </>
      ) : (
        <button
          type="button"
          disabled={mode === "preview" || uploading}
          onClick={() => inputRef.current?.click()}
          className="flex h-full w-full flex-col items-center justify-center gap-1 p-1.5 text-center text-[10px] font-semibold text-slate-500 hover:text-[#0284c7] disabled:cursor-default"
        >
          {uploading ? (
            <Loader2 className="size-4 animate-spin text-[#0284c7]" />
          ) : (
            <Camera className="size-4 text-slate-400" />
          )}
          <span>{uploading ? "Uploading..." : "Passport Photo"}</span>
        </button>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Supporting Documents & Attachments Uploader                                */
/* -------------------------------------------------------------------------- */

export function A4DocumentUploader({
  id = "a4-documents-section",
  label = "Supporting Documents & Attachments",
  description = "Upload certificates, identification documents, CVs, or official supporting evidence (JPG, PNG, PDF, DOCX, TXT · max 8 MB each).",
  formType,
  fieldName = "supporting_document",
  allowVideo = false,
  maxMb = 8,
  attachments,
  onChange,
}: {
  id?: string;
  label?: string;
  description?: string;
  formType: string;
  fieldName?: string;
  allowVideo?: boolean;
  maxMb?: number;
  attachments: A4Attachment[];
  onChange: (next: A4Attachment[]) => void;
}) {
  const { mode } = useA4FormContext();
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [previewItem, setPreviewItem] = useState<A4Attachment | null>(null);
  const acceptStr = allowVideo
    ? ".jpg,.jpeg,.png,.webp,.gif,.pdf,.doc,.docx,.txt,.mp4,.webm,.mov"
    : ".jpg,.jpeg,.png,.webp,.gif,.pdf,.doc,.docx,.txt";

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    const added: A4Attachment[] = [];
    try {
      for (const file of Array.from(files)) {
        const errMsg = validateA4UploadFile(file, { allowVideo, maxMb });
        if (errMsg) {
          toast.error(`${file.name}: ${errMsg}`);
          continue;
        }
        const uploaded = await uploadA4Attachment(file, formType, fieldName);
        added.push(uploaded);
      }
      if (added.length > 0) {
        onChange([...attachments, ...added]);
        toast.success(`${added.length} document${added.length > 1 ? "s" : ""} attached.`);
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to upload supporting document.");
    } finally {
      setUploading(false);
    }
  };

  const handleReplace = async (index: number, file?: File) => {
    if (!file) return;
    const errMsg = validateA4UploadFile(file, { allowVideo, maxMb });
    if (errMsg) {
      toast.error(errMsg);
      return;
    }
    setUploading(true);
    try {
      const uploaded = await uploadA4Attachment(file, formType, fieldName);
      onChange(attachments.map((item, i) => (i === index ? uploaded : item)));
      toast.success("Attachment replaced.");
    } catch (err: any) {
      toast.error(err?.message || "Could not replace file.");
    } finally {
      setUploading(false);
    }
  };

  const removeAt = (index: number) => {
    onChange(attachments.filter((_, i) => i !== index));
  };

  return (
    <div id={id} className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="a4-field-label">{label}</p>
          <p className="text-[11px] text-slate-500">{description}</p>
        </div>

        {mode === "edit" && (
          <>
            <input
              ref={inputRef}
              type="file"
              multiple
              accept={acceptStr}
              onChange={(e) => {
                void handleFiles(e.target.files);
                e.target.value = "";
              }}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={uploading}
              className="no-print inline-flex items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-bold text-[#0284c7] hover:bg-sky-100 disabled:opacity-50"
            >
              {uploading ? <Loader2 className="size-3.5 animate-spin" /> : <Upload className="size-3.5" />}
              <span>{uploading ? "Uploading..." : "Attach File"}</span>
            </button>
          </>
        )}
      </div>

      {attachments.length === 0 ? (
        <div className="rounded border border-dashed border-slate-300 bg-slate-50/70 px-3 py-4 text-center text-xs text-slate-500">
          No supporting documents attached yet.
        </div>
      ) : (
        <div className="grid gap-2 sm:grid-cols-2">
          {attachments.map((att, idx) => {
            const imgSrc = att.mimeType.startsWith("image/") ? getA4AttachmentPreviewSrc(att) : null;
            return (
              <div
                key={`${att.id ?? "local"}-${idx}-${att.originalFilename}`}
                className="flex items-center justify-between gap-2 rounded border border-slate-200 bg-white p-2"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  {imgSrc ? (
                    <img src={imgSrc} alt={att.originalFilename} className="size-10 shrink-0 rounded border border-slate-200 object-cover" />
                  ) : (
                    <div className="flex size-10 shrink-0 items-center justify-center rounded border border-slate-200 bg-slate-50 text-[#0b2347]">
                      <FileText className="size-4" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-[#0b2347]">{att.originalFilename}</p>
                    <p className="text-[10.5px] text-slate-500">
                      {formatFileSize(att.size)} · {att.mimeType.split("/")[1]?.toUpperCase() || "FILE"}
                    </p>
                  </div>
                </div>

                <div className="no-print flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setPreviewItem(att)}
                    className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#0b2347]"
                    title="Preview document"
                  >
                    <Eye className="size-3.5" />
                  </button>
                  {mode === "edit" && (
                    <>
                      <label
                        className="cursor-pointer rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#0284c7]"
                        title="Replace document"
                      >
                        <Replace className="size-3.5" />
                        <input
                          type="file"
                          accept={acceptStr}
                          className="hidden"
                          onChange={(e) => {
                            void handleReplace(idx, e.target.files?.[0]);
                            e.target.value = "";
                          }}
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => removeAt(idx)}
                        className="rounded p-1.5 text-rose-500 hover:bg-rose-50"
                        title="Remove attachment"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Lightweight Document Preview Modal */}
      {previewItem && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs"
          onClick={() => setPreviewItem(null)}
        >
          <div
            className="max-h-[88vh] w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
              <div>
                <h4 className="text-sm font-bold text-[#0b2347]">{previewItem.originalFilename}</h4>
                <p className="text-xs text-slate-500">{formatFileSize(previewItem.size)} · {previewItem.mimeType}</p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="size-4" />
              </button>
            </div>
            <div className="max-h-[72vh] overflow-auto bg-slate-100 p-4 text-center">
              {previewItem.mimeType.startsWith("image/") && getA4AttachmentPreviewSrc(previewItem) ? (
                <img
                  src={getA4AttachmentPreviewSrc(previewItem) || ""}
                  alt={previewItem.originalFilename}
                  className="mx-auto max-h-[64vh] rounded border border-slate-200 bg-white object-contain"
                />
              ) : previewItem.mimeType === "application/pdf" && getA4AttachmentPreviewSrc(previewItem) ? (
                <iframe
                  title={previewItem.originalFilename}
                  src={getA4AttachmentPreviewSrc(previewItem) || ""}
                  className="h-[64vh] w-full rounded border border-slate-200 bg-white"
                />
              ) : (
                <div className="rounded-xl border border-slate-200 bg-white p-8 text-sm text-slate-600">
                  <FileText className="mx-auto mb-3 size-10 text-[#0284c7]" />
                  <p className="font-semibold text-[#0b2347]">{previewItem.originalFilename}</p>
                  <p className="mt-1 text-xs text-slate-500">Attached ({formatFileSize(previewItem.size)})</p>
                  {!previewItem.url.startsWith("local:") && (
                    <a
                      href={resolveMediaUrl(previewItem.url) || previewItem.url}
                      target="_blank"
                      rel="noreferrer"
                      className="button-secondary mt-4 inline-flex text-xs"
                    >
                      Open / Download File
                    </a>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Declaration & Authorization Block                                          */
/* -------------------------------------------------------------------------- */

export function A4DeclarationBox({
  text,
  checked,
  onChange,
  error,
}: {
  text: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  error?: string;
}) {
  const { mode } = useA4FormContext();

  return (
    <div className={`rounded border p-3 ${error ? "border-rose-400 bg-rose-50/40" : "border-slate-300 bg-slate-50/70"}`}>
      <div className="flex items-start gap-2.5">
        {mode === "preview" ? (
          <span
            className={`mt-0.5 inline-flex size-4 shrink-0 items-center justify-center rounded-[2px] border text-[11px] font-bold ${
              checked ? "border-[#0b2347] bg-[#0b2347] text-white" : "border-slate-400 bg-white"
            }`}
          >
            {checked ? "✓" : ""}
          </span>
        ) : (
          <input
            type="checkbox"
            checked={checked}
            onChange={(e) => onChange(e.target.checked)}
            className="mt-0.5 size-4 shrink-0 cursor-pointer accent-[#0b2347]"
          />
        )}
        <div className="space-y-1 text-xs leading-relaxed text-slate-700">
          <p>{text}</p>
          {error && <p role="alert" className="font-semibold text-rose-600">{error}</p>}
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Drawn or Uploaded Signature Field                                          */
/* -------------------------------------------------------------------------- */

export function A4SignatureField({
  signatureUrl,
  previewDataUrl,
  signerName,
  signedDate,
  formType,
  onChange,
  error,
}: {
  signatureUrl?: string | null;
  previewDataUrl?: string | null;
  signerName: string;
  signedDate: string;
  formType: string;
  onChange: (url: string, previewDataUrl?: string) => void;
  error?: string;
}) {
  const { mode } = useA4FormContext();
  const [tab, setTab] = useState<"draw" | "upload">("draw");
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);
  const [hasStroke, setHasStroke] = useState(false);
  const [savingSig, setSavingSig] = useState(false);

  const resolvedSig = previewDataUrl || (signatureUrl ? (resolveMediaUrl(signatureUrl) ?? signatureUrl) : null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = "#0b2347";
  }, [tab]);

  const pointerPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture(e.pointerId);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const { x, y } = pointerPos(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    drawingRef.current = true;
    setHasStroke(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const { x, y } = pointerPos(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const handlePointerUp = () => {
    drawingRef.current = false;
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    ctx?.clearRect(0, 0, canvas.width, canvas.height);
    setHasStroke(false);
  };

  const applyDrawnSignature = async () => {
    const canvas = canvasRef.current;
    if (!canvas || !hasStroke) {
      toast.error("Please draw your signature in the box first.");
      return;
    }
    const dataUrl = canvas.toDataURL("image/png");
    setSavingSig(true);
    try {
      const uploaded = await uploadA4SignatureDataUrl(dataUrl, formType);
      onChange(uploaded.url, dataUrl);
      toast.success("Signature applied to document.");
    } catch (err: any) {
      toast.error(err?.message || "Failed to save signature.");
    } finally {
      setSavingSig(false);
    }
  };

  const handleUploadSig = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const errMsg = validateA4UploadFile(file, { imagesOnly: true, maxMb: 3 });
    if (errMsg) {
      toast.error(errMsg);
      return;
    }
    setSavingSig(true);
    try {
      const uploaded = await uploadA4Attachment(file, formType, "signature");
      onChange(uploaded.url, uploaded.previewDataUrl);
      toast.success("Signature image uploaded.");
    } catch (err: any) {
      toast.error(err?.message || "Failed to upload signature.");
    } finally {
      setSavingSig(false);
    }
  };

  return (
    <div className={`grid gap-4 rounded border p-3 sm:grid-cols-12 ${error ? "border-rose-400 bg-rose-50/40" : "border-slate-300 bg-white"}`}>
      <div className="sm:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="a4-field-label">Authorized Signature</span>
          {error && <span className="text-[11px] font-semibold text-rose-600">{error}</span>}
        </div>

        {resolvedSig ? (
          <div className="mt-2 space-y-2">
            <div className="flex h-24 items-center justify-center rounded border border-slate-200 bg-slate-50/50 p-2">
              <img src={resolvedSig} alt="Signature" className="max-h-20 object-contain" />
            </div>
            {mode === "edit" && (
              <button
                type="button"
                onClick={() => onChange("", undefined)}
                className="no-print inline-flex items-center gap-1 rounded border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
              >
                <Eraser className="size-3" />
                <span>Clear & Re-sign</span>
              </button>
            )}
          </div>
        ) : mode === "preview" ? (
          <div className="mt-2 flex h-20 items-end border-b border-slate-400 pb-1 text-xs italic text-slate-400">
            Not yet signed
          </div>
        ) : (
          <div className="no-print mt-2 space-y-2">
            <div className="inline-flex rounded-md border border-slate-200 bg-slate-100 p-0.5 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setTab("draw")}
                className={`inline-flex items-center gap-1 rounded px-2.5 py-1 ${tab === "draw" ? "bg-white text-[#0b2347] shadow-xs" : "text-slate-600"}`}
              >
                <PenTool className="size-3" /> Draw Signature
              </button>
              <button
                type="button"
                onClick={() => setTab("upload")}
                className={`inline-flex items-center gap-1 rounded px-2.5 py-1 ${tab === "upload" ? "bg-white text-[#0b2347] shadow-xs" : "text-slate-600"}`}
              >
                <ImagePlus className="size-3" /> Upload Image
              </button>
            </div>

            {tab === "draw" ? (
              <div className="space-y-1.5">
                <canvas
                  ref={canvasRef}
                  width={460}
                  height={120}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerUp}
                  style={{ touchAction: "none" }}
                  className="h-24 w-full cursor-crosshair rounded border border-dashed border-slate-300 bg-slate-50/80"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={applyDrawnSignature}
                    disabled={!hasStroke || savingSig}
                    className="inline-flex items-center gap-1 rounded bg-[#0b2347] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#133568] disabled:opacity-50"
                  >
                    {savingSig ? <Loader2 className="size-3 animate-spin" /> : <Check className="size-3" />}
                    <span>Apply Signature</span>
                  </button>
                  <button
                    type="button"
                    onClick={clearCanvas}
                    className="inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-100"
                  >
                    <Eraser className="size-3" /> Clear Pad
                  </button>
                </div>
              </div>
            ) : (
              <label className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded border border-dashed border-slate-300 bg-slate-50/70 p-4 text-center text-xs font-medium text-slate-600 hover:border-sky-300 hover:bg-sky-50/40">
                {savingSig ? <Loader2 className="size-5 animate-spin text-[#0284c7]" /> : <Upload className="size-5 text-[#0284c7]" />}
                <span>Click to upload PNG/JPG/WebP signature image (max 3 MB)</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={handleUploadSig}
                />
              </label>
            )}
          </div>
        )}
      </div>

      <div className="flex flex-col justify-between gap-2 border-t border-slate-200 pt-2 sm:col-span-5 sm:border-t-0 sm:border-l sm:pl-4 sm:pt-0">
        <div>
          <span className="a4-field-label">Signatory Printed Name</span>
          <div className="a4-print-value mt-1">{signerName || "—"}</div>
        </div>
        <div>
          <span className="a4-field-label">Date Signed</span>
          <div className="a4-print-value mt-1">{signedDate}</div>
        </div>
      </div>
    </div>
  );
}
