import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowUpRight,
  AtSign,
  CheckCircle2,
  Clock,
  Facebook,
  Instagram,
  Linkedin,
  Mail,
  MapPin,
  Music2,
  Phone,
  Send,
  UsersRound,
  Youtube,
} from "lucide-react";
import { Link } from "wouter";
import { toast } from "sonner";
import { GlassPanel } from "@/components/ptrp/DesignSystem";
import { PageHero } from "@/components/ptrp/PageHero";
import { SectionHeading } from "@/components/ptrp/SectionHeading";
import { hostColleges, joinContent, socialLinks } from "@/data/ptrp";
import { apiRequest } from "@/lib/api";
import { A4DocumentShell, A4Page } from "@/components/ptrp/a4/A4DocumentShell";
import {
  A4DeclarationBox,
  A4DocumentUploader,
  A4FieldGrid,
  A4Input,
  A4PhotoUpload,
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

const PTRP_CONTACT_EMAIL = "ptrpresidenteachers100@gmail.com";

const socialIcons: Record<string, typeof AtSign> = {
  youtube: Youtube,
  tiktok: Music2,
  instagram: Instagram,
  facebook: Facebook,
  threads: Send,
  linkedin: Linkedin,
  x: AtSign,
};

type CareerRow = { institution: string; role: string; period: string };
const emptyCareerRow = (): CareerRow => ({ institution: "", role: "", period: "" });

const initialMembershipForm = {
  name: "",
  email: "",
  phone: "",
  ttc: "",
  school: "",
  district: "",
  year: "2024",
  currentRole: "",
  bio: "",
  photoUrl: "",
  photoPreviewUrl: "",
  signatureUrl: "",
  signaturePreviewUrl: "",
  careerRows: [emptyCareerRow()],
  consent: false,
  website: "",
};

const initialInquiryForm = {
  name: "",
  email: "",
  phone: "",
  organization: "",
  category: "General Inquiry",
  subject: "",
  message: "",
  website: "",
};

export default function ContactPage() {
  const issuedDate = useMemo(() => new Date().toISOString().slice(0, 10), []);

  // ---------- Form 1: Direct Message A4 Document ----------
  const [contactForm, setContactForm] = useState(initialInquiryForm);
  const [contactErrors, setContactErrors] = useState<Record<string, string>>({});
  const [contactAttachments, setContactAttachments] = useState<A4Attachment[]>([]);
  const [contactRef, setContactRef] = useState(() => generateClientReferenceNumber("INQ"));
  const [contactMode, setContactMode] = useState<A4ViewMode>("edit");
  const [contactStatus, setContactStatus] = useState<A4FormStatus>("draft");
  const [contactSavedAt, setContactSavedAt] = useState<string | null>(null);
  const [submissionKey, setSubmissionKey] = useState(() => window.crypto.randomUUID());
  const [sendingMessage, setSendingMessage] = useState(false);
  const [contactFeedback, setContactFeedback] = useState<{
    type: "success" | "error" | "info";
    text: string;
    referenceNumber?: string;
  } | null>(null);

  // ---------- Form 2: Alumni Membership A4 Document ----------
  const [memberForm, setMemberForm] = useState(initialMembershipForm);
  const [memberErrors, setMemberErrors] = useState<Record<string, string>>({});
  const [memberAttachments, setMemberAttachments] = useState<A4Attachment[]>([]);
  const [memberRef, setMemberRef] = useState(() => generateClientReferenceNumber("ALM"));
  const [memberToken, setMemberToken] = useState<string | null>(null);
  const [memberMode, setMemberMode] = useState<A4ViewMode>("edit");
  const [memberStatus, setMemberStatus] = useState<A4FormStatus>("draft");
  const [memberPage, setMemberPage] = useState(1);
  const [memberShowAll, setMemberShowAll] = useState(false);
  const [memberSavedAt, setMemberSavedAt] = useState<string | null>(null);
  const [savingMemberDraft, setSavingMemberDraft] = useState(false);
  const [submittingMember, setSubmittingMember] = useState(false);
  const [memberSubmittedRef, setMemberSubmittedRef] = useState<string | null>(null);
  const [mailtoFallbackShown, setMailtoFallbackShown] = useState(false);

  useEffect(() => {
    const savedInq = loadLocalDraft<{ form: typeof initialInquiryForm; referenceNumber: string; savedAt?: string }>("contact_inquiry");
    if (savedInq?.form) {
      setContactForm({ ...initialInquiryForm, ...savedInq.form });
      if (savedInq.referenceNumber) setContactRef(savedInq.referenceNumber);
      if (savedInq.savedAt) setContactSavedAt(savedInq.savedAt);
    }
    const savedMem = loadLocalDraft<{
      form: typeof initialMembershipForm;
      attachments: A4Attachment[];
      referenceNumber: string;
      editToken?: string | null;
      savedAt?: string;
    }>("alumni_membership");
    if (savedMem?.form) {
      setMemberForm({ ...initialMembershipForm, ...savedMem.form });
      if (Array.isArray(savedMem.attachments)) setMemberAttachments(savedMem.attachments);
      if (savedMem.referenceNumber) setMemberRef(savedMem.referenceNumber);
      if (savedMem.editToken) setMemberToken(savedMem.editToken);
      if (savedMem.savedAt) setMemberSavedAt(savedMem.savedAt);
    }
  }, []);

  const mailtoHref = useMemo(() => {
    const subject = `PTR Alumni Network membership — ${memberForm.name || "New member"}`;
    const body = [
      `Reference: ${memberRef}`,
      "PTR Alumni Network membership request",
      "",
      `Full name: ${memberForm.name}`,
      `Email: ${memberForm.email}`,
      `Phone: ${memberForm.phone || "Not provided"}`,
      `Host TTC: ${memberForm.ttc || "Not provided"}`,
      `Model school: ${memberForm.school || "Not provided"}`,
      `District: ${memberForm.district || "Not provided"}`,
      `Graduation year: ${memberForm.year}`,
      "",
      "Short bio:",
      memberForm.bio || "Not provided",
      "",
      `Consent to appear in the alumni directory: ${memberForm.consent ? "Yes" : "No"}`,
    ].join("\n");
    return `mailto:${PTRP_CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  }, [memberForm, memberRef]);

  /* ---------------- Direct Message Handlers ---------------- */

  const updateContact = (field: keyof typeof initialInquiryForm, value: string) => {
    setContactForm((prev) => ({ ...prev, [field]: value }));
    if (contactErrors[field]) {
      setContactErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const handleContactSaveDraft = () => {
    const stamp = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    saveLocalDraft("contact_inquiry", { form: contactForm, referenceNumber: contactRef, savedAt: stamp });
    setContactSavedAt(stamp);
    toast.success(`Inquiry draft saved (${contactRef}).`);
  };

  const handleContactClear = () => {
    setContactForm(initialInquiryForm);
    setContactAttachments([]);
    setContactErrors({});
    setContactStatus("draft");
    setContactFeedback(null);
    setContactSavedAt(null);
    setContactRef(generateClientReferenceNumber("INQ"));
    setSubmissionKey(window.crypto.randomUUID());
    clearLocalDraft("contact_inquiry");
  };

  const handleContactSubmit = async () => {
    const nextErr: Record<string, string> = {};
    if (!contactForm.name.trim()) nextErr.name = "Please enter your full name.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactForm.email.trim())) nextErr.email = "Enter a valid email address.";
    if (!contactForm.subject.trim()) nextErr.subject = "Please enter a subject.";
    if (!contactForm.message.trim()) nextErr.message = "Please write your message.";
    setContactErrors(nextErr);
    if (Object.keys(nextErr).length > 0 || sendingMessage) return;

    setSendingMessage(true);
    setContactFeedback(null);
    try {
      const attachmentIds = contactAttachments.map((a) => a.id).filter((id): id is number => Boolean(id));
      const result = await apiRequest<{
        referenceNumber: string;
        deliveryStatus?: "sent" | "failed" | "pending" | "sending";
        deliveryMessage?: string;
      }>("forms/submit", {
        method: "POST",
        body: {
          formType: "contact_inquiry",
          formTitle: "Official Direct Message & Institutional Inquiry",
          submitterName: contactForm.name.trim(),
          submitterEmail: contactForm.email.trim(),
          payload: {
            name: contactForm.name.trim(),
            email: contactForm.email.trim(),
            phone: contactForm.phone.trim(),
            organization: contactForm.organization.trim(),
            category: contactForm.category,
            subject: contactForm.subject.trim(),
            message: contactForm.message.trim(),
          },
          attachmentIds,
          submissionKey,
          website: contactForm.website,
        },
      });
      const assignedRef = result.referenceNumber || contactRef;
      setContactRef(assignedRef);
      setContactStatus("submitted");
      setContactMode("preview");
      clearLocalDraft("contact_inquiry");
      setSubmissionKey(window.crypto.randomUUID());

      const delStatus = result.deliveryStatus || "pending";
      setContactFeedback({
        type: delStatus === "sent" ? "success" : delStatus === "failed" ? "error" : "info",
        text:
          result.deliveryMessage ||
          `Recorded in the protected administrator inbox (Reference ${assignedRef}).`,
        referenceNumber: assignedRef,
      });
      toast.success(`Inquiry submitted (${assignedRef}).`);
    } catch (error: any) {
      setContactFeedback({
        type: "error",
        text: error?.message || "The message could not be submitted. Please try again.",
      });
      toast.error(error?.message || "Submission failed.");
    } finally {
      setSendingMessage(false);
    }
  };

  const buildInquiryPdfSpec = (): A4PdfSpec => ({
    formCode: "PTRP-FORM-02",
    title: "Official Direct Message & Institutional Inquiry",
    subtitle: "PTR Alumni Network Administration Correspondence Sheet",
    referenceNumber: contactRef,
    status: contactStatus,
    issuedDate,
    applicantName: contactForm.name || undefined,
    applicantEmail: contactForm.email || undefined,
    attachments: contactAttachments,
    sections: [
      {
        title: "Section 1 — Sender & Contact Particulars",
        fields: [
          { label: "Full Name", value: contactForm.name },
          { label: "Email Address", value: contactForm.email },
          { label: "Phone Number", value: contactForm.phone },
          { label: "School / Organization", value: contactForm.organization },
          { label: "Inquiry Category", value: contactForm.category },
          { label: "Subject", value: contactForm.subject },
        ],
      },
      {
        title: "Section 2 — Message / Statement",
        paragraphs: [{ label: "Correspondence Message", text: contactForm.message }],
      },
    ],
  });

  /* ---------------- Alumni Membership Handlers ---------------- */

  const updateMember = <K extends keyof typeof initialMembershipForm>(
    field: K,
    value: (typeof initialMembershipForm)[K],
  ) => {
    setMemberForm((prev) => ({ ...prev, [field]: value }));
    if (memberErrors[field as string]) {
      setMemberErrors((prev) => {
        const next = { ...prev };
        delete next[field as string];
        return next;
      });
    }
  };

  const validateMembership = (): boolean => {
    const next: Record<string, string> = {};
    if (!memberForm.name.trim()) next.name = "Please enter your full name.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(memberForm.email.trim())) next.email = "Enter a valid email address.";
    if (!memberForm.ttc) next.ttc = "Please select your host TTC.";
    if (!memberForm.consent) next.consent = "Please confirm consent before submitting.";
    setMemberErrors(next);
    if (Object.keys(next).length > 0) {
      if (!memberShowAll) setMemberPage(next.consent ? 2 : 1);
      toast.error("Please complete all highlighted required membership fields.");
      return false;
    }
    return true;
  };

  const handleSaveMemberDraft = async () => {
    setSavingMemberDraft(true);
    const stamp = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    try {
      const attachmentIds = memberAttachments.map((a) => a.id).filter((id): id is number => Boolean(id));
      let nextRef = memberRef;
      let nextToken = memberToken;

      try {
        const res = await apiRequest<{ referenceNumber: string; editToken?: string }>("forms/drafts", {
          method: "POST",
          body: {
            referenceNumber: memberToken ? memberRef : undefined,
            editToken: memberToken ?? undefined,
            formType: "alumni_membership",
            formTitle: "Official Alumni Network Membership Application",
            submitterName: memberForm.name.trim() || null,
            submitterEmail: memberForm.email.trim() || null,
            payload: {
              ...memberForm,
              careerRows: memberForm.careerRows.filter((r) => Object.values(r).some((v) => v.trim())),
            },
            signatureUrl: memberForm.signatureUrl || null,
            attachmentIds,
          },
        });
        if (res.referenceNumber) nextRef = res.referenceNumber;
        if (res.editToken) nextToken = res.editToken;
        setMemberRef(nextRef);
        setMemberToken(nextToken ?? null);
      } catch (err: any) {
        if (err?.status !== 0 && err?.status !== 404) throw err;
      }

      saveLocalDraft("alumni_membership", {
        form: memberForm,
        attachments: memberAttachments,
        referenceNumber: nextRef,
        editToken: nextToken,
        savedAt: stamp,
      });
      setMemberSavedAt(stamp);
      toast.success(`Membership draft saved (${nextRef}).`);
    } catch (err: any) {
      toast.error(err?.message || "Could not save membership draft.");
    } finally {
      setSavingMemberDraft(false);
    }
  };

  const handleClearMembership = () => {
    setMemberForm(initialMembershipForm);
    setMemberAttachments([]);
    setMemberErrors({});
    setMemberStatus("draft");
    setMemberSubmittedRef(null);
    setMailtoFallbackShown(false);
    setMemberSavedAt(null);
    setMemberToken(null);
    setMemberRef(generateClientReferenceNumber("ALM"));
    clearLocalDraft("alumni_membership");
  };

  const handleSubmitMembership = async () => {
    if (!validateMembership() || submittingMember) return;
    setSubmittingMember(true);
    try {
      const attachmentIds = memberAttachments.map((a) => a.id).filter((id): id is number => Boolean(id));
      const res = await apiRequest<{ referenceNumber: string }>("forms/submit", {
        method: "POST",
        body: {
          referenceNumber: memberToken ? memberRef : undefined,
          editToken: memberToken ?? undefined,
          formType: "alumni_membership",
          formTitle: "Official Alumni Network Membership Application",
          submitterName: memberForm.name.trim(),
          submitterEmail: memberForm.email.trim(),
          payload: {
            name: memberForm.name.trim(),
            email: memberForm.email.trim(),
            phone: memberForm.phone.trim(),
            ttc: memberForm.ttc,
            school: memberForm.school.trim(),
            district: memberForm.district.trim(),
            year: memberForm.year,
            currentRole: memberForm.currentRole.trim(),
            bio: memberForm.bio.trim(),
            photoUrl: memberForm.photoUrl,
            careerRows: memberForm.careerRows.filter((r) => Object.values(r).some((v) => v.trim())),
            consent: memberForm.consent,
          },
          signatureUrl: memberForm.signatureUrl || null,
          attachmentIds,
          website: memberForm.website,
        },
      });
      const finalRef = res.referenceNumber || memberRef;
      setMemberRef(finalRef);
      setMemberStatus("submitted");
      setMemberMode("preview");
      setMemberSubmittedRef(finalRef);
      clearLocalDraft("alumni_membership");
      toast.success(`Alumni Membership Application submitted (${finalRef})!`);
    } catch (err: any) {
      if (err?.status === 0 || err?.status === 404) {
        setMailtoFallbackShown(true);
        toast.info("Backend offline: you can send via your email client or download your PDF.");
      } else {
        toast.error(err?.message || "Failed to submit membership application.");
      }
    } finally {
      setSubmittingMember(false);
    }
  };

  const buildMembershipPdfSpec = (): A4PdfSpec => ({
    formCode: "PTRP-FORM-03",
    title: "Official Alumni Network Membership Application",
    subtitle: "PTR Alumni Network · Directory Registration & Graduate Record",
    referenceNumber: memberRef,
    status: memberStatus,
    issuedDate,
    applicantName: memberForm.name || undefined,
    applicantEmail: memberForm.email || undefined,
    portraitUrl: memberForm.photoPreviewUrl || memberForm.photoUrl || undefined,
    signatureUrl: memberForm.signaturePreviewUrl || memberForm.signatureUrl || undefined,
    signerName: memberForm.name || undefined,
    signedDate: issuedDate,
    declarationText:
      "I consent to my name, host TTC, model school, and district appearing in the public PTR Alumni Network directory following administrator verification. I understand I may request edits or removal at any time.",
    declarationAccepted: memberForm.consent,
    attachments: memberAttachments,
    sections: [
      {
        title: "Section 1 — Graduate & Cohort Particulars",
        fields: [
          { label: "Full Name", value: memberForm.name },
          { label: "Email Address", value: memberForm.email },
          { label: "Phone Number", value: memberForm.phone },
          { label: "Host Teacher Training College", value: memberForm.ttc },
          { label: "Graduation Year", value: memberForm.year },
          { label: "Model Primary School", value: memberForm.school },
          { label: "District", value: memberForm.district },
          { label: "Current Role / Placement", value: memberForm.currentRole },
        ],
      },
      {
        title: "Section 2 — Career History & Biography",
        table: {
          columns: ["School / Institution", "Role", "Period"],
          rows: memberForm.careerRows
            .filter((r) => Object.values(r).some((v) => v.trim()))
            .map((r) => [r.institution, r.role, r.period]),
        },
        paragraphs: [{ label: "Teaching Journey & Biography", text: memberForm.bio }],
      },
    ],
  });

  return (
    <main>
      <div className="no-print">
        <PageHero
          eyebrow="Join & Contact"
          title="Join the PTR Alumni Network."
          description="Submit official correspondence or apply for Alumni Directory membership using interactive A4 institutional documents—supporting drafts, file attachments, digital signatures, printing, and PDF download."
          meta="Interactive A4 Forms · Protected Inbox & Alumni Registry"
          icon={Mail}
        >
          <a href="#send-message" className="button-primary">
            Direct Message Form <Send className="size-4" />
          </a>
          <a href="#join" className="button-ghost-light">
            Alumni Membership Form
          </a>
          <a href="#contact-details" className="button-ghost-light">
            Contact Details
          </a>
        </PageHero>
      </div>

      {/* Form 1: Official Direct Message A4 Paper Document */}
      <section id="send-message" className="scroll-mt-24 bg-[#eef3f8] py-16 md:py-22">
        <div className="mx-auto max-w-[1040px] px-3 sm:px-6 lg:px-8">
          <div className="no-print mb-8 flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <SectionHeading
              eyebrow="Form PTRP-FORM-02 · Direct Message"
              title="Write to the PTRP administration."
              body="Complete this interactive A4 correspondence sheet. Submissions are securely stored in the administrator inbox and routed via server email delivery."
            />
            <GlassPanel tone="light" className="shrink-0 px-4 py-3 text-xs">
              <p className="font-extrabold uppercase tracking-wider text-slate-400">Network Inbox Email</p>
              <a href={`mailto:${PTRP_CONTACT_EMAIL}`} className="mt-0.5 block font-bold text-[#0284c7] hover:underline">
                {PTRP_CONTACT_EMAIL}
              </a>
            </GlassPanel>
          </div>

          {contactFeedback && (
            <div
              role={contactFeedback.type === "error" ? "alert" : "status"}
              className={`no-print mb-5 flex items-start gap-3 rounded-2xl border p-4 text-sm leading-relaxed ${
                contactFeedback.type === "success"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                  : contactFeedback.type === "info"
                    ? "border-sky-200 bg-sky-50 text-sky-900"
                    : "border-rose-200 bg-rose-50 text-rose-900"
              }`}
            >
              {contactFeedback.type === "success" ? (
                <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-600" />
              ) : (
                <AlertCircle className="mt-0.5 size-5 shrink-0 text-current" />
              )}
              <div className="flex-1">
                <span>{contactFeedback.text}</span>
                {contactStatus === "submitted" && (
                  <button
                    type="button"
                    onClick={handleContactClear}
                    className="ml-3 text-xs font-bold underline"
                  >
                    New Inquiry
                  </button>
                )}
              </div>
            </div>
          )}

          <label aria-hidden="true" className="no-print absolute -left-[10000px] h-px w-px overflow-hidden">
            Leave empty
            <input tabIndex={-1} autoComplete="off" value={contactForm.website} onChange={(e) => updateContact("website", e.target.value)} />
          </label>

          <A4DocumentShell
            formCode="PTRP-FORM-02"
            formType="contact_inquiry"
            title="Official Direct Message & Institutional Inquiry"
            instructions="Complete all required fields (*). You may attach supporting letters or evidence, export a PDF copy, or submit directly."
            referenceNumber={contactRef}
            status={contactStatus}
            issuedDate={issuedDate}
            mode={contactMode}
            onModeChange={setContactMode}
            onSaveDraft={handleContactSaveDraft}
            lastSavedAt={contactSavedAt}
            onClear={handleContactClear}
            onSubmit={handleContactSubmit}
            submitting={sendingMessage}
            submitLabel="Send Official Inquiry"
            uploadTargetId="inquiry-attachments"
            pdfSpec={buildInquiryPdfSpec}
            readOnly={contactStatus === "submitted"}
          >
            <A4Page
              pageNumber={1}
              totalPages={1}
              formCode="PTRP-FORM-02"
              title="Official Direct Message & Institutional Inquiry"
              subtitle="Protected Administrator Inbox & Institutional Correspondence Sheet"
              referenceNumber={contactRef}
              status={contactStatus}
              issuedDate={issuedDate}
            >
              <A4Section number={1} title="Sender & Correspondence Details">
                <A4FieldGrid columns={2}>
                  <A4Input
                    label="Full Name"
                    required
                    value={contactForm.name}
                    onChange={(v) => updateContact("name", v)}
                    placeholder="Your full name"
                    error={contactErrors.name}
                  />
                  <A4Input
                    label="Email Address"
                    type="email"
                    required
                    value={contactForm.email}
                    onChange={(v) => updateContact("email", v)}
                    placeholder="you@example.com"
                    error={contactErrors.email}
                  />
                  <A4Input
                    label="Phone Number"
                    type="tel"
                    value={contactForm.phone}
                    onChange={(v) => updateContact("phone", v)}
                    placeholder="Optional contact number"
                  />
                  <A4Input
                    label="School / Organization"
                    value={contactForm.organization}
                    onChange={(v) => updateContact("organization", v)}
                    placeholder="Optional school or partner name"
                  />
                  <A4Select
                    label="Inquiry Category"
                    value={contactForm.category}
                    onChange={(v) => updateContact("category", v)}
                    options={[
                      { value: "General Inquiry", label: "General Inquiry" },
                      { value: "Partnership & Institutional Collaboration", label: "Partnership & Collaboration" },
                      { value: "Classroom Story Submission", label: "Classroom Story Submission" },
                      { value: "Profile Update / Correction", label: "Profile Update / Correction" },
                      { value: "Technical Support", label: "Technical Support" },
                    ]}
                  />
                  <A4Input
                    label="Subject"
                    required
                    value={contactForm.subject}
                    onChange={(v) => updateContact("subject", v)}
                    placeholder="Brief subject heading"
                    error={contactErrors.subject}
                  />
                </A4FieldGrid>
              </A4Section>

              <A4Section number={2} title="Inquiry Message">
                <A4Textarea
                  label="Message"
                  required
                  rows={7}
                  value={contactForm.message}
                  onChange={(v) => updateContact("message", v)}
                  placeholder="Write your message to the PTR Alumni Network administration..."
                  error={contactErrors.message}
                />
              </A4Section>

              <A4Section number={3} title="Supporting Attachments (Optional)" id="inquiry-attachments">
                <A4DocumentUploader
                  id="inquiry-attachments-box"
                  formType="contact_inquiry"
                  fieldName="inquiry_attachment"
                  attachments={contactAttachments}
                  onChange={setContactAttachments}
                />
              </A4Section>
            </A4Page>
          </A4DocumentShell>
        </div>
      </section>

      {/* Form 2: Official Alumni Membership Application A4 Document (2 Pages) */}
      <section id="join" className="scroll-mt-24 bg-[#e2e8f0] py-16 md:py-22">
        <div className="mx-auto max-w-[1040px] px-3 sm:px-6 lg:px-8">
          <div className="no-print mb-8 flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <SectionHeading
              eyebrow="Form PTRP-FORM-03 · Alumni Membership"
              title="Join your fellow PTRP graduates."
              body={joinContent.intro}
            />
            <Link href="/register-resident" className="button-secondary shrink-0 text-xs">
              Need Cohort Registration (Form 01)? <ArrowUpRight className="size-3.5" />
            </Link>
          </div>

          {memberSubmittedRef && (
            <div className="no-print mb-5 flex flex-col justify-between gap-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 sm:flex-row sm:items-center">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 size-6 shrink-0 text-emerald-600" />
                <div>
                  <h3 className="font-display text-lg font-extrabold text-emerald-950">
                    Alumni Application Recorded ({memberSubmittedRef})
                  </h3>
                  <p className="mt-1 text-sm text-emerald-900">
                    Your Alumni Membership Application has been logged for administrator approval. You may download the completed PDF or open an email copy below.
                  </p>
                </div>
              </div>
              <button type="button" onClick={handleClearMembership} className="button-secondary shrink-0 text-xs">
                New Application
              </button>
            </div>
          )}

          {mailtoFallbackShown && (
            <div className="no-print mb-5 flex items-start gap-3 rounded-2xl border border-sky-200 bg-sky-50 p-4 text-sm text-sky-900">
              <AlertCircle className="mt-0.5 size-5 shrink-0 text-sky-600" />
              <p>
                The server inbox could not be reached from this static preview.{" "}
                <a href={mailtoHref} className="font-bold underline">
                  Click here to send via your email client
                </a>{" "}
                or click <strong>Download PDF</strong> on the toolbar to attach your completed A4 form.
              </p>
            </div>
          )}

          <label aria-hidden="true" className="no-print absolute -left-[10000px] h-px w-px overflow-hidden">
            Leave empty
            <input tabIndex={-1} autoComplete="off" value={memberForm.website} onChange={(e) => updateMember("website", e.target.value)} />
          </label>

          <A4DocumentShell
            formCode="PTRP-FORM-03"
            formType="alumni_membership"
            title="Official Alumni Network Membership Application"
            instructions="Graduates of PTRP may apply for inclusion in the official alumni directory. Complete Pages 1 & 2, sign, and submit for administrator review."
            referenceNumber={memberRef}
            status={memberStatus}
            issuedDate={issuedDate}
            mode={memberMode}
            onModeChange={setMemberMode}
            currentPage={memberPage}
            totalPages={2}
            onPageChange={setMemberPage}
            pageLabels={["Graduate Profile", "Career & Consent"]}
            showAllPages={memberShowAll}
            onShowAllPagesChange={setMemberShowAll}
            onSaveDraft={handleSaveMemberDraft}
            savingDraft={savingMemberDraft}
            lastSavedAt={memberSavedAt}
            onClear={handleClearMembership}
            onSubmit={handleSubmitMembership}
            submitting={submittingMember}
            submitLabel="Submit Membership"
            uploadTargetId="member-docs"
            pdfSpec={buildMembershipPdfSpec}
            readOnly={Boolean(memberSubmittedRef)}
            extraToolbarActions={
              <a href={mailtoHref} className="a4-tool-btn">
                <Mail className="size-3.5" />
                <span>Open in Email</span>
              </a>
            }
          >
            <A4Page
              pageNumber={1}
              totalPages={2}
              formCode="PTRP-FORM-03"
              title="Official Alumni Network Membership Application"
              subtitle="Graduate Verification & Directory Inclusion Form"
              referenceNumber={memberRef}
              status={memberStatus}
              issuedDate={issuedDate}
              visible={memberShowAll || memberPage === 1}
              rightSlot={
                <A4PhotoUpload
                  photoUrl={memberForm.photoUrl}
                  previewUrl={memberForm.photoPreviewUrl}
                  formType="alumni_membership"
                  onUploaded={(att) => {
                    setMemberForm((prev) => ({
                      ...prev,
                      photoUrl: att.isLocalOnly ? "" : att.url,
                      photoPreviewUrl: att.previewDataUrl || att.url,
                    }));
                    if (att.id) setMemberAttachments((prev) => [...prev.filter((a) => a.fieldName !== "portrait"), att]);
                  }}
                  onRemove={() => {
                    setMemberForm((prev) => ({ ...prev, photoUrl: "", photoPreviewUrl: "" }));
                    setMemberAttachments((prev) => prev.filter((a) => a.fieldName !== "portrait"));
                  }}
                />
              }
            >
              <A4Section number={1} title="Personal & Residency Details">
                <A4FieldGrid columns={2}>
                  <A4Input
                    label="Full Name"
                    required
                    value={memberForm.name}
                    onChange={(v) => updateMember("name", v)}
                    placeholder="Your full name"
                    error={memberErrors.name}
                  />
                  <A4Input
                    label="Email Address"
                    type="email"
                    required
                    value={memberForm.email}
                    onChange={(v) => updateMember("email", v)}
                    placeholder="you@example.com"
                    error={memberErrors.email}
                  />
                  <A4Input
                    label="Phone Number"
                    type="tel"
                    value={memberForm.phone}
                    onChange={(v) => updateMember("phone", v)}
                    placeholder="+250 788 000 000"
                  />
                  <A4Select
                    label="Host Teacher Training College (TTC)"
                    required
                    value={memberForm.ttc}
                    onChange={(v) => updateMember("ttc", v)}
                    options={hostColleges.map((c) => ({ value: c.name, label: `${c.name} (${c.district})` }))}
                    error={memberErrors.ttc}
                  />
                  <A4Select
                    label="Graduation Year"
                    value={memberForm.year}
                    onChange={(v) => updateMember("year", v)}
                    options={[
                      { value: "2024", label: "2024" },
                      { value: "2025", label: "2025" },
                      { value: "2026", label: "2026" },
                    ]}
                  />
                  <A4Input
                    label="Model Primary School"
                    value={memberForm.school}
                    onChange={(v) => updateMember("school", v)}
                    placeholder="Model school name"
                  />
                  <A4Input
                    label="District"
                    value={memberForm.district}
                    onChange={(v) => updateMember("district", v)}
                    placeholder="District name"
                  />
                  <A4Input
                    label="Current Role / Placement"
                    value={memberForm.currentRole}
                    onChange={(v) => updateMember("currentRole", v)}
                    placeholder="e.g. Primary Educator / Mentor"
                  />
                </A4FieldGrid>
              </A4Section>
            </A4Page>

            <A4Page
              pageNumber={2}
              totalPages={2}
              formCode="PTRP-FORM-03"
              title="Official Alumni Network Membership Application"
              referenceNumber={memberRef}
              status={memberStatus}
              issuedDate={issuedDate}
              visible={memberShowAll || memberPage === 2}
            >
              <A4Section number={2} title="Career History & Biography">
                <A4RepeatableTable
                  label="Teaching & Alumni Placements"
                  columns={[
                    { key: "institution", label: "School / Organization", placeholder: "Name of school" },
                    { key: "role", label: "Position Held", placeholder: "Teacher / Coordinator" },
                    { key: "period", label: "Period", placeholder: "2024–Present", widthClass: "w-32" },
                  ]}
                  rows={memberForm.careerRows}
                  onChange={(rows) => updateMember("careerRows", rows as CareerRow[])}
                  emptyRow={emptyCareerRow}
                  addLabel="Add Placement"
                />
                <A4Textarea
                  label="Short Biography & Teaching Journey"
                  rows={4}
                  value={memberForm.bio}
                  onChange={(v) => updateMember("bio", v)}
                  placeholder="Share your experience in PTRP and your current impact..."
                />
              </A4Section>

              <A4Section number={3} title="Supporting Documents" id="member-docs">
                <A4DocumentUploader
                  id="member-docs-box"
                  formType="alumni_membership"
                  fieldName="alumni_credential"
                  attachments={memberAttachments.filter((a) => a.fieldName !== "portrait" && a.fieldName !== "signature")}
                  onChange={(docs) => {
                    const special = memberAttachments.filter((a) => a.fieldName === "portrait" || a.fieldName === "signature");
                    setMemberAttachments([...special, ...docs]);
                  }}
                />
              </A4Section>

              <A4Section number={4} title="Directory Consent & Signature">
                <A4DeclarationBox
                  text="I consent to my name, host TTC, model school, and district appearing in the public alumni directory after administrator review. I understand I can request edits or removal at any time."
                  checked={memberForm.consent}
                  onChange={(checked) => updateMember("consent", checked)}
                  error={memberErrors.consent}
                />
                <A4SignatureField
                  signatureUrl={memberForm.signatureUrl}
                  previewDataUrl={memberForm.signaturePreviewUrl}
                  signerName={memberForm.name}
                  signedDate={issuedDate}
                  formType="alumni_membership"
                  onChange={(url, preview) => {
                    setMemberForm((prev) => ({
                      ...prev,
                      signatureUrl: url.startsWith("data:") ? "" : url,
                      signaturePreviewUrl: preview || url,
                    }));
                  }}
                />
              </A4Section>
            </A4Page>
          </A4DocumentShell>
        </div>
      </section>

      {/* Contact Channels & Socials */}
      <section id="contact-details" className="no-print scroll-mt-24 bg-white py-20 md:py-28">
        <div className="mx-auto max-w-[1400px] px-5 md:px-8 lg:px-12">
          <SectionHeading eyebrow="Contact Channels" title="Reach the PTR Alumni Network." body={joinContent.contact.note} />

          <div className="mt-10 grid gap-5 lg:grid-cols-3">
            <GlassPanel tone="frost" hover className="p-6 sm:p-7">
              <span className="flex size-11 items-center justify-center rounded-xl bg-[#0098d9]/12 text-[#0284c7]">
                <Mail className="size-5" />
              </span>
              <p className="mt-5 text-xs font-extrabold uppercase tracking-wider text-slate-400">Official Email</p>
              <a
                href={`mailto:${PTRP_CONTACT_EMAIL}`}
                className="font-display mt-1.5 block break-all text-lg font-extrabold text-[#0284c7] hover:underline"
              >
                {PTRP_CONTACT_EMAIL}
              </a>
              <p className="mt-2.5 text-sm leading-6 text-[#52677d]">
                Membership requests, institutional partnerships, media submissions, and corrections.
              </p>
            </GlassPanel>

            <GlassPanel tone="frost" hover className="p-6 sm:p-7">
              <span className="flex size-11 items-center justify-center rounded-xl bg-[#0098d9]/12 text-[#0284c7]">
                <Phone className="size-5" />
              </span>
              <p className="mt-5 text-xs font-extrabold uppercase tracking-wider text-slate-400">Phone</p>
              <p className="font-display mt-1.5 text-lg font-extrabold text-[#0b2347]">{joinContent.contact.phone}</p>
              <p className="mt-2.5 text-sm leading-6 text-[#52677d]">
                A verified network telephone line will be published once confirmed by programme leadership.
              </p>
            </GlassPanel>

            <GlassPanel tone="frost" hover className="p-6 sm:p-7">
              <span className="flex size-11 items-center justify-center rounded-xl bg-[#0098d9]/12 text-[#0284c7]">
                <MapPin className="size-5" />
              </span>
              <p className="mt-5 text-xs font-extrabold uppercase tracking-wider text-slate-400">Location</p>
              <p className="font-display mt-1.5 text-base font-extrabold text-[#0b2347]">{joinContent.contact.address}</p>
              <p className="mt-2.5 flex items-center gap-2 text-sm leading-6 text-[#52677d]">
                <Clock className="size-4 shrink-0 text-[#0284c7]" /> Response times subject to confirmation.
              </p>
            </GlassPanel>
          </div>

          <div className="mt-8 flex flex-col gap-6 rounded-2xl border border-[#0b2347] bg-gradient-to-r from-[#06142e] via-[#0b2347] to-[#113968] p-7 text-white shadow-xl sm:p-9 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <span className="glass-pill">Social Channels</span>
              <p className="font-display mt-3 text-xl font-extrabold text-white">
                Follow classroom stories, events, and cohort updates.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              {socialLinks.map((social) => {
                const Icon = socialIcons[social.key] ?? AtSign;
                return (
                  <a
                    key={social.key}
                    href={social.href}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`PTR Alumni Network on ${social.label}`}
                    className="inline-flex items-center gap-2 rounded-xl border border-white/18 bg-white/[0.08] px-3.5 py-2 text-xs font-bold text-white backdrop-blur-md transition hover:border-[#7dd3fc] hover:bg-white/[0.15]"
                  >
                    <Icon className="size-3.5 text-[#7dd3fc]" />
                    {social.label}
                  </a>
                );
              })}
            </div>
          </div>

          <div className="mt-16">
            <SectionHeading eyebrow="Frequently Asked Questions" title="Quick answers before you write." />
            <div className="mt-8 grid gap-5 md:grid-cols-2">
              {[
                {
                  question: "Who can join the PTR Alumni Network?",
                  answer:
                    "Graduates of the Primary Teacher Residency Program can join the directory. Mentors, school leaders, and partners are welcome to collaborate with the network.",
                },
                {
                  question: "Does membership cost anything?",
                  answer:
                    "No. Membership is completely free. The platform exists to connect resident teachers and share classroom practice.",
                },
                {
                  question: "Will my phone number or email be public?",
                  answer:
                    "Contact details are never displayed publicly without explicit member consent and administrator review.",
                },
                {
                  question: "How do I submit a classroom story or photograph?",
                  answer:
                    "Use the Direct Message A4 form above, attach supporting photos or documents, and submit directly to the protected inbox.",
                },
              ].map((item) => (
                <div key={item.question} className="surface-card p-6">
                  <h3 className="font-display text-base font-extrabold text-[#0b2347]">{item.question}</h3>
                  <p className="mt-2 text-sm leading-7 text-[#52677d]">{item.answer}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="no-print cta-band py-16 md:py-20">
        <div className="mx-auto flex max-w-[1400px] flex-col gap-6 px-5 md:flex-row md:items-center md:justify-between md:px-8 lg:px-12">
          <div className="flex items-center gap-4">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-xl border border-white/18 bg-white/10 text-[#7dd3fc]">
              <UsersRound className="size-6" />
            </span>
            <div>
              <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-[#7dd3fc]">100 Teachers · One Network</p>
              <p className="font-display mt-1 text-xl font-extrabold text-white">Inspire, Educate and Empower.</p>
            </div>
          </div>
          <Link href="/alumni" className="button-ghost-light">
            Meet the Alumni <ArrowUpRight className="size-4" />
          </Link>
        </div>
      </section>
    </main>
  );
}
