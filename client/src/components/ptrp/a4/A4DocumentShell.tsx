import {
  createContext,
  useContext,
  useState,
  type ReactNode,
} from "react";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Edit3,
  Eye,
  FileCheck2,
  Files,
  Loader2,
  Maximize2,
  Minimize2,
  Printer,
  RotateCcw,
  Save,
  Send,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { BrandMark } from "../BrandMark";
import { ConfirmDialog } from "../DesignSystem";
import { getA4StatusMeta } from "./a4Helpers";
import { downloadA4FormPdf } from "./a4PdfGenerator";
import type { A4FormStatus, A4PdfSpec, A4ViewMode } from "./types";

interface A4ContextValue {
  mode: A4ViewMode;
  formType: string;
}

const A4FormContext = createContext<A4ContextValue>({
  mode: "edit",
  formType: "general",
});

export function useA4FormContext() {
  return useContext(A4FormContext);
}

export interface A4DocumentShellProps {
  formCode: string;
  formType: string;
  title: string;
  subtitle?: string;
  instructions?: string;
  referenceNumber: string;
  status: A4FormStatus;
  issuedDate?: string;
  mode?: A4ViewMode;
  onModeChange?: (mode: A4ViewMode) => void;
  currentPage?: number;
  totalPages?: number;
  onPageChange?: (page: number) => void;
  pageLabels?: string[];
  showAllPages?: boolean;
  onShowAllPagesChange?: (showAll: boolean) => void;
  onSaveDraft?: () => void | Promise<void>;
  savingDraft?: boolean;
  lastSavedAt?: string | null;
  onClear?: () => void;
  onSubmit?: () => void | Promise<void>;
  submitting?: boolean;
  submitLabel?: string;
  uploadTargetId?: string;
  onUploadClick?: () => void;
  pdfSpec: A4PdfSpec | (() => A4PdfSpec);
  compact?: boolean;
  readOnly?: boolean;
  extraToolbarActions?: ReactNode;
  children: ReactNode;
}

