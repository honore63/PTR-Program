import { useMemo } from "react";
import { A4DocumentShell, A4Page } from "./A4DocumentShell";
import { A4Section } from "./A4Fields";
import { formatFileSize, getA4AttachmentPreviewSrc } from "./a4Helpers";
import { resolveMediaUrl } from "@/lib/api";
import type { A4PdfField, A4PdfSection, A4PdfSpec, A4SubmissionRecord } from "./types";

const FORM_CODE_MAP: Record<string, string> = {
  resident_registration: "PTRP-FORM-01",
  contact_inquiry: "PTRP-FORM-02",
  alumni_membership: "PTRP-FORM-03",
  portal_profile: "PTRP-FORM-04",
};

function prettifyKey(key: string): string {
  return key
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .replace(/^\w/, (c) => c.toUpperCase());
}

export function buildPdfSpecFromSubmission(record: A4SubmissionRecord): A4PdfSpec {
  const payload = record.payload || {};
  const formCode = FORM_CODE_MAP[record.formType] || "PTRP-DOC";
  const issuedDate = (record.submittedAt || record.updatedAt || record.createdAt || new Date().toISOString()).slice(0, 10);

  const simpleFields: A4PdfField[] = [];
  const longParagraphs: { label?: string; text: string }[] = [];
  const extraSections: A4PdfSection[] = [];

  for (const [key, value] of Object.entries(payload)) {
    if (["photoUrl", "signatureUrl", "website", "submissionKey", "consent", "declarationAccepted"].includes(key)) {
      continue;
    }
    if (Array.isArray(value)) {
      if (value.length > 0 && typeof value[0] === "object" && value[0] !== null) {
        const cols = Object.keys(value[0]);
        extraSections.push({
          title: prettifyKey(key),
          table: {
            columns: cols.map(prettifyKey),
            rows: value.map((row: Record<string, any>) => cols.map((c) => String(row[c] ?? "—"))),
          },
        });
      } else if (value.length > 0) {
        simpleFields.push({ label: prettifyKey(key), value: value.join(", "), fullWidth: true });
      }
      continue;
    }
    if (typeof value === "object" && value !== null) continue;
    const str = String(value ?? "").trim();
    if (!str) continue;
    if (str.length > 110 || str.includes("\n")) {
      longParagraphs.push({ label: prettifyKey(key), text: str });
    } else {
      simpleFields.push({ label: prettifyKey(key), value: str });
    }
  }

  const sections: A4PdfSection[] = [];
  if (simpleFields.length > 0) {
    sections.push({ title: "Submitted Form Details", fields: simpleFields });
  }
  if (longParagraphs.length > 0) {
    sections.push({ title: "Written Responses & Statements", paragraphs: longParagraphs });
  }
  sections.push(...extraSections);

  return {
    formCode,
    title: record.formTitle || prettifyKey(record.formType),
    referenceNumber: record.referenceNumber,
    status: record.status,
    issuedDate,
    applicantName: record.submitterName || payload.fullName || payload.name || undefined,
    applicantEmail: record.submitterEmail || payload.email || undefined,
    portraitUrl: typeof payload.photoUrl === "string" ? payload.photoUrl : undefined,
    signatureUrl: record.signatureUrl || (typeof payload.signatureUrl === "string" ? payload.signatureUrl : undefined),
    signerName: record.submitterName || payload.fullName || payload.name || undefined,
    signedDate: issuedDate,
    declarationText:
      payload.consent !== undefined || payload.declarationAccepted !== undefined
        ? "Applicant confirmed institutional declaration and information accuracy."
        : undefined,
    declarationAccepted: Boolean(payload.consent ?? payload.declarationAccepted ?? true),
    sections,
    attachments: record.attachments || [],
    reviewNotes: record.reviewNotes,
  };
}

