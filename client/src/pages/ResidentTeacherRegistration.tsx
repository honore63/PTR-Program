import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, CheckCircle2, FileSearch, FolderOpen, Loader2, ShieldCheck } from "lucide-react";
import { Link } from "wouter";
import { toast } from "sonner";
import { bestPracticeCategories, hostColleges } from "@/data/ptrp";
import { apiRequest } from "@/lib/api";
import { PageHero } from "@/components/ptrp/PageHero";
import { GlassPanel } from "@/components/ptrp/DesignSystem";
import { A4DocumentShell, A4Page } from "@/components/ptrp/a4/A4DocumentShell";
import {
  A4DeclarationBox,
  A4DocumentUploader,
  A4FieldGrid,
  A4Input,
  A4PhotoUpload,
  A4RadioGroup,
  A4RepeatableTable,
  A4Section,
  A4Select,
  A4SignatureField,
  A4Textarea,
} from "@/components/ptrp/a4/A4Fields";
import {
  clearLocalDraft,
  generateClientReferenceNumber,
  loadLocalDraft,
  saveLocalDraft,
} from "@/components/ptrp/a4/a4Helpers";
import type { A4Attachment, A4FormStatus, A4PdfSpec, A4ViewMode } from "@/components/ptrp/a4/types";

const DRAFT_STORAGE_KEY = "resident_registration";
const FORM_CODE = "PTRP-FORM-01";
const FORM_TYPE = "resident_registration";
const FORM_TITLE = "Official Resident Teacher Registration Form";

type EduRow = { institution: string; qualification: string; specialization: string; year: string };
type ExpRow = { schoolOrOrg: string; role: string; period: string; highlights: string };

const emptyEduRow = (): EduRow => ({ institution: "", qualification: "", specialization: "", year: "" });
const emptyExpRow = (): ExpRow => ({ schoolOrOrg: "", role: "", period: "", highlights: "" });

function createInitialForm() {
  return {
    fullName: "",
    email: "",
    phone: "",
    gender: "",
    dateOfBirth: "",
    district: "",
    sector: "",
    nationalIdOrRef: "",
    modelSchool: "",
    hostTtc: "",
    cohort: "Cohort 1 (2023–2024)",
    participationYear: "2023–2024",
    teachingExperience: "",
    qualifications: "",
    position: "",
    subjects: "",
    skills: "",
    bestPractice: "",
    bestPracticeDescription: "",
    contributions: "",
    bio: "",
    photoUrl: "",
    photoPreviewUrl: "",
    videoUrl: "",
    educationRows: [emptyEduRow()],
    experienceRows: [emptyExpRow()],
    signatureUrl: "",
    signaturePreviewUrl: "",
    declarationAccepted: false,
    publicConsent: true,
    password: "",
    confirmPassword: "",
    website: "",
  };
}