export function A4DocumentShell({
  formCode,
  formType,
  title,
  instructions,
  referenceNumber,
  status,
  issuedDate,
  mode: controlledMode,
  onModeChange,
  currentPage = 1,
  totalPages = 1,
  onPageChange,
  pageLabels,
  showAllPages = false,
  onShowAllPagesChange,
  onSaveDraft,
  savingDraft = false,
  lastSavedAt,
  onClear,
  onSubmit,
  submitting = false,
  submitLabel = "Submit Form",
  uploadTargetId,
  onUploadClick,
  pdfSpec,
  compact = false,
  readOnly = false,
  extraToolbarActions,
  children,
}: A4DocumentShellProps) {
  const [internalMode, setInternalMode] = useState<A4ViewMode>(readOnly ? "preview" : "edit");
  const mode = readOnly ? "preview" : (controlledMode ?? internalMode);
  const setMode = (next: A4ViewMode) => {
    if (readOnly) return;
    if (onModeChange) onModeChange(next);
    else setInternalMode(next);
  };

  const [fitMobile, setFitMobile] = useState(true);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);

  const statusMeta = getA4StatusMeta(status);

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPdf = async () => {
    setExportingPdf(true);
    try {
      const resolvedSpec = typeof pdfSpec === "function" ? pdfSpec() : pdfSpec;
      await downloadA4FormPdf(resolvedSpec);
      toast.success(`Downloaded A4 PDF (${resolvedSpec.formCode}-${resolvedSpec.referenceNumber}.pdf).`);
    } catch (err: any) {
      toast.error(err?.message || "Could not generate the A4 PDF.");
    } finally {
      setExportingPdf(false);
    }
  };

  const handleUploadScroll = () => {
    if (onUploadClick) {
      onUploadClick();
      return;
    }
    if (uploadTargetId) {
      if (totalPages > 1 && onShowAllPagesChange && !showAllPages) {
        onShowAllPagesChange(true);
      }
      window.setTimeout(() => {
        const el = document.getElementById(uploadTargetId);
        el?.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 60);
    }
  };

  return (
    <A4FormContext.Provider value={{ mode, formType }}>
      <div className={`a4-workspace ${compact ? "a4-workspace-compact" : ""}`}>
        {/* Paper Interaction Toolbar — excluded from print output */}
        <div className="a4-toolbar no-print" role="toolbar" aria-label="Document Form Controls">
          <div className="a4-toolbar-top">
            <div className="a4-toolbar-meta">
              <span className="a4-code-chip">{formCode}</span>
              <span className="a4-ref-chip" title="Document Reference Number">
                <FileCheck2 className="size-3.5 text-[#0284c7]" />
                <span>Ref: {referenceNumber}</span>
              </span>
              <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold tracking-wider ${statusMeta.badgeClass}`}>
                {statusMeta.label}
              </span>
              {lastSavedAt && (
                <span className="text-[11px] font-medium text-slate-500">
                  Draft saved {lastSavedAt}
                </span>
              )}
              {issuedDate && !lastSavedAt && (
                <span className="hidden text-[11px] font-medium text-slate-500 sm:inline">
                  Date: {issuedDate}
                </span>
              )}
            </div>

            <div className="a4-toolbar-actions">
              {!readOnly && (
                <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100/90 p-0.5">
                  <button
                    type="button"
                    onClick={() => setMode("edit")}
                    className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold transition ${
                      mode === "edit"
                        ? "bg-white text-[#0b2347] shadow-xs"
                        : "text-slate-600 hover:text-[#0b2347]"
                    }`}
                  >
                    <Edit3 className="size-3.5" />
                    <span>Edit / Fill</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode("preview")}
                    className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold transition ${
                      mode === "preview"
                        ? "bg-white text-[#0b2347] shadow-xs"
                        : "text-slate-600 hover:text-[#0b2347]"
                    }`}
                  >
                    <Eye className="size-3.5" />
                    <span>Preview</span>
                  </button>
                </div>
              )}

              {onSaveDraft && !readOnly && (
                <button
                  type="button"
                  onClick={onSaveDraft}
                  disabled={savingDraft}
                  className="a4-tool-btn"
                >
                  {savingDraft ? <Loader2 className="size-3.5 animate-spin" /> : <Save className="size-3.5" />}
                  <span>{savingDraft ? "Saving..." : "Save Draft"}</span>
                </button>
              )}

              {(uploadTargetId || onUploadClick) && !readOnly && (
                <button
                  type="button"
                  onClick={handleUploadScroll}
                  className="a4-tool-btn"
                >
                  <Upload className="size-3.5" />
                  <span>Upload Documents</span>
                </button>
              )}

              {onClear && !readOnly && (
                <button
                  type="button"
                  onClick={() => setConfirmClearOpen(true)}
                  className="a4-tool-btn text-rose-700 hover:border-rose-200 hover:bg-rose-50"
                >
                  <RotateCcw className="size-3.5" />
                  <span>Clear Form</span>
                </button>
              )}

              <button
                type="button"
                onClick={handlePrint}
                className="a4-tool-btn"
              >
                <Printer className="size-3.5" />
                <span>Print</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadPdf}
                disabled={exportingPdf}
                className="a4-tool-btn a4-tool-btn-accent"
              >
                {exportingPdf ? <Loader2 className="size-3.5 animate-spin" /> : <Download className="size-3.5" />}
                <span>{exportingPdf ? "Generating PDF..." : "Download PDF"}</span>
              </button>

              {onSubmit && !readOnly && (
                <button
                  type="button"
                  onClick={onSubmit}
                  disabled={submitting}
                  className="a4-tool-btn a4-tool-btn-primary"
                >
                  {submitting ? <Loader2 className="size-3.5 animate-spin" /> : <Send className="size-3.5" />}
                  <span>{submitting ? "Submitting..." : submitLabel}</span>
                </button>
              )}

              {extraToolbarActions}
            </div>
          </div>

          {(totalPages > 1 || instructions) && (
            <div className="a4-toolbar-sub">
              {instructions && (
                <p className="text-[11.5px] leading-snug text-slate-600">{instructions}</p>
              )}

              <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
                <button
                  type="button"
                  onClick={() => setFitMobile((v) => !v)}
                  className="a4-tool-btn-mini md:hidden"
                  title={fitMobile ? "Switch to full A4 horizontal scroll" : "Fit sheet to screen"}
                >
                  {fitMobile ? <Maximize2 className="size-3" /> : <Minimize2 className="size-3" />}
                  <span>{fitMobile ? "Full A4 Width" : "Fit Screen"}</span>
                </button>

                {totalPages > 1 && onPageChange && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      disabled={showAllPages || currentPage <= 1}
                      onClick={() => onPageChange(Math.max(1, currentPage - 1))}
                      className="a4-tool-btn-mini disabled:opacity-40"
                    >
                      <ChevronLeft className="size-3.5" />
                      <span>Prev</span>
                    </button>

                    <div className="flex items-center gap-1">
                      {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((pageNum) => (
                        <button
                          key={pageNum}
                          type="button"
                          onClick={() => {
                            onShowAllPagesChange?.(false);
                            onPageChange(pageNum);
                          }}
                          className={`rounded-md px-2 py-1 text-[11px] font-bold transition ${
                            !showAllPages && currentPage === pageNum
                              ? "bg-[#0b2347] text-white"
                              : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                          }`}
                        >
                          {pageLabels?.[pageNum - 1] ? `P${pageNum}: ${pageLabels[pageNum - 1]}` : `Page ${pageNum}`}
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      disabled={showAllPages || currentPage >= totalPages}
                      onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
                      className="a4-tool-btn-mini disabled:opacity-40"
                    >
                      <span>Next</span>
                      <ChevronRight className="size-3.5" />
                    </button>

                    {onShowAllPagesChange && (
                      <button
                        type="button"
                        onClick={() => onShowAllPagesChange(!showAllPages)}
                        className={`a4-tool-btn-mini ${showAllPages ? "bg-[#0284c7] text-white border-[#0284c7]" : ""}`}
                      >
                        <Files className="size-3" />
                        <span>{showAllPages ? "Single Page View" : `All ${totalPages} Pages`}</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Printable A4 Paper Canvas */}
        <div
          className={`a4-desk ${fitMobile ? "a4-desk-fit" : "a4-desk-scroll"}`}
          data-mode={mode}
        >
          <div className="a4-print-root">
            {children}
          </div>
        </div>

        <ConfirmDialog
          open={confirmClearOpen}
          title="Clear Form Document?"
          description={`Are you sure you want to clear all entered fields and unsaved entries on "${title}"? This action resets the active form copy.`}
          confirmLabel="Yes, Clear Form"
          tone="danger"
          onCancel={() => setConfirmClearOpen(false)}
          onConfirm={() => {
            setConfirmClearOpen(false);
            onClear?.();
            toast.info("Form fields have been cleared.");
          }}
        />
      </div>
    </A4FormContext.Provider>
  );
}

export interface A4PageProps {
  pageNumber: number;
  totalPages: number;
  formCode: string;
  title: string;
  subtitle?: string;
  referenceNumber: string;
  status: A4FormStatus;
  issuedDate?: string;
  instructions?: string;
  visible?: boolean;
  rightSlot?: ReactNode;
  children: ReactNode;
}

export function A4Page({
  pageNumber,
  totalPages,
  formCode,
  title,
  subtitle,
  referenceNumber,
  status,
  issuedDate,
  instructions,
  visible = true,
  rightSlot,
  children,
}: A4PageProps) {
  const statusMeta = getA4StatusMeta(status);
  const displayDate = issuedDate || new Date().toISOString().slice(0, 10);

  return (
    <article
      className={`a4-sheet ${visible ? "" : "a4-sheet-screen-hidden"}`}
      aria-label={`${title} — Page ${pageNumber} of ${totalPages}`}
    >
      {/* Top Official Accent Band */}
      <div className="a4-sheet-accent-bar" aria-hidden="true" />

      {/* Page Header */}
      {pageNumber === 1 ? (
        <header className="a4-letterhead">
          <div className="a4-letterhead-top">
            <div className="a4-letterhead-brand">
              <BrandMark asLink={false} />
              <div className="a4-letterhead-org">
                <p className="a4-org-sub">Primary Teacher Residency Program (PTRP), Rwanda</p>
                <p className="a4-org-contact">
                  Connecting Resident Teachers, Inspiring Educational Excellence · ptrpresidenteachers100@gmail.com · Kigali / Rwanda
                </p>
              </div>
            </div>

            <div className="a4-letterhead-stamp">
              <span className={`inline-flex items-center rounded border px-2 py-0.5 text-[10px] font-bold tracking-wider ${statusMeta.badgeClass}`}>
                {statusMeta.label}
              </span>
              <div className="a4-doc-meta-line">Form: <strong>{formCode}</strong></div>
              <div className="a4-doc-meta-line">Ref: <strong>{referenceNumber}</strong></div>
              <div className="a4-doc-meta-line">Date: <strong>{displayDate}</strong></div>
            </div>
          </div>

          <div className="a4-title-band">
            <div className="min-w-0 flex-1">
              <h2 className="a4-doc-title">{title}</h2>
              {subtitle && <p className="a4-doc-subtitle">{subtitle}</p>}
              {instructions && (
                <p className="a4-doc-instructions">
                  <strong>Instructions:</strong> {instructions}
                </p>
              )}
            </div>
            {rightSlot && <div className="shrink-0">{rightSlot}</div>}
          </div>
        </header>
      ) : (
        <header className="a4-running-header">
          <div>
            <strong>PTR Alumni Network</strong> · {title}
          </div>
          <div>
            Form {formCode} · Ref: <strong>{referenceNumber}</strong>
          </div>
        </header>
      )}

      {/* Main Document Content */}
      <div className="a4-sheet-body">
        {children}
      </div>

      {/* Institutional Footer */}
      <footer className="a4-sheet-footer">
        <div>
          PTR Alumni Network · Primary Teacher Residency Program (PTRP), Rwanda · Ref: {referenceNumber}
        </div>
        <div className="font-semibold">
          Page {pageNumber} of {totalPages}
        </div>
      </footer>
    </article>
  );
}
