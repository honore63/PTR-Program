import { describe, expect, it } from "vitest";
import {
  dataUrlToBase64Payload,
  formatFileSize,
  generateClientReferenceNumber,
  getA4StatusMeta,
  validateA4UploadFile,
} from "./a4Helpers";

describe("A4 form helpers", () => {
  it("generates structured institutional reference numbers", () => {
    const ref = generateClientReferenceNumber("reg");
    expect(ref).toMatch(/^PTRP-REG-\d{4}-[A-Z2-9]{6}$/);
  });

  it("formats byte sizes cleanly", () => {
    expect(formatFileSize(512)).toBe("512 B");
    expect(formatFileSize(2048)).toBe("2.0 KB");
    expect(formatFileSize(2 * 1024 * 1024)).toBe("2.00 MB");
  });

  it("validates upload MIME types and file size limits", () => {
    const validPdf = new File(["%PDF-1.4"], "certificate.pdf", { type: "application/pdf" });
    expect(validateA4UploadFile(validPdf)).toBeNull();
    expect(validateA4UploadFile(validPdf, { imagesOnly: true })).toContain("image");

    const invalidType = new File(["abc"], "script.exe", { type: "application/x-msdownload" });
    expect(validateA4UploadFile(invalidType)).toContain("Unsupported");

    const emptyFile = new File([], "empty.png", { type: "image/png" });
    expect(validateA4UploadFile(emptyFile, { imagesOnly: true })).toContain("empty");
  });

  it("extracts base64 payload from PNG data URL", () => {
    const sample = "data:image/png;base64,SGVsbG8=";
    const parsed = dataUrlToBase64Payload(sample, "sig.png");
    expect(parsed.mimeType).toBe("image/png");
    expect(parsed.base64).toBe("SGVsbG8=");
    expect(parsed.size).toBe(5);
    expect(parsed.filename).toBe("sig.png");
  });

  it("returns distinct labels and classes for every submission status", () => {
    expect(getA4StatusMeta("draft").label).toBe("DRAFT COPY");
    expect(getA4StatusMeta("submitted").label).toBe("SUBMITTED");
    expect(getA4StatusMeta("under_review").label).toBe("UNDER REVIEW");
    expect(getA4StatusMeta("approved").label).toBe("APPROVED");
    expect(getA4StatusMeta("rejected").label).toBe("REJECTED");
  });
});
