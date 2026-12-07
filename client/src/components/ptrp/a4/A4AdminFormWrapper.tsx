import { useMemo, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { A4DocumentShell, A4Page } from "./A4DocumentShell";
import { generateClientReferenceNumber, saveLocalDraft } from "./a4Helpers";
import type { A4FormStatus, A4PdfSection, A4PdfSpec, A4ViewMode } from "./types";

export interface A4AdminFormWrapperProps {
  formCode: string;
  formType: string;
  title: string;
  subtitle?: string;
  instructions?: string;
  draftStorageKey?: string;
  recordId?: number | string | null;
  status?: A4FormStatus;
  onSaveDraftPayload?: unknown;
  onClear?: () => void;
  onSubmit?: () => void | Promise<void>;
  submitting?: boolean;
  submitLabel?: string;
  pdfSections: () => A4PdfSection[];
  children: ReactNode;
}

export function A4AdminFormWrapper({
  formCode,
  formType,
  title,
  subtitle = "Official Administrative Record Document · PTR Alumni Network",
  instructions = "Complete the institutional fields below. You may preview, print an official A4 copy, export to PDF, or save directly to the database.",
  draftStorageKey,
  recordId,
  status,
  onSaveDraftPayload,
  onClear,
  onSubmit,
  submitting = false,
  submitLabel = "Save Record",
  pdfSections,
  children,
}: A4AdminFormWrapperProps) {
  const [mode, setMode] = useState<A4ViewMode>("edit");
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [referenceNumber] = useState(() =>
    recordId ? `${formCode}-${recordId}` : generateClientReferenceNumber(formCode.replace(/^PTRP-ADM-?/i, "").slice(0, 4) || "ADM"),
  );

  const issuedDate = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const resolvedStatus: A4FormStatus = status ?? (recordId ? "submitted" : "draft");

  const handleSaveDraft = () => {
    if (draftStorageKey && onSaveDraftPayload !== undefined) {
      saveLocalDraft(draftStorageKey, onSaveDraftPayload);
    }
    const stamp = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    setLastSavedAt(stamp);
    toast.success(`Administrative draft saved (${stamp}).`);
  };

  const buildPdfSpec = (): A4PdfSpec => ({
    formCode,
    title,
    subtitle,
    referenceNumber,
    status: resolvedStatus,
    issuedDate,
    sections: pdfSections(),
  });

  return (
    <A4DocumentShell
      formCode={formCode}
      formType={formType}
      title={title}
      subtitle={subtitle}
      instructions={instructions}
      referenceNumber={referenceNumber}
      status={resolvedStatus}
      issuedDate={issuedDate}
      mode={mode}
      onModeChange={setMode}
      onSaveDraft={handleSaveDraft}
      lastSavedAt={lastSavedAt}
      onClear={onClear}
      onSubmit={onSubmit}
      submitting={submitting}
      submitLabel={submitLabel}
      pdfSpec={buildPdfSpec}
      compact
    >
      <A4Page
        pageNumber={1}
        totalPages={1}
        formCode={formCode}
        title={title}
        subtitle={subtitle}
        referenceNumber={referenceNumber}
        status={resolvedStatus}
        issuedDate={issuedDate}
        instructions={instructions}
      >
        {children}
      </A4Page>
    </A4DocumentShell>
  );
}
