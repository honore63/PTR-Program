import { useEffect, useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  CheckCircle2,
  ExternalLink,
  Loader2,
  Mail,
  Plus,
  RefreshCw,
  Send,
  Settings,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { apiRequest, queryKeys, useApiQuery } from "@/lib/api";

type EmailConfig = {
  senderEmail: string;
  smtpHost: string;
  smtpPort: number;
  smtpUser: string;
  hasPassword: boolean;
};

type EmailContact = {
  id: number;
  name: string | null;
  email: string;
  groupLabel: string;
  notes: string | null;
  createdAt: string;
};

type OutboundEmail = {
  id: number;
  senderEmail: string;
  recipientEmails: string;
  subject: string;
  body: string;
  recipientGroup: string | null;
  deliveryStatus: "sent" | "queued" | "failed";
  deliveryError: string | null;
  createdAt: string;
};

type DirectoryRecipient = {
  name: string;
  email: string;
  category: string;
};

type OverviewResponse = {
  config: EmailConfig;
  contacts: EmailContact[];
  outboundEmails: OutboundEmail[];
  directoryRecipients: DirectoryRecipient[];
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function parseRecipients(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed.map(String);
  } catch {
    // ignore
  }
  return raw
    .split(/[,;\s]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function buildGmailComposeUrl(toList: string[], subject: string, body: string): string {
  const params = new URLSearchParams({
    view: "cm",
    fs: "1",
    to: toList.join(","),
    su: subject,
    body,
  });
  return `https://mail.google.com/mail/?${params.toString()}`;
}

export function AdminEmailCenterPanel({
  prefill,
  onClearPrefill,
}: {
  prefill?: { to: string; subject: string } | null;
  onClearPrefill?: () => void;
}) {
  const qc = useQueryClient();
  const overview = useApiQuery<OverviewResponse>(queryKeys.adminEmailOverview, "admin/email/overview", true);

  const [recipients, setRecipients] = useState<string[]>([]);
  const [emailInput, setEmailInput] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [recipientGroup, setRecipientGroup] = useState("Custom");
  const [saveNewRecipients, setSaveNewRecipients] = useState(true);

  const [contactName, setContactName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactGroup, setContactGroup] = useState("Custom");
  const [directoryFilter, setDirectoryFilter] = useState("");

  const [showSmtpSettings, setShowSmtpSettings] = useState(false);
  const [senderEmail, setSenderEmail] = useState("primaryteachingteacher100@gmail.com");
  const [smtpHost, setSmtpHost] = useState("smtp.gmail.com");
  const [smtpPort, setSmtpPort] = useState("465");
  const [smtpUser, setSmtpUser] = useState("primaryteachingteacher100@gmail.com");
  const [smtpAppPassword, setSmtpAppPassword] = useState("");

  useEffect(() => {
    if (overview.data?.config) {
      setSenderEmail(overview.data.config.senderEmail || "primaryteachingteacher100@gmail.com");
      setSmtpHost(overview.data.config.smtpHost || "smtp.gmail.com");
      setSmtpPort(String(overview.data.config.smtpPort || 465));
      setSmtpUser(overview.data.config.smtpUser || overview.data.config.senderEmail || "primaryteachingteacher100@gmail.com");
    }
  }, [overview.data?.config]);

  useEffect(() => {
    if (prefill) {
      const clean = prefill.to.trim().toLowerCase();
      if (EMAIL_RE.test(clean)) {
        setRecipients((prev) => (prev.includes(clean) ? prev : [...prev, clean]));
      }
      if (prefill.subject) {
        setSubject(prefill.subject.startsWith("Re:") ? prefill.subject : `Re: ${prefill.subject}`);
      }
      onClearPrefill?.();
    }
  }, [prefill, onClearPrefill]);

  const invalidate = async () => {
    await qc.invalidateQueries({ queryKey: queryKeys.adminEmailOverview });
  };

  const addEmailsFromText = (raw: string) => {
    const parts = raw
      .split(/[,;\n\s]+/)
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    if (parts.length === 0) return;

    const valid: string[] = [];
    const invalid: string[] = [];
    for (const p of parts) {
      if (EMAIL_RE.test(p)) valid.push(p);
      else invalid.push(p);
    }

    if (valid.length > 0) {
      setRecipients((prev) => Array.from(new Set([...prev, ...valid])));
      setEmailInput("");
      toast.success(`Added ${valid.length} email address${valid.length > 1 ? "es" : ""}.`);
    }
    if (invalid.length > 0) {
      toast.error(`Invalid email format: ${invalid.join(", ")}`);
    }
  };

  const sendMut = useMutation({
    mutationFn: () =>
      apiRequest<{ deliveryStatus: string; message: string }>("admin/email/send", {
        method: "POST",
        body: {
          recipients,
          subject,
          body,
          senderEmail,
          recipientGroup,
          saveNewRecipients,
        },
      }),
    onSuccess: async (res) => {
      if (res.deliveryStatus === "sent") {
        toast.success(res.message);
        setSubject("");
        setBody("");
        setRecipients([]);
      } else {
        toast.warning(res.message);
      }
      await invalidate();
    },
    onError: (err: Error) => toast.error(err.message || "Failed to send email."),
  });

  const retryMut = useMutation({
    mutationFn: (id: number) =>
      apiRequest<{ deliveryStatus: string; message: string }>(`admin/email/outbound/${id}/retry`, {
        method: "POST",
      }),
    onSuccess: async (res) => {
      (res.deliveryStatus === "sent" ? toast.success : toast.error)(res.message);
      await invalidate();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const saveContactMut = useMutation({
    mutationFn: () =>
      apiRequest("admin/email/contacts", {
        method: "POST",
        body: { name: contactName.trim() || null, email: contactEmail.trim(), groupLabel: contactGroup },
      }),
    onSuccess: async () => {
      toast.success("Email contact added.");
      setContactName("");
      setContactEmail("");
      await invalidate();
    },
    onError: (err: Error) => toast.error(err.message || "Could not add contact."),
  });

  const deleteContactMut = useMutation({
    mutationFn: (id: number) => apiRequest(`admin/email/contacts/${id}`, { method: "DELETE" }),
    onSuccess: async () => {
      toast.success("Contact removed.");
      await invalidate();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const saveConfigMut = useMutation({
    mutationFn: () =>
      apiRequest("admin/email/config", {
        method: "PUT",
        body: {
          senderEmail,
          smtpHost,
          smtpPort: Number(smtpPort) || 465,
          smtpUser,
          ...(smtpAppPassword.trim() ? { smtpAppPassword: smtpAppPassword.trim() } : {}),
        },
      }),
    onSuccess: async () => {
      toast.success("Sender & Gmail SMTP settings saved.");
      setSmtpAppPassword("");
      setShowSmtpSettings(false);
      await invalidate();
    },
    onError: (err: Error) => toast.error(err.message || "Could not save SMTP settings."),
  });

  const contacts = overview.data?.contacts ?? [];
  const outboundEmails = overview.data?.outboundEmails ?? [];
  const directoryRecipients = overview.data?.directoryRecipients ?? [];
  const cfg = overview.data?.config;

  const filteredDirectory = useMemo(() => {
    const q = directoryFilter.trim().toLowerCase();
    const list = directoryRecipients.filter(
      (r) => !q || r.name.toLowerCase().includes(q) || r.email.toLowerCase().includes(q) || r.category.toLowerCase().includes(q),
    );
    return list.slice(0, 30);
  }, [directoryRecipients, directoryFilter]);

  const addCategory = (category: string) => {
    const matching = directoryRecipients.filter((r) => r.category === category).map((r) => r.email);
    if (matching.length === 0) {
      toast.info(`No ${category} email addresses found yet.`);
      return;
    }
    setRecipients((prev) => Array.from(new Set([...prev, ...matching])));
    setRecipientGroup(category);
    toast.success(`Added ${matching.length} ${category} email(s).`);
  };

  return (
    <div className="space-y-6">
      {/* Sender Status & SMTP Configuration Banner */}
      <section className="admin-panel">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="eyebrow text-[#38bdf8]">Platform Email Sender</p>
            <h3 className="flex flex-wrap items-center gap-2">
              <Mail className="size-4 text-[#38bdf8]" />
              <span>Sending as: {cfg?.senderEmail || senderEmail}</span>
              <span className={`admin-status ${cfg?.hasPassword ? "admin-status-published" : "admin-status-draft"}`}>
                {cfg?.hasPassword ? "Gmail SMTP Connected" : "Gmail App Password Not Set"}
              </span>
            </h3>
            <p className="mt-1 text-xs text-slate-300">
              Add any recipient email address below or pick Coordinators, Mentors, and Residents to send announcements and replies directly from{" "}
              <strong>{cfg?.senderEmail || "primaryteachingteacher100@gmail.com"}</strong>.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowSmtpSettings((prev) => !prev)}
            className="admin-table-action inline-flex items-center gap-1.5"
          >
            <Settings className="size-3.5" />
            <span>{showSmtpSettings ? "Hide Gmail SMTP Setup" : "Gmail SMTP Setup"}</span>
          </button>
        </div>

        {showSmtpSettings && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveConfigMut.mutate();
            }}
            className="mt-4 grid gap-3 border-t border-white/10 pt-4 sm:grid-cols-2 lg:grid-cols-5"
          >
            <label className="block text-xs font-bold">
              Sender Email (From)
              <input
                type="email"
                required
                value={senderEmail}
                onChange={(e) => setSenderEmail(e.target.value)}
                className="mt-1 w-full rounded-xl px-3 py-2 text-xs"
              />
            </label>
            <label className="block text-xs font-bold">
              SMTP Host
              <input
                value={smtpHost}
                onChange={(e) => setSmtpHost(e.target.value)}
                placeholder="smtp.gmail.com"
                className="mt-1 w-full rounded-xl px-3 py-2 text-xs"
              />
            </label>
            <label className="block text-xs font-bold">
              SMTP Port
              <input
                type="number"
                value={smtpPort}
                onChange={(e) => setSmtpPort(e.target.value)}
                className="mt-1 w-full rounded-xl px-3 py-2 text-xs"
              />
            </label>
            <label className="block text-xs font-bold">
              SMTP Username
              <input
                value={smtpUser}
                onChange={(e) => setSmtpUser(e.target.value)}
                className="mt-1 w-full rounded-xl px-3 py-2 text-xs"
              />
            </label>
            <label className="block text-xs font-bold">
              Gmail App Password
              <input
                type="password"
                value={smtpAppPassword}
                onChange={(e) => setSmtpAppPassword(e.target.value)}
                placeholder={cfg?.hasPassword ? "Saved (enter to update)" : "16-char Google App Password"}
                className="mt-1 w-full rounded-xl px-3 py-2 text-xs"
              />
            </label>
            <div className="sm:col-span-2 lg:col-span-5 flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] text-slate-400">
                Use a Google App Password for {senderEmail} (Google Account → Security → 2-Step Verification → App passwords).
              </p>
              <button type="submit" disabled={saveConfigMut.isPending} className="button-primary text-xs">
                {saveConfigMut.isPending && <Loader2 className="size-3.5 animate-spin" />}
                <span>Save Sender &amp; SMTP Settings</span>
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Main Split: Email Composer + Platform Address Book */}
      <div className="grid gap-6 lg:grid-cols-[1.25fr_0.75fr]">
        {/* Compose & Send */}
        <section className="admin-panel space-y-4">
          <div className="admin-panel-heading">
            <div>
              <p className="eyebrow text-[#38bdf8]">Compose &amp; Send</p>
              <h3>Send Email from {cfg?.senderEmail || senderEmail}</h3>
            </div>
          </div>

          {/* Add Recipient Email */}
          <div className="space-y-2">
            <label className="block text-xs font-bold">
              Add Recipient Email Address(es)
            </label>
            <div className="flex flex-wrap gap-2">
              <input
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addEmailsFromText(emailInput);
                  }
                }}
                placeholder="Type or paste email(s), e.g. teacher@school.rw"
                className="min-w-0 w-full flex-1 rounded-xl px-3 py-2 text-xs sm:min-w-[220px]"
              />
              <button
                type="button"
                onClick={() => addEmailsFromText(emailInput)}
                className="button-secondary inline-flex items-center gap-1.5 text-xs"
              >
                <Plus className="size-3.5" />
                <span>Add Email</span>
              </button>
            </div>

            {/* Quick-Add Platform Groups */}
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="text-[11px] font-semibold text-slate-400">Quick-add group:</span>
              <button type="button" onClick={() => addCategory("Coordinator")} className="admin-table-action text-[11px]">
                + Coordinators
              </button>
              <button type="button" onClick={() => addCategory("Mentor")} className="admin-table-action text-[11px]">
                + Mentors
              </button>
              <button type="button" onClick={() => addCategory("Resident")} className="admin-table-action text-[11px]">
                + Residents
              </button>
              <button
                type="button"
                onClick={() => {
                  if (contacts.length === 0) {
                    toast.info("No saved email contacts yet.");
                    return;
                  }
                  setRecipients((prev) => Array.from(new Set([...prev, ...contacts.map((c) => c.email)])));
                  toast.success(`Added ${contacts.length} saved contact(s).`);
                }}
                className="admin-table-action text-[11px]"
              >
                + Saved Contacts ({contacts.length})
              </button>
              {recipients.length > 0 && (
                <button
                  type="button"
                  onClick={() => setRecipients([])}
                  className="admin-table-action admin-danger text-[11px]"
                >
                  Clear All ({recipients.length})
                </button>
              )}
            </div>

            {/* Selected Recipient Chips */}
            {recipients.length > 0 && (
              <div className="flex flex-wrap gap-1.5 rounded-xl border border-white/10 p-2.5">
                {recipients.map((email) => (
                  <span
                    key={email}
                    className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/30 bg-sky-500/15 px-2.5 py-1 text-[11px] font-semibold text-sky-200"
                  >
                    {email}
                    <button
                      type="button"
                      onClick={() => setRecipients((prev) => prev.filter((r) => r !== email))}
                      className="text-sky-300 hover:text-white"
                      aria-label={`Remove ${email}`}
                    >
                      <X className="size-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (emailInput.trim() && EMAIL_RE.test(emailInput.trim().toLowerCase())) {
                const extra = emailInput.trim().toLowerCase();
                if (!recipients.includes(extra)) {
                  setRecipients((prev) => [...prev, extra]);
                }
              }
              sendMut.mutate();
            }}
            className="space-y-3"
          >
            <label className="block text-xs font-bold">
              Subject *
              <input
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g. PTRP Cohort Update & Schedule"
                className="mt-1 w-full rounded-xl px-3 py-2 text-xs"
              />
            </label>
            <label className="block text-xs font-bold">
              Message *
              <textarea
                required
                rows={6}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Write your announcement, invitation, or reply here…"
                className="mt-1 w-full rounded-xl px-3 py-2 text-xs"
              />
            </label>
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <label className="flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={saveNewRecipients}
                  onChange={(e) => setSaveNewRecipients(e.target.checked)}
                  className="size-4 accent-[#0098d9]"
                />
                <span>Save new recipient email(s) to Address Book</span>
              </label>
              <div className="flex flex-wrap gap-2">
                {recipients.length > 0 && (
                  <a
                    href={buildGmailComposeUrl(recipients, subject, body)}
                    target="_blank"
                    rel="noreferrer"
                    className="button-secondary inline-flex items-center gap-1.5 text-xs"
                  >
                    <ExternalLink className="size-3.5" />
                    <span>Open in Gmail</span>
                  </a>
                )}
                <button
                  type="submit"
                  disabled={sendMut.isPending || recipients.length === 0}
                  className="button-primary inline-flex items-center gap-1.5 text-xs"
                >
                  {sendMut.isPending ? <Loader2 className="size-3.5 animate-spin" /> : <Send className="size-3.5" />}
                  <span>Send Email ({recipients.length})</span>
                </button>
              </div>
            </div>
          </form>
        </section>

        {/* Address Book & Platform Directory */}
        <section className="admin-panel space-y-4">
          <div>
            <p className="eyebrow text-[#38bdf8]">Saved &amp; Platform Contacts</p>
            <h3 className="flex items-center gap-2">
              <UserPlus className="size-4 text-[#38bdf8]" />
              <span>Add Email Contact</span>
            </h3>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveContactMut.mutate();
            }}
            className="space-y-2.5 border-b border-white/10 pb-4"
          >
            <input
              value={contactName}
              onChange={(e) => setContactName(e.target.value)}
              placeholder="Contact Name (optional)"
              className="w-full rounded-xl px-3 py-2 text-xs"
            />
            <input
              required
              type="email"
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              placeholder="Email Address *"
              className="w-full rounded-xl px-3 py-2 text-xs"
            />
            <div className="flex gap-2">
              <select
                value={contactGroup}
                onChange={(e) => setContactGroup(e.target.value)}
                className="flex-1 rounded-xl px-3 py-2 text-xs"
              >
                <option value="Custom">Custom Contact</option>
                <option value="Coordinator">Coordinator</option>
                <option value="Mentor">Mentor</option>
                <option value="Resident">Resident Teacher</option>
                <option value="Partner">Partner / School</option>
              </select>
              <button type="submit" disabled={saveContactMut.isPending} className="button-primary text-xs">
                {saveContactMut.isPending ? <Loader2 className="size-3.5 animate-spin" /> : "Save Contact"}
              </button>
            </div>
          </form>

          {/* Saved Address Book */}
          <div className="space-y-2">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Saved Email List ({contacts.length})
            </p>
            <div className="max-h-44 space-y-1.5 overflow-y-auto pr-1">
              {contacts.length === 0 ? (
                <p className="text-xs text-slate-400">No saved contacts yet. Add an email above.</p>
              ) : (
                contacts.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-white/10 px-3 py-2 text-xs"
                  >
                    <button
                      type="button"
                      onClick={() => setRecipients((prev) => (prev.includes(c.email) ? prev : [...prev, c.email]))}
                      className="min-w-0 flex-1 text-left"
                      title="Click to add as recipient"
                    >
                      <p className="truncate font-semibold">{c.name || c.email}</p>
                      <p className="truncate text-[11px] text-slate-400">
                        {c.email} · {c.groupLabel}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteContactMut.mutate(c.id)}
                      className="rounded p-1 text-rose-400 hover:text-rose-300"
                      title="Delete contact"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Platform Directory Quick-Pick */}
          <div className="space-y-2 border-t border-white/10 pt-3">
            <div className="flex items-center justify-between gap-2">
              <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-400">
                <Users className="size-3.5" />
                <span>Platform Directory ({directoryRecipients.length})</span>
              </p>
            </div>
            <input
              value={directoryFilter}
              onChange={(e) => setDirectoryFilter(e.target.value)}
              placeholder="Search resident, coordinator, or email…"
              className="w-full rounded-xl px-3 py-1.5 text-xs"
            />
            <div className="max-h-44 space-y-1.5 overflow-y-auto pr-1">
              {filteredDirectory.map((d) => (
                <button
                  key={`${d.category}-${d.email}`}
                  type="button"
                  onClick={() => setRecipients((prev) => (prev.includes(d.email) ? prev : [...prev, d.email]))}
                  className="flex w-full items-center justify-between gap-2 rounded-xl border border-white/10 px-3 py-1.5 text-left text-xs hover:border-sky-400/40"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{d.name}</p>
                    <p className="truncate text-[11px] text-slate-400">{d.email}</p>
                  </div>
                  <span className="shrink-0 rounded-full border border-white/10 px-2 py-0.5 text-[10px] font-bold text-sky-300">
                    + {d.category}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Outbound Communication Log */}
      <section className="admin-panel space-y-3">
        <div className="admin-panel-heading">
          <div>
            <p className="eyebrow text-[#38bdf8]">Communication History</p>
            <h3>Sent &amp; Queued Platform Emails ({outboundEmails.length})</h3>
          </div>
        </div>

        {outboundEmails.length === 0 ? (
          <p className="admin-muted py-6 text-center text-xs">No emails sent from the platform yet.</p>
        ) : (
          <div className="space-y-2.5">
            {outboundEmails.map((item) => {
              const recList = parseRecipients(item.recipientEmails);
              return (
                <div key={item.id} className="rounded-xl border border-white/10 p-4 text-xs">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-bold text-sm">{item.subject}</p>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        From: <strong>{item.senderEmail}</strong> → To: {recList.join(", ")} ·{" "}
                        {item.createdAt ? new Date(item.createdAt).toLocaleString() : ""}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`admin-status ${
                          item.deliveryStatus === "sent"
                            ? "admin-status-published"
                            : item.deliveryStatus === "failed"
                              ? "admin-status-danger"
                              : "admin-status-draft"
                        }`}
                      >
                        {item.deliveryStatus === "sent" && <CheckCircle2 className="mr-1 inline size-3" />}
                        {item.deliveryStatus}
                      </span>
                      {item.deliveryStatus !== "sent" && (
                        <>
                          <button
                            type="button"
                            onClick={() => retryMut.mutate(item.id)}
                            disabled={retryMut.isPending}
                            className="admin-table-action inline-flex items-center gap-1 text-[11px]"
                          >
                            <RefreshCw className="size-3" /> Retry SMTP
                          </button>
                          <a
                            href={buildGmailComposeUrl(recList, item.subject, item.body)}
                            target="_blank"
                            rel="noreferrer"
                            className="admin-table-action inline-flex items-center gap-1 text-[11px]"
                          >
                            <ExternalLink className="size-3" /> Open in Gmail
                          </a>
                        </>
                      )}
                    </div>
                  </div>
                  <p className="mt-2 whitespace-pre-wrap text-slate-300">{item.body}</p>
                  {item.deliveryError && (
                    <p className="mt-2 text-[11px] text-amber-300">{item.deliveryError}</p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