export default function ResidentTeacherRegistration() {
  const [form, setForm] = useState(createInitialForm);
  const [attachments, setAttachments] = useState<A4Attachment[]>([]);
  const [referenceNumber, setReferenceNumber] = useState(() => generateClientReferenceNumber("REG"));
  const [editToken, setEditToken] = useState<string | null>(null);
  const [status, setStatus] = useState<A4FormStatus>("draft");
  const [mode, setMode] = useState<A4ViewMode>("edit");
  const [currentPage, setCurrentPage] = useState(1);
  const [showAllPages, setShowAllPages] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [savingDraft, setSavingDraft] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submittedRecord, setSubmittedRecord] = useState<{ referenceNumber: string; submittedAt: string } | null>(null);

  const [resumeOpen, setResumeOpen] = useState(false);
  const [resumeRef, setResumeRef] = useState("");
  const [resumeToken, setResumeToken] = useState("");
  const [lookingUp, setLookingUp] = useState(false);

  const issuedDate = useMemo(() => new Date().toISOString().slice(0, 10), []);

  useEffect(() => {
    const saved = loadLocalDraft<{
      form: ReturnType<typeof createInitialForm>;
      attachments: A4Attachment[];
      referenceNumber: string;
      editToken?: string | null;
      savedAt?: string;
    }>(DRAFT_STORAGE_KEY);
    if (saved?.form) {
      setForm({ ...createInitialForm(), ...saved.form });
      if (Array.isArray(saved.attachments)) setAttachments(saved.attachments);
      if (saved.referenceNumber) setReferenceNumber(saved.referenceNumber);
      if (saved.editToken) setEditToken(saved.editToken);
      if (saved.savedAt) setLastSavedAt(saved.savedAt);
    }
  }, []);

  const updateField = <K extends keyof ReturnType<typeof createInitialForm>>(
    field: K,
    value: ReturnType<typeof createInitialForm>[K],
  ) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field as string]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field as string];
        return next;
      });
    }
  };

  const validate = (): boolean => {
    const next: Record<string, string> = {};
    if (!form.fullName.trim()) next.fullName = "Full name is required.";
    if (!form.email.trim()) next.email = "Email address is required.";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) next.email = "Enter a valid email address.";
    if (!form.phone.trim()) next.phone = "Phone number is required.";
    else if (!/^[\d\s\-+()]+$/.test(form.phone.trim())) next.phone = "Enter a valid phone number.";
    if (!form.modelSchool.trim()) next.modelSchool = "Model school is required.";
    if (!form.position.trim()) next.position = "Professional role is required.";
    if (!form.bestPractice.trim()) next.bestPractice = "Select a best practice category.";
    if (!form.bestPracticeDescription.trim()) next.bestPracticeDescription = "Describe your pedagogical best practice.";
    if (!form.bio.trim()) next.bio = "Professional biography is required.";
    if (!form.password || form.password.length < 8) next.password = "Create a portal password of at least 8 characters.";
    if (form.password !== form.confirmPassword) next.confirmPassword = "Passwords do not match.";
    if (!form.declarationAccepted) next.declarationAccepted = "Please confirm the official declaration before submitting.";
    setErrors(next);

    if (Object.keys(next).length > 0) {
      const page1Fields = ["fullName", "email", "phone", "modelSchool", "position"];
      const hasPage1Err = page1Fields.some((k) => Boolean(next[k]));
      if (!showAllPages) setCurrentPage(hasPage1Err ? 1 : 2);
      toast.error("Please complete all highlighted required fields.");
      return false;
    }
    return true;
  };

  const buildSubmissionPayload = (includePassword = false) => ({
    fullName: form.fullName.trim(),
    email: form.email.trim(),
    phone: form.phone.trim(),
    gender: form.gender || undefined,
    dateOfBirth: form.dateOfBirth || undefined,
    district: form.district.trim(),
    sector: form.sector.trim(),
    nationalIdOrRef: form.nationalIdOrRef.trim(),
    modelSchool: form.modelSchool.trim(),
    hostTtc: form.hostTtc,
    cohort: form.cohort,
    participationYear: form.participationYear.trim(),
    teachingExperience: form.teachingExperience.trim(),
    qualifications: form.qualifications.trim(),
    position: form.position.trim(),
    subjects: form.subjects.trim(),
    skills: form.skills.trim(),
    bestPractice: form.bestPractice,
    bestPracticeDescription: form.bestPracticeDescription.trim(),
    contributions: form.contributions.trim(),
    bio: form.bio.trim(),
    photoUrl: form.photoUrl,
    videoUrl: form.videoUrl.trim() || undefined,
    supportingDocs: [
      ...attachments
        .filter((a) => a.fieldName !== "portrait" && a.fieldName !== "signature" && a.url)
        .map((a) => ({
          title: a.originalFilename || "Supporting document",
          url: a.url,
          mimeType: a.mimeType,
        })),
      ...(form.videoUrl.trim()
        ? [{ title: "Teaching Demonstration Video (Link)", url: form.videoUrl.trim(), mimeType: "video/url" }]
        : []),
    ],
    educationRows: form.educationRows.filter((r) => Object.values(r).some((v) => v.trim())),
    experienceRows: form.experienceRows.filter((r) => Object.values(r).some((v) => v.trim())),
    declarationAccepted: form.declarationAccepted,
    publicConsent: form.publicConsent,
    ...(includePassword && form.password ? { password: form.password } : {}),
  });

  const handleSaveDraft = async () => {
    setSavingDraft(true);
    const stamp = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    try {
      const attachmentIds = attachments.map((a) => a.id).filter((id): id is number => Boolean(id));
      let nextRef = referenceNumber;
      let nextToken = editToken;

      try {
        const res = await apiRequest<{ referenceNumber: string; editToken?: string }>("forms/drafts", {
          method: "POST",
          body: {
            referenceNumber: editToken ? referenceNumber : undefined,
            editToken: editToken ?? undefined,
            formType: FORM_TYPE,
            formTitle: FORM_TITLE,
            submitterName: form.fullName.trim() || null,
            submitterEmail: form.email.trim() || null,
            payload: buildSubmissionPayload(),
            signatureUrl: form.signatureUrl || null,
            attachmentIds,
          },
        });
        if (res.referenceNumber) nextRef = res.referenceNumber;
        if (res.editToken) nextToken = res.editToken;
        setReferenceNumber(nextRef);
        setEditToken(nextToken ?? null);
      } catch (apiErr: any) {
        if (apiErr?.status !== 0 && apiErr?.status !== 404) {
          throw apiErr;
        }
      }

      const { password: _pw, confirmPassword: _cpw, ...safeLocalForm } = form;
      saveLocalDraft(DRAFT_STORAGE_KEY, {
        form: safeLocalForm,
        attachments,
        referenceNumber: nextRef,
        editToken: nextToken,
        savedAt: stamp,
      });
      setLastSavedAt(stamp);
      toast.success(
        nextToken
          ? `Draft saved (${nextRef}). Keep your reference number & edit key to resume later.`
          : `Draft saved locally (${stamp}).`,
      );
    } catch (err: any) {
      toast.error(err?.message || "Could not save draft.");
    } finally {
      setSavingDraft(false);
    }
  };

  const handleResumeDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resumeRef.trim()) {
      toast.error("Enter a draft reference number.");
      return;
    }
    setLookingUp(true);
    try {
      const q = new URLSearchParams({
        reference: resumeRef.trim(),
        ...(resumeToken.trim() ? { token: resumeToken.trim() } : {}),
      });
      const data = await apiRequest<any>(`forms/drafts/lookup?${q.toString()}`);
      const p = data.payload || {};
      setForm({
        ...createInitialForm(),
        ...p,
        photoUrl: p.photoUrl || "",
        photoPreviewUrl: p.photoUrl || "",
        educationRows: Array.isArray(p.educationRows) && p.educationRows.length > 0 ? p.educationRows : [emptyEduRow()],
        experienceRows: Array.isArray(p.experienceRows) && p.experienceRows.length > 0 ? p.experienceRows : [emptyExpRow()],
        signatureUrl: data.signatureUrl || "",
        signaturePreviewUrl: data.signatureUrl || "",
        declarationAccepted: Boolean(p.declarationAccepted),
      });
      setAttachments(Array.isArray(data.attachments) ? data.attachments : []);
      setReferenceNumber(data.referenceNumber);
      if (resumeToken.trim()) setEditToken(resumeToken.trim());
      setStatus(data.status || "draft");
      setResumeOpen(false);
      toast.success(`Loaded saved document ${data.referenceNumber}.`);
    } catch (err: any) {
      toast.error(err?.message || "Could not load saved form.");
    } finally {
      setLookingUp(false);
    }
  };

  const handleClear = () => {
    setForm(createInitialForm());
    setAttachments([]);
    setErrors({});
    setStatus("draft");
    setSubmittedRecord(null);
    setLastSavedAt(null);
    setEditToken(null);
    setReferenceNumber(generateClientReferenceNumber("REG"));
    clearLocalDraft(DRAFT_STORAGE_KEY);
  };

  const handleSubmit = async () => {
    if (!validate() || submitting) return;
    setSubmitting(true);
    try {
      const attachmentIds = attachments.map((a) => a.id).filter((id): id is number => Boolean(id));
      const payload = buildSubmissionPayload(true);
      const res = await apiRequest<{ referenceNumber: string; status: A4FormStatus }>("forms/submit", {
        method: "POST",
        body: {
          referenceNumber: editToken ? referenceNumber : undefined,
          editToken: editToken ?? undefined,
          formType: FORM_TYPE,
          formTitle: FORM_TITLE,
          submitterName: form.fullName.trim(),
          submitterEmail: form.email.trim(),
          payload,
          signatureUrl: form.signatureUrl || null,
          attachmentIds,
          website: form.website,
        },
      });
      const assignedRef = res.referenceNumber || referenceNumber;
      setReferenceNumber(assignedRef);
      setStatus("submitted");
      setMode("preview");
      clearLocalDraft(DRAFT_STORAGE_KEY);
      setSubmittedRecord({
        referenceNumber: assignedRef,
        submittedAt: new Date().toISOString().slice(0, 10),
      });
      toast.success(`Registration submitted! Reference: ${assignedRef}`);
    } catch (err: any) {
      if (err?.status === 409) {
        toast.error("A registration with this email address already exists.");
      } else {
        toast.error(err?.message || "Submission failed. Please check your entries and try again.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const buildPdfSpec = (): A4PdfSpec => ({
    formCode: FORM_CODE,
    title: FORM_TITLE,
    subtitle: "Primary Teacher Residency Program · Cohort Directory & Practice Record",
    referenceNumber,
    status,
    issuedDate,
    applicantName: form.fullName || undefined,
    applicantEmail: form.email || undefined,
    portraitUrl: form.photoPreviewUrl || form.photoUrl || undefined,
    signatureUrl: form.signaturePreviewUrl || form.signatureUrl || undefined,
    signerName: form.fullName || undefined,
    signedDate: issuedDate,
    declarationText:
      "I hereby declare that the biographical, academic, and classroom practice information provided in this document is accurate and complete. I authorize the PTR Alumni Network administration to verify my details and publish my approved profile in the public Resident Teachers directory.",
    declarationAccepted: form.declarationAccepted,
    attachments,
    sections: [
      {
        title: "Section 1 — Personal & Contact Information",
        fields: [
          { label: "Full Name", value: form.fullName },
          { label: "Email Address", value: form.email },
          { label: "Phone Number", value: form.phone },
          { label: "Gender", value: form.gender },
          { label: "District of Service", value: form.district },
          { label: "National ID / Teacher Ref.", value: form.nationalIdOrRef },
        ],
      },
      {
        title: "Section 2 — School & Residency Programme Details",
        fields: [
          { label: "Model Primary School", value: form.modelSchool },
          { label: "Host Teacher Training College", value: form.hostTtc },
          { label: "Residency Cohort", value: form.cohort },
          { label: "Current Role / Position", value: form.position },
          { label: "Subjects Taught", value: form.subjects, fullWidth: true },
          { label: "Core Pedagogical Skills", value: form.skills, fullWidth: true },
        ],
      },
      {
        title: "Section 3 — Educational Background",
        table: {
          columns: ["Institution / TTC", "Qualification / Degree", "Specialization", "Year"],
          rows: form.educationRows
            .filter((r) => Object.values(r).some((v) => v.trim()))
            .map((r) => [r.institution, r.qualification, r.specialization, r.year]),
        },
      },
      {
        title: "Section 4 — Pedagogical Best Practice & Experience",
        fields: [{ label: "Best Practice Category", value: form.bestPractice, fullWidth: true }],
        paragraphs: [
          { label: "Best Practice Methodology & Impact", text: form.bestPracticeDescription },
          { label: "Key Contributions & Initiatives", text: form.contributions },
          { label: "Professional Biography", text: form.bio },
        ],
        table: {
          columns: ["School / Organization", "Role Held", "Period", "Key Outcomes"],
          rows: form.experienceRows
            .filter((r) => Object.values(r).some((v) => v.trim()))
            .map((r) => [r.schoolOrOrg, r.role, r.period, r.highlights]),
        },
      },
    ],
  });

  return (
    <main className="bg-[#edf2f7]">
      <div className="no-print">
        <PageHero
          eyebrow="Resident Teachers Directory"
          title="Register as a Resident Teacher"
          description="Complete the official interactive A4 Resident Teacher Registration Form. Save drafts, upload your portrait and certificates, sign digitally, export to PDF, and submit directly for administrator verification."
          meta="Official Form PTRP-FORM-01 · 2-Page A4 Document"
          icon={ShieldCheck}
        >
          <Link href="/residents" className="button-ghost-light">
            <ArrowLeft className="size-4" /> Back to Resident Teachers
          </Link>
          <button
            type="button"
            onClick={() => setResumeOpen((v) => !v)}
            className="button-primary"
          >
            <FolderOpen className="size-4" /> Resume Saved Draft
          </button>
        </PageHero>
      </div>

      <section className="mx-auto max-w-[1040px] px-3 py-8 sm:px-6 lg:px-8">
        {resumeOpen && (
          <GlassPanel tone="light" className="no-print mb-5 p-4 sm:p-5">
            <form onSubmit={handleResumeDraft} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-600">
                  Reference Number
                </label>
                <input
                  type="text"
                  placeholder="PTRP-REG-2026-XXXXXX"
                  value={resumeRef}
                  onChange={(e) => setResumeRef(e.target.value)}
                  className="field-input"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-600">
                  Draft Edit Token (if anonymous)
                </label>
                <input
                  type="text"
                  placeholder="Optional if signed in"
                  value={resumeToken}
                  onChange={(e) => setResumeToken(e.target.value)}
                  className="field-input font-mono text-xs"
                />
              </div>
              <div className="flex items-end gap-2">
                <button type="submit" disabled={lookingUp} className="button-primary h-[42px] px-4 text-xs">
                  {lookingUp ? <Loader2 className="size-4 animate-spin" /> : <FileSearch className="size-4" />}
                  <span>Load Draft</span>
                </button>
              </div>
            </form>
          </GlassPanel>
        )}

        {submittedRecord && (
          <div className="no-print mb-5 flex flex-col justify-between gap-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 shadow-xs sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 size-6 shrink-0 text-emerald-600" />
              <div>
                <h2 className="font-display text-lg font-extrabold text-emerald-950">
                  Official Submission Recorded ({submittedRecord.referenceNumber})
                </h2>
                <p className="mt-1 text-sm text-emerald-900">
                  Your Resident Teacher profile is saved and queued for administrator verification. Keep or download the completed A4 document below for your records.
                </p>
              </div>
            </div>
            <button type="button" onClick={handleClear} className="button-secondary shrink-0 text-xs">
              Start New Form
            </button>
          </div>
        )}

        {editToken && !submittedRecord && (
          <div className="no-print mb-4 rounded-xl border border-sky-200 bg-sky-50 px-4 py-2.5 text-xs text-sky-900">
            <strong>Saved Draft Recovery Key:</strong> Reference{" "}
            <code className="rounded bg-white px-1.5 py-0.5 font-mono font-bold">{referenceNumber}</code> · Edit Token{" "}
            <code className="rounded bg-white px-1.5 py-0.5 font-mono font-bold">{editToken}</code>
          </div>
        )}

        <label aria-hidden="true" className="no-print absolute -left-[10000px] h-px w-px overflow-hidden">
          Leave empty
          <input tabIndex={-1} autoComplete="off" value={form.website} onChange={(e) => updateField("website", e.target.value)} />
        </label>

        <A4DocumentShell
          formCode={FORM_CODE}
          formType={FORM_TYPE}
          title={FORM_TITLE}
          instructions="Please complete all required fields (*) accurately. Use Page 1 for Personal, School & Educational records, and Page 2 for Best Practices, Certificates Upload & Signature."
          referenceNumber={referenceNumber}
          status={status}
          issuedDate={issuedDate}
          mode={mode}
          onModeChange={setMode}
          currentPage={currentPage}
          totalPages={2}
          onPageChange={setCurrentPage}
          pageLabels={["Profile & Education", "Practice, Docs & Sign"]}
          showAllPages={showAllPages}
          onShowAllPagesChange={setShowAllPages}
          onSaveDraft={handleSaveDraft}
          savingDraft={savingDraft}
          lastSavedAt={lastSavedAt}
          onClear={handleClear}
          onSubmit={handleSubmit}
          submitting={submitting}
          submitLabel="Submit Registration"
          uploadTargetId="reg-supporting-docs"
          pdfSpec={buildPdfSpec}
          readOnly={Boolean(submittedRecord)}
        >
          <A4Page
            pageNumber={1}
            totalPages={2}
            formCode={FORM_CODE}
            title={FORM_TITLE}
            subtitle="Primary Teacher Residency Program (PTRP), Rwanda · Cohort Registration Sheet"
            referenceNumber={referenceNumber}
            status={status}
            issuedDate={issuedDate}
            instructions="Complete Personal, School & Educational records on Page 1, then continue to Page 2 for Pedagogical Best Practice, Supporting Documents, and Signature."
            visible={showAllPages || currentPage === 1}
            rightSlot={
              <A4PhotoUpload
                photoUrl={form.photoUrl}
                previewUrl={form.photoPreviewUrl}
                formType={FORM_TYPE}
                onUploaded={(att) => {
                  setForm((prev) => ({
                    ...prev,
                    photoUrl: att.isLocalOnly ? "" : att.url,
                    photoPreviewUrl: att.previewDataUrl || att.url,
                  }));
                  if (att.id) setAttachments((prev) => [...prev.filter((p) => p.fieldName !== "portrait"), att]);
                }}
                onRemove={() => {
                  setForm((prev) => ({ ...prev, photoUrl: "", photoPreviewUrl: "" }));
                  setAttachments((prev) => prev.filter((p) => p.fieldName !== "portrait"));
                }}
              />
            }
          >
            <A4Section number={1} title="Personal & Contact Information">
              <A4FieldGrid columns={2}>
                <A4Input
                  label="Full Name"
                  required
                  value={form.fullName}
                  onChange={(v) => updateField("fullName", v)}
                  placeholder="e.g. Jean Baptiste Ndayambaje"
                  error={errors.fullName}
                />
                <A4Input
                  label="Email Address"
                  type="email"
                  required
                  value={form.email}
                  onChange={(v) => updateField("email", v)}
                  placeholder="resident@school.rw"
                  error={errors.email}
                />
                <A4Input
                  label="Phone Number"
                  type="tel"
                  required
                  value={form.phone}
                  onChange={(v) => updateField("phone", v)}
                  placeholder="+250 788 000 000"
                  error={errors.phone}
                />
                <A4RadioGroup
                  label="Gender"
                  value={form.gender}
                  onChange={(v) => updateField("gender", v)}
                  options={[
                    { value: "female", label: "Female" },
                    { value: "male", label: "Male" },
                    { value: "prefer_not_to_say", label: "Prefer not to say" },
                  ]}
                />
                <A4Input
                  label="Date of Birth"
                  type="date"
                  value={form.dateOfBirth}
                  onChange={(v) => updateField("dateOfBirth", v)}
                />
                <A4Input
                  label="District of Service"
                  value={form.district}
                  onChange={(v) => updateField("district", v)}
                  placeholder="e.g. Gisagara / Gicumbi / Kigali"
                />
                <A4Input
                  label="Sector"
                  value={form.sector}
                  onChange={(v) => updateField("sector", v)}
                  placeholder="e.g. Save / Rukara"
                />
                <A4Input
                  label="Teacher ID / National Reference"
                  value={form.nationalIdOrRef}
                  onChange={(v) => updateField("nationalIdOrRef", v)}
                  placeholder="Optional reference code"
                />
              </A4FieldGrid>
            </A4Section>

            <A4Section number={2} title="School Where Studying / Teaching & Residency Setup">
              <A4FieldGrid columns={2}>
                <A4Input
                  label="School Where Studying / Teaching (Model Primary School)"
                  required
                  value={form.modelSchool}
                  onChange={(v) => updateField("modelSchool", v)}
                  placeholder="e.g. GS Save Model School"
                  error={errors.modelSchool}
                />
                <A4Select
                  label="Teacher Training College (Host TTC / School)"
                  value={form.hostTtc}
                  onChange={(v) => updateField("hostTtc", v)}
                  options={hostColleges.map((c) => ({ value: c.name, label: `${c.name} (${c.district})` }))}
                />
                <A4Input
                  label="Current Position / Role"
                  required
                  value={form.position}
                  onChange={(v) => updateField("position", v)}
                  placeholder="e.g. Resident Numeracy Teacher"
                  error={errors.position}
                />
                <A4Select
                  label="Residency Cohort"
                  value={form.cohort}
                  onChange={(v) => updateField("cohort", v)}
                  options={[
                    { value: "Cohort 1 (2023–2024)", label: "Cohort 1 (2023–2024)" },
                    { value: "Cohort 2 (2024–2025)", label: "Cohort 2 (2024–2025)" },
                    { value: "Cohort 3 (2025–2026)", label: "Cohort 3 (2025–2026)" },
                  ]}
                />
                <A4Input
                  label="Participation Year"
                  value={form.participationYear}
                  onChange={(v) => updateField("participationYear", v)}
                  placeholder="e.g. 2023–2024"
                />
                <A4Input
                  label="Teaching Experience"
                  value={form.teachingExperience}
                  onChange={(v) => updateField("teachingExperience", v)}
                  placeholder="e.g. 3 years"
                />
                <A4Input
                  label="Highest Qualification"
                  value={form.qualifications}
                  onChange={(v) => updateField("qualifications", v)}
                  placeholder="e.g. A2 TTC Certificate / Bachelor of Education"
                />
                <A4Input
                  label="Create Residents Portal Password"
                  type="password"
                  required
                  value={form.password}
                  onChange={(v) => updateField("password", v)}
                  placeholder="Minimum 8 characters"
                  error={errors.password}
                />
                <A4Input
                  label="Confirm Portal Password"
                  type="password"
                  required
                  value={form.confirmPassword}
                  onChange={(v) => updateField("confirmPassword", v)}
                  placeholder="Re-enter password"
                  error={errors.confirmPassword}
                />
              </A4FieldGrid>
              <div className="mt-3 rounded border border-sky-200 bg-sky-50/70 px-3 py-2 text-[11px] text-sky-900">
                <strong>Approval Notice:</strong> Submitting this form creates a <strong>Pending Application</strong>. Your Residents Portal login activates only after an administrator verifies and approves your registration.
              </div>
              <label className="mt-2.5 flex items-center gap-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={form.publicConsent}
                  onChange={(e) => updateField("publicConsent", e.target.checked)}
                  className="size-4 accent-[#0284c7]"
                />
                <span>I consent to displaying my approved educator profile in the public PTRP Community Directory (individual contact fields can be controlled later in the Residents Portal).</span>
              </label>
              <div className="mt-3">
                <A4FieldGrid columns={2}>
                  <A4Input
                    label="Subjects Taught"
                    fullWidth
                    value={form.subjects}
                    onChange={(v) => updateField("subjects", v)}
                    placeholder="e.g. Mathematics, Kinyarwanda Literacy, English, SET"
                  />
                  <A4Input
                    label="Key Pedagogical Skills & Competencies"
                    fullWidth
                    value={form.skills}
                    onChange={(v) => updateField("skills", v)}
                    placeholder="e.g. Active Learning, Early Grade Assessment, Inclusive Pedagogy"
                  />
                </A4FieldGrid>
              </div>
            </A4Section>

            <A4Section number={3} title="Educational Background">
              <A4RepeatableTable
                label="Academic Qualifications & Teacher Training"
                columns={[
                  { key: "institution", label: "Institution / College", placeholder: "e.g. TTC Save" },
                  { key: "qualification", label: "Certificate / Degree", placeholder: "A2 / Diploma / B.Ed" },
                  { key: "specialization", label: "Specialization", placeholder: "Primary Education" },
                  { key: "year", label: "Year", placeholder: "2024", widthClass: "w-20" },
                ]}
                rows={form.educationRows}
                onChange={(rows) => updateField("educationRows", rows as EduRow[])}
                emptyRow={emptyEduRow}
                addLabel="Add Qualification"
              />
            </A4Section>
          </A4Page>

          <A4Page
            pageNumber={2}
            totalPages={2}
            formCode={FORM_CODE}
            title={FORM_TITLE}
            referenceNumber={referenceNumber}
            status={status}
            issuedDate={issuedDate}
            visible={showAllPages || currentPage === 2}
          >
            <A4Section number={4} title="Pedagogical Best Practice & Experience">
              <A4FieldGrid columns={1}>
                <A4Select
                  label="Primary Best Practice Area"
                  required
                  value={form.bestPractice}
                  onChange={(v) => updateField("bestPractice", v)}
                  options={bestPracticeCategories.map((cat) => ({ value: cat, label: cat }))}
                  error={errors.bestPractice}
                />
                <A4Textarea
                  label="Best Practice Methodology & Classroom Impact"
                  required
                  rows={4}
                  value={form.bestPracticeDescription}
                  onChange={(v) => updateField("bestPracticeDescription", v)}
                  placeholder="Describe the teaching method, learner engagement approach, and classroom outcomes..."
                  error={errors.bestPracticeDescription}
                />
                <A4Textarea
                  label="School Contributions & Co-Curricular Leadership"
                  rows={3}
                  value={form.contributions}
                  onChange={(v) => updateField("contributions", v)}
                  placeholder="Mentoring peers, reading clubs, community of practice initiatives..."
                />
                <A4Textarea
                  label="Professional Biography"
                  required
                  rows={3}
                  value={form.bio}
                  onChange={(v) => updateField("bio", v)}
                  placeholder="Summarize your journey as an educator in the Primary Teacher Residency Program..."
                  error={errors.bio}
                />
              </A4FieldGrid>

              <A4RepeatableTable
                label="Teaching & Professional Experience"
                columns={[
                  { key: "schoolOrOrg", label: "School / Organization", placeholder: "Model school name" },
                  { key: "role", label: "Role / Subject", placeholder: "Resident Teacher" },
                  { key: "period", label: "Period", placeholder: "2023–2024", widthClass: "w-28" },
                  { key: "highlights", label: "Highlights", placeholder: "Key responsibility" },
                ]}
                rows={form.experienceRows}
                onChange={(rows) => updateField("experienceRows", rows as ExpRow[])}
                emptyRow={emptyExpRow}
                addLabel="Add Experience"
              />
            </A4Section>

            <A4Section number={5} title="Optional Supporting Uploads (CV, Degree & Videos)" id="reg-supporting-docs">
              <div className="space-y-3">
                <A4DocumentUploader
                  id="reg-supporting-docs-box"
                  label="CV, Degree / Certificates & Teaching Videos (Optional)"
                  description="Optional — you may upload your CV, academic degree or certificates, and/or teaching videos (PDF, DOCX, JPG, PNG, MP4, WebM, MOV · max 10 MB each)."
                  formType={FORM_TYPE}
                  fieldName="certificate_or_cv"
                  allowVideo
                  maxMb={10}
                  attachments={attachments.filter((a) => a.fieldName !== "portrait" && a.fieldName !== "signature")}
                  onChange={(docs) => {
                    const special = attachments.filter((a) => a.fieldName === "portrait" || a.fieldName === "signature");
                    setAttachments([...special, ...docs]);
                  }}
                />
                <A4Input
                  label="Teaching Video Link (Optional)"
                  type="url"
                  value={form.videoUrl}
                  onChange={(v) => updateField("videoUrl", v)}
                  placeholder="https://youtube.com/... or Google Drive / video URL (optional)"
                />
              </div>
            </A4Section>

            <A4Section number={6} title="Declaration, Authorization & Applicant Signature">
              <A4DeclarationBox
                text="I hereby declare that the biographical, academic, and classroom practice information provided in this document is accurate and complete. I authorize the PTR Alumni Network administration to verify my details and publish my approved profile in the public Resident Teachers directory."
                checked={form.declarationAccepted}
                onChange={(checked) => updateField("declarationAccepted", checked)}
                error={errors.declarationAccepted}
              />

              <A4SignatureField
                signatureUrl={form.signatureUrl}
                previewDataUrl={form.signaturePreviewUrl}
                signerName={form.fullName}
                signedDate={issuedDate}
                formType={FORM_TYPE}
                onChange={(url, preview) => {
                  setForm((prev) => ({
                    ...prev,
                    signatureUrl: url.startsWith("data:") ? "" : url,
                    signaturePreviewUrl: preview || url,
                  }));
                }}
              />
            </A4Section>
          </A4Page>
        </A4DocumentShell>
      </section>
    </main>
  );
}
