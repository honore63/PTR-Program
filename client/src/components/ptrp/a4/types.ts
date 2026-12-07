export type A4FormStatus = "draft" | "submitted" | "under_review" | "approved" | "rejected";
export type A4ViewMode = "edit" | "preview";

export interface A4Attachment {
  id?: number;
  fieldName: string;
  originalFilename: string;
  url: string;
  mimeType: string;
  size: number;
  previewDataUrl?: string;
  isLocalOnly?: boolean;
}

export interface A4PdfField {
  label: string;
  value: string;
  fullWidth?: boolean;
}

export interface A4PdfTable {
  columns: string[];
  rows: string[][];
}

export interface A4PdfSection {
  title: string;
  fields?: A4PdfField[];
  paragraphs?: { label?: string; text: string }[];
  table?: A4PdfTable;
}

export interface A4PdfSpec {
  formCode: string;
  title: string;
  subtitle?: string;
  referenceNumber: string;
  status: A4FormStatus;
  issuedDate: string;
  applicantName?: string;
  applicantEmail?: string;
  portraitUrl?: string | null;
  signatureUrl?: string | null;
  signerName?: string;
  signedDate?: string;
  declarationText?: string;
  declarationAccepted?: boolean;
  sections: A4PdfSection[];
  attachments?: A4Attachment[];
  reviewNotes?: string | null;
}

export interface A4SubmissionRecord {
  id: number;
  referenceNumber: string;
  formType: string;
  formTitle: string;
  userId?: number | null;
  submitterName?: string | null;
  submitterEmail?: string | null;
  status: A4FormStatus;
  payload: Record<string, any>;
  signatureUrl?: string | null;
  linkedEntityType?: string | null;
  linkedEntityId?: number | null;
  submittedAt?: string | null;
  reviewedAt?: string | null;
  reviewerName?: string | null;
  reviewNotes?: string | null;
  createdAt?: string;
  updatedAt?: string;
  attachmentCount?: number;
  attachments?: A4Attachment[];
}
