import { jsPDF } from "jspdf";
import { resolveMediaUrl } from "@/lib/api";
import { formatFileSize, getA4StatusMeta } from "./a4Helpers";
import type { A4PdfSpec } from "./types";

const PAGE_W = 210;
const PAGE_H = 297;
const MARGIN_X = 16;
const CONTENT_W = PAGE_W - MARGIN_X * 2;
const FOOTER_Y = 285;
const MAX_BODY_Y = 272;

const NAVY: [number, number, number] = [11, 35, 71];
const BLUE: [number, number, number] = [0, 152, 217];
const SLATE_DARK: [number, number, number] = [30, 41, 59];
const SLATE_MUTED: [number, number, number] = [100, 116, 139];
const BORDER_LIGHT: [number, number, number] = [203, 213, 225];
const BG_TINT: [number, number, number] = [244, 248, 252];

interface LoadedImage {
  dataUrl: string;
  format: "PNG" | "JPEG";
  width: number;
  height: number;
}

async function loadImageAsDataUrl(rawUrl: string): Promise<LoadedImage | null> {
  if (!rawUrl || rawUrl.startsWith("local:")) return null;
  const resolved = rawUrl.startsWith("data:") ? rawUrl : (resolveMediaUrl(rawUrl) ?? rawUrl);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    const timer = window.setTimeout(() => resolve(null), 5000);
    img.onload = () => {
      window.clearTimeout(timer);
      try {
        const canvas = document.createElement("canvas");
        const w = Math.max(1, img.naturalWidth || img.width || 300);
        const h = Math.max(1, img.naturalHeight || img.height || 300);
        canvas.width = Math.min(w, 1200);
        canvas.height = Math.round((canvas.width / w) * h);
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL("image/png");
        resolve({ dataUrl, format: "PNG", width: canvas.width, height: canvas.height });
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };
    img.src = resolved;
  });
}

function drawVectorEmblem(doc: jsPDF, x: number, y: number, size = 12): void {
  doc.setFillColor(...NAVY);
  doc.roundedRect(x, y, size, size, 2.2, 2.2, "F");
  doc.setDrawColor(...BLUE);
  doc.setLineWidth(0.5);
  doc.roundedRect(x + 0.8, y + 0.8, size - 1.6, size - 1.6, 1.6, 1.6, "S");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.text("PTR", x + size / 2, y + size / 2 + 1.1, { align: "center" });
}