export function A4SubmissionDocumentView({ record }: { record: A4SubmissionRecord }) {
  const pdfSpec = useMemo(() => buildPdfSpecFromSubmission(record), [record]);
  const portraitSrc = pdfSpec.portraitUrl ? (resolveMediaUrl(pdfSpec.portraitUrl) ?? pdfSpec.portraitUrl) : null;
  const sigSrc = pdfSpec.signatureUrl ? (resolveMediaUrl(pdfSpec.signatureUrl) ?? pdfSpec.signatureUrl) : null;

  return (
    <A4DocumentShell
      formCode={pdfSpec.formCode}
      formType={record.formType}
      title={pdfSpec.title}
      referenceNumber={pdfSpec.referenceNumber}
      status={pdfSpec.status}
      issuedDate={pdfSpec.issuedDate}
      readOnly
      compact
      pdfSpec={pdfSpec}
    >
      <A4Page
        pageNumber={1}
        totalPages={1}
        formCode={pdfSpec.formCode}
        title={pdfSpec.title}
        referenceNumber={pdfSpec.referenceNumber}
        status={pdfSpec.status}
        issuedDate={pdfSpec.issuedDate}
        rightSlot={
          portraitSrc ? (
            <div className="a4-passport-box h-28 w-22">
              <img src={portraitSrc} alt="Applicant portrait" className="h-full w-full object-cover" />
            </div>
          ) : undefined
        }
      >
        {pdfSpec.sections.map((section, idx) => (
          <A4Section key={section.title + idx} number={idx + 1} title={section.title}>
            {section.fields && section.fields.length > 0 && (
              <div className="grid gap-3 sm:grid-cols-2">
                {section.fields.map((field, fIdx) => (
                  <div key={fIdx} className={field.fullWidth ? "sm:col-span-2" : ""}>
                    <span className="a4-field-label">{field.label}</span>
                    <div className="a4-print-value">{field.value}</div>
                  </div>
                ))}
              </div>
            )}

            {section.paragraphs && section.paragraphs.length > 0 && (
              <div className="space-y-3">
                {section.paragraphs.map((p, pIdx) => (
                  <div key={pIdx}>
                    {p.label && <span className="a4-field-label">{p.label}</span>}
                    <div className="a4-print-value whitespace-pre-wrap leading-relaxed">{p.text}</div>
                  </div>
                ))}
              </div>
            )}

            {section.table && section.table.columns.length > 0 && (
              <div className="overflow-x-auto">
                <table className="a4-table">
                  <thead>
                    <tr>
                      {section.table.columns.map((c, cIdx) => (
                        <th key={cIdx}>{c}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {section.table.rows.map((row, rIdx) => (
                      <tr key={rIdx}>
                        {row.map((cell, cIdx) => (
                          <td key={cIdx} className="text-xs text-slate-800">{cell}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </A4Section>
        ))}

        {record.attachments && record.attachments.length > 0 && (
          <A4Section title="Attached Supporting Documents">
            <div className="grid gap-2 sm:grid-cols-2">
              {record.attachments.map((att, idx) => {
                const href = getA4AttachmentPreviewSrc(att) || att.url;
                return (
                  <a
                    key={idx}
                    href={href}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-between gap-2 rounded border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs hover:border-sky-300 hover:bg-sky-50"
                  >
                    <span className="truncate font-semibold text-[#0b2347]">{att.originalFilename}</span>
                    <span className="shrink-0 text-[11px] text-slate-500">{formatFileSize(att.size)}</span>
                  </a>
                );
              })}
            </div>
          </A4Section>
        )}

        {(sigSrc || pdfSpec.reviewNotes) && (
          <A4Section title="Verification & Signature">
            {pdfSpec.reviewNotes && (
              <div className="rounded border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                <strong className="block uppercase tracking-wider text-[10px]">Administrator Review Notes</strong>
                <p className="mt-1 whitespace-pre-wrap">{pdfSpec.reviewNotes}</p>
              </div>
            )}
            {sigSrc && (
              <div className="flex flex-wrap items-end justify-between gap-4 border-t border-slate-200 pt-3">
                <div>
                  <span className="a4-field-label">Authorized Signature</span>
                  <div className="mt-1 rounded border border-slate-200 bg-white p-2">
                    <img src={sigSrc} alt="Signature" className="max-h-20 object-contain" />
                  </div>
                </div>
                <div className="text-xs text-slate-600">
                  <div><strong>Signatory:</strong> {pdfSpec.signerName || "Submitted digitally"}</div>
                  <div><strong>Date:</strong> {pdfSpec.signedDate}</div>
                </div>
              </div>
            )}
          </A4Section>
        )}
      </A4Page>
    </A4DocumentShell>
  );
}