export async function downloadA4FormPdf(spec: A4PdfSpec): Promise<void> {
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
    compress: true,
  });

  const basePath = (import.meta.env.BASE_URL || "/").replace(/\/?$/, "/");
  const [logoImg, portraitImg, signatureImg] = await Promise.all([
    loadImageAsDataUrl(`${basePath}ptrp-logo.svg`),
    spec.portraitUrl ? loadImageAsDataUrl(spec.portraitUrl) : Promise.resolve(null),
    spec.signatureUrl ? loadImageAsDataUrl(spec.signatureUrl) : Promise.resolve(null),
  ]);

  const statusMeta = getA4StatusMeta(spec.status);
  let y = 14;

  const drawRunningHeader = () => {
    doc.setFillColor(...NAVY);
    doc.rect(0, 0, PAGE_W, 3.5, "F");
    doc.setFillColor(...BLUE);
    doc.rect(0, 3.5, PAGE_W, 1.2, "F");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(...NAVY);
    doc.text("PTR ALUMNI NETWORK · PRIMARY TEACHER RESIDENCY PROGRAM (RWANDA)", MARGIN_X, 11.5);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...SLATE_MUTED);
    doc.text(`${spec.formCode}  |  Ref: ${spec.referenceNumber}`, PAGE_W - MARGIN_X, 11.5, { align: "right" });

    doc.setDrawColor(...BORDER_LIGHT);
    doc.setLineWidth(0.3);
    doc.line(MARGIN_X, 14, PAGE_W - MARGIN_X, 14);
    y = 20;
  };

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > MAX_BODY_Y) {
      doc.addPage("a4", "portrait");
      drawRunningHeader();
    }
  };

  // --- Page 1 Official Letterhead ---
  doc.setFillColor(...NAVY);
  doc.rect(0, 0, PAGE_W, 4, "F");
  doc.setFillColor(...BLUE);
  doc.rect(0, 4, PAGE_W, 1.4, "F");

  if (logoImg) {
    const ratio = Math.min(13 / logoImg.width, 13 / logoImg.height);
    doc.addImage(logoImg.dataUrl, logoImg.format, MARGIN_X, 10, logoImg.width * ratio, logoImg.height * ratio);
  } else {
    drawVectorEmblem(doc, MARGIN_X, 10, 12.5);
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(...NAVY);
  doc.text("PTR ALUMNI NETWORK", MARGIN_X + 16, 14.5);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...SLATE_MUTED);
  doc.text("Primary Teacher Residency Program (PTRP), Rwanda", MARGIN_X + 16, 18.8);
  doc.text("Connecting Resident Teachers · Inspiring Educational Excellence · ptrpresidenteachers100@gmail.com", MARGIN_X + 16, 22.8);

  // Status badge on top right
  doc.setDrawColor(...statusMeta.rgb);
  doc.setLineWidth(0.4);
  doc.roundedRect(PAGE_W - MARGIN_X - 36, 10.5, 36, 6.5, 1.2, 1.2, "S");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(...statusMeta.rgb);
  doc.text(statusMeta.label, PAGE_W - MARGIN_X - 18, 14.8, { align: "center" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(...SLATE_MUTED);
  doc.text(`Form Code: ${spec.formCode}`, PAGE_W - MARGIN_X, 21.5, { align: "right" });

  doc.setDrawColor(...NAVY);
  doc.setLineWidth(0.5);
  doc.line(MARGIN_X, 27, PAGE_W - MARGIN_X, 27);

  // Document Title Banner Box + Optional Portrait Frame
  y = 32;
  const headerBoxW = portraitImg ? CONTENT_W - 32 : CONTENT_W;
  doc.setFillColor(...BG_TINT);
  doc.setDrawColor(...BORDER_LIGHT);
  doc.setLineWidth(0.35);
  doc.roundedRect(MARGIN_X, y, headerBoxW, 25, 1.5, 1.5, "FD");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(13.5);
  doc.setTextColor(...NAVY);
  const titleLines = doc.splitTextToSize(spec.title.toUpperCase(), headerBoxW - 8);
  doc.text(titleLines, MARGIN_X + 4, y + 6.5);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...SLATE_MUTED);
  doc.text(`Reference No.: ${spec.referenceNumber}    |    Date: ${spec.issuedDate}`, MARGIN_X + 4, y + 16);
  if (spec.applicantName || spec.applicantEmail) {
    const who = [spec.applicantName, spec.applicantEmail].filter(Boolean).join(" · ");
    doc.text(doc.splitTextToSize(`Applicant / Record: ${who}`, headerBoxW - 8)[0] || "", MARGIN_X + 4, y + 21);
  }

  if (portraitImg) {
    const boxX = PAGE_W - MARGIN_X - 28;
    doc.setDrawColor(...BORDER_LIGHT);
    doc.setFillColor(255, 255, 255);
    doc.rect(boxX, y, 28, 33, "FD");
    const r = Math.min(26 / portraitImg.width, 31 / portraitImg.height);
    const dw = portraitImg.width * r;
    const dh = portraitImg.height * r;
    doc.addImage(portraitImg.dataUrl, portraitImg.format, boxX + (28 - dw) / 2, y + (33 - dh) / 2, dw, dh);
    y += 37;
  } else {
    y += 30;
  }

  // --- Form Sections ---
  for (const section of spec.sections) {
    ensureSpace(18);
    doc.setFillColor(...NAVY);
    doc.rect(MARGIN_X, y, CONTENT_W, 6.5, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(255, 255, 255);
    doc.text(section.title.toUpperCase(), MARGIN_X + 3, y + 4.4);
    y += 9;

    // Two-column or full-width fields
    if (section.fields && section.fields.length > 0) {
      let col = 0;
      let rowMaxH = 0;
      const halfW = (CONTENT_W - 4) / 2;

      const flushRow = () => {
        if (rowMaxH > 0) {
          y += rowMaxH + 2;
          rowMaxH = 0;
          col = 0;
        }
      };

      for (const field of section.fields) {
        const isFull = Boolean(field.fullWidth);
        if (isFull && col === 1) flushRow();
        const boxW = isFull ? CONTENT_W : halfW;
        const valText = field.value?.trim() || "—";
        const valLines = doc.splitTextToSize(valText, boxW - 5);
        const boxH = Math.max(10.5, 5.5 + valLines.length * 4);

        if (col === 0) {
          ensureSpace(boxH + 3);
        }

        const x = col === 0 ? MARGIN_X : MARGIN_X + halfW + 4;
        doc.setDrawColor(...BORDER_LIGHT);
        doc.setLineWidth(0.25);
        doc.setFillColor(255, 255, 255);
        doc.rect(x, y, boxW, boxH, "FD");

        doc.setFont("helvetica", "bold");
        doc.setFontSize(7);
        doc.setTextColor(...SLATE_MUTED);
        doc.text(field.label.toUpperCase(), x + 2.5, y + 3.8);

        doc.setFont("helvetica", "normal");
        doc.setFontSize(8.8);
        doc.setTextColor(...SLATE_DARK);
        doc.text(valLines, x + 2.5, y + 8);

        rowMaxH = Math.max(rowMaxH, boxH);
        if (isFull) {
          flushRow();
        } else if (col === 1) {
          flushRow();
        } else {
          col = 1;
        }
      }
      flushRow();
    }

    // Long text paragraphs
    if (section.paragraphs && section.paragraphs.length > 0) {
      for (const para of section.paragraphs) {
        const lines = doc.splitTextToSize(para.text?.trim() || "—", CONTENT_W - 6);
        const blockH = Math.max(12, 6.5 + lines.length * 4.1);
        ensureSpace(blockH + 3);
        doc.setDrawColor(...BORDER_LIGHT);
        doc.setLineWidth(0.25);
        doc.rect(MARGIN_X, y, CONTENT_W, blockH, "S");
        if (para.label) {
          doc.setFont("helvetica", "bold");
          doc.setFontSize(7.2);
          doc.setTextColor(...SLATE_MUTED);
          doc.text(para.label.toUpperCase(), MARGIN_X + 3, y + 4.2);
        }
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8.8);
        doc.setTextColor(...SLATE_DARK);
        doc.text(lines, MARGIN_X + 3, y + (para.label ? 8.5 : 5));
        y += blockH + 2.5;
      }
    }

    // Repeatable tables
    if (section.table && section.table.columns.length > 0) {
      const cols = section.table.columns;
      const colW = CONTENT_W / cols.length;
      const rows = section.table.rows.length > 0 ? section.table.rows : [cols.map(() => "—")];

      const drawTableHeader = () => {
        ensureSpace(14);
        doc.setFillColor(...BG_TINT);
        doc.setDrawColor(...BORDER_LIGHT);
        doc.rect(MARGIN_X, y, CONTENT_W, 6.8, "FD");
        doc.setFont("helvetica", "bold");
        doc.setFontSize(7.2);
        doc.setTextColor(...NAVY);
        cols.forEach((c, idx) => {
          doc.text(doc.splitTextToSize(c.toUpperCase(), colW - 3)[0] || "", MARGIN_X + idx * colW + 2, y + 4.5);
        });
        y += 6.8;
      };

      drawTableHeader();
      for (const row of rows) {
        const cellLines = cols.map((_, idx) => doc.splitTextToSize((row[idx] || "—").trim() || "—", colW - 3));
        const maxLines = Math.max(1, ...cellLines.map((l) => l.length));
        const rowH = Math.max(7, 3 + maxLines * 3.8);
        if (y + rowH > MAX_BODY_Y) {
          doc.addPage("a4", "portrait");
          drawRunningHeader();
          drawTableHeader();
        }
        cols.forEach((_, idx) => {
          doc.setDrawColor(...BORDER_LIGHT);
          doc.rect(MARGIN_X + idx * colW, y, colW, rowH, "S");
          doc.setFont("helvetica", "normal");
          doc.setFontSize(8.2);
          doc.setTextColor(...SLATE_DARK);
          doc.text(cellLines[idx], MARGIN_X + idx * colW + 2, y + 4.5);
        });
        y += rowH;
      }
      y += 3.5;
    }

    y += 2;
  }

  // --- Supporting Attachments Manifest ---
  if (spec.attachments && spec.attachments.length > 0) {
    ensureSpace(22);
    doc.setFillColor(...NAVY);
    doc.rect(MARGIN_X, y, CONTENT_W, 6.5, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(255, 255, 255);
    doc.text("ATTACHED SUPPORTING DOCUMENTS", MARGIN_X + 3, y + 4.4);
    y += 8.5;

    for (const att of spec.attachments) {
      ensureSpace(7.5);
      doc.setDrawColor(...BORDER_LIGHT);
      doc.rect(MARGIN_X, y, CONTENT_W, 6.8, "S");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.setTextColor(...SLATE_DARK);
      doc.text(att.originalFilename.slice(0, 52), MARGIN_X + 2.5, y + 4.5);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.5);
      doc.setTextColor(...SLATE_MUTED);
      doc.text(
        `${att.fieldName} · ${att.mimeType} · ${formatFileSize(att.size)}`,
        PAGE_W - MARGIN_X - 2.5,
        y + 4.5,
        { align: "right" },
      );
      y += 6.8;
    }
    y += 4;
  }

  // --- Review Notes (when reviewed by admin) ---
  if (spec.reviewNotes) {
    const notesLines = doc.splitTextToSize(spec.reviewNotes, CONTENT_W - 6);
    const boxH = Math.max(13, 7 + notesLines.length * 4);
    ensureSpace(boxH + 4);
    doc.setFillColor(254, 249, 235);
    doc.setDrawColor(245, 158, 11);
    doc.rect(MARGIN_X, y, CONTENT_W, boxH, "FD");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.setTextColor(180, 83, 9);
    doc.text("ADMINISTRATIVE REVIEW NOTES", MARGIN_X + 3, y + 4.5);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(...SLATE_DARK);
    doc.text(notesLines, MARGIN_X + 3, y + 9);
    y += boxH + 4;
  }

  // --- Declaration & Official Signature Block (kept unbroken together) ---
  if (spec.declarationText || spec.signatureUrl || spec.signerName) {
    const declLines = spec.declarationText
      ? doc.splitTextToSize(spec.declarationText, CONTENT_W - 10)
      : [];
    const blockH = (declLines.length > 0 ? 10 + declLines.length * 3.8 : 0) + 28;
    ensureSpace(blockH + 4);

    if (declLines.length > 0) {
      const dh = 8 + declLines.length * 3.8;
      doc.setFillColor(...BG_TINT);
      doc.setDrawColor(...BORDER_LIGHT);
      doc.rect(MARGIN_X, y, CONTENT_W, dh, "FD");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.setTextColor(...NAVY);
      doc.text(spec.declarationAccepted ? "[X] DECLARATION CONFIRMED" : "[ ] DECLARATION PENDING", MARGIN_X + 3, y + 4.5);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(...SLATE_DARK);
      doc.text(declLines, MARGIN_X + 3, y + 8.5);
      y += dh + 3;
    }

    doc.setDrawColor(...BORDER_LIGHT);
    doc.rect(MARGIN_X, y, CONTENT_W, 25, "S");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.setTextColor(...SLATE_MUTED);
    doc.text("AUTHORIZED SIGNATURE", MARGIN_X + 3, y + 4.5);
    doc.text("SIGNATORY NAME & DATE", MARGIN_X + CONTENT_W * 0.56, y + 4.5);

    if (signatureImg) {
      const sr = Math.min(62 / signatureImg.width, 16 / signatureImg.height);
      doc.addImage(
        signatureImg.dataUrl,
        signatureImg.format,
        MARGIN_X + 4,
        y + 6.5,
        signatureImg.width * sr,
        signatureImg.height * sr,
      );
    } else {
      doc.setDrawColor(...BORDER_LIGHT);
      doc.line(MARGIN_X + 4, y + 19, MARGIN_X + CONTENT_W * 0.5, y + 19);
    }

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(...SLATE_DARK);
    doc.text(spec.signerName || spec.applicantName || "____________________________", MARGIN_X + CONTENT_W * 0.56, y + 12);
    doc.setFontSize(8);
    doc.setTextColor(...SLATE_MUTED);
    doc.text(`Date: ${spec.signedDate || spec.issuedDate}`, MARGIN_X + CONTENT_W * 0.56, y + 18.5);
  }

  // --- Stamp Consistent Page Numbers & Institutional Footer Across All Pages ---
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i += 1) {
    doc.setPage(i);
    doc.setDrawColor(...BORDER_LIGHT);
    doc.setLineWidth(0.3);
    doc.line(MARGIN_X, FOOTER_Y - 5, PAGE_W - MARGIN_X, FOOTER_Y - 5);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(...SLATE_MUTED);
    doc.text(
      `PTR Alumni Network · Primary Teacher Residency Program, Rwanda · Ref: ${spec.referenceNumber}`,
      MARGIN_X,
      FOOTER_Y,
    );
    doc.setFont("helvetica", "bold");
    doc.text(`Page ${i} of ${pageCount}`, PAGE_W - MARGIN_X, FOOTER_Y, { align: "right" });
  }

  const safeRef = spec.referenceNumber.replace(/[^a-zA-Z0-9_-]/g, "");
  const safeCode = spec.formCode.replace(/[^a-zA-Z0-9_-]/g, "");
  doc.save(`${safeCode}-${safeRef}.pdf`);
}
