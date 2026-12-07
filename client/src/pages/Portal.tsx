import { useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  AtSign,
  CheckCircle2,
  Eye,
  EyeOff,
  Facebook,
  FileText,
  Instagram,
  KeyRound,
  LayoutDashboard,
  Linkedin,
  Loader2,
  Lock,
  LogOut,
  Music2,
  Send,
  ShieldCheck,
  UsersRound,
  X,
  Youtube,
} from "lucide-react";
import { Link, useLocation } from "wouter";
import { toast } from "sonner";
import { brand, socialLinks, type Language } from "@/data/ptrp";
import { BrandMark } from "@/components/ptrp/BrandMark";
import { PublicImage } from "@/components/ptrp/PublicImage";
import { useAuth } from "@/_core/hooks/useAuth";
import { apiRequest, queryKeys, useApiQuery } from "@/lib/api";
import { A4DocumentShell, A4Page } from "@/components/ptrp/a4/A4DocumentShell";
import { A4FieldGrid, A4Input, A4Section } from "@/components/ptrp/a4/A4Fields";
import { A4SubmissionDocumentView } from "@/components/ptrp/a4/A4SubmissionDocumentView";
import { getA4StatusMeta } from "@/components/ptrp/a4/a4Helpers";
import type { A4SubmissionRecord } from "@/components/ptrp/a4/types";

type PortalProps = { language: Language };
type AuthMode = "login" | "register" | "forgot" | "reset";

const socialIconMap: Record<
  string,
  typeof Instagram | typeof Facebook | typeof Send | typeof Youtube | typeof Linkedin | typeof Music2 | typeof AtSign
> = {
  instagram: Instagram,
  facebook: Facebook,
  threads: Send,
  youtube: Youtube,
  linkedin: Linkedin,
  tiktok: Music2,
  x: AtSign,
};

export default function Portal({ language: _language }: PortalProps) {
  const [, setLocation] = useLocation();
  const { user, login, register, forgotPassword, resetPassword, logout } = useAuth();

  const [mode, setMode] = useState<AuthMode>("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [name, setName] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Authenticated member security & submissions state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [changingPassword, setChangingPassword] = useState(false);
  const [inspectedSubmission, setInspectedSubmission] = useState<A4SubmissionRecord | null>(null);

  const mySubmissionsQuery = useApiQuery<A4SubmissionRecord[]>(
    queryKeys.myFormSubmissions,
    "forms/my-submissions",
    Boolean(user),
  );

  const issuedDate = useMemo(() => new Date().toISOString().slice(0, 10), []);

  const handleLogin = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    if (!username.trim()) {
      setErrorMsg("Please enter your email address or username.");
      return;
    }
    if (!password) {
      setErrorMsg("Please enter your password.");
      return;
    }
    setSubmitting(true);
    try {
      const loggedUser: any = await login({ identifier: username.trim(), password });
      if (loggedUser.role === "admin" || loggedUser.role === "super_admin" || loggedUser.role === "editor") {
        toast.success(
          loggedUser.role === "super_admin"
            ? "Super administrator access confirmed. Opening the admin portal…"
            : loggedUser.role === "admin"
              ? "Administrator access confirmed. Opening the admin portal…"
              : "Editor access confirmed. Opening the admin portal…",
        );
        setLocation("/admin");
        return;
      }
      if (
        loggedUser.account_type === "resident_teacher" ||
        loggedUser.residentProfile?.status === "approved" ||
        loggedUser.residentProfile?.status === "published"
      ) {
        toast.success("Welcome to the Residents Portal!");
        setLocation("/resident-portal");
        return;
      }
      toast.success("Signed in successfully. Welcome to the PTR Alumni Network.");
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to sign in. Please verify your credentials.");
      toast.error(err.message || "Sign-in failed");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    if (!name.trim() || !username.trim() || !password) {
      setErrorMsg("Please fill in all required fields.");
      return;
    }
    if (password.length < 8) {
      setErrorMsg("Password must be at least 8 characters long.");
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg("Passwords do not match.");
      return;
    }
    setSubmitting(true);
    try {
      const newUser = await register({ name: name.trim(), email: username.trim(), password });
      toast.success("Account registered successfully!");
      if (newUser.role === "admin" || newUser.role === "super_admin" || newUser.role === "editor") {
        setLocation("/admin");
      }
    } catch (err: any) {
      setErrorMsg(err.message || "Registration failed. Email may already be in use.");
      toast.error(err.message || "Registration failed");
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgot = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    if (!username.trim()) {
      setErrorMsg("Please enter your account email.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await forgotPassword(username.trim());
      setSuccessMsg(res.message || "Password reset instructions generated.");
      toast.success("Reset request submitted.");
      if (res.resetToken) {
        setResetToken(res.resetToken);
      }
    } catch (err: any) {
      setErrorMsg(err.message || "Could not process password reset request.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    if (!resetToken.trim() || !password) {
      setErrorMsg("Reset token and new password are required.");
      return;
    }
    if (password.length < 8) {
      setErrorMsg("Password must be at least 8 characters long.");
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg("Passwords do not match.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await resetPassword({ token: resetToken.trim(), password });
      toast.success(res.message || "Password reset successfully!");
      setSuccessMsg("Your password has been reset. You may now sign in.");
      setMode("login");
      setPassword("");
      setConfirmPassword("");
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to reset password. The token may be expired.");
      toast.error(err.message || "Reset failed");
    } finally {
      setSubmitting(false);
    }
  };

  const handleChangePassword = async () => {
    if (!currentPassword || !newPassword) {
      toast.error("Enter both your current password and a new password.");
      return;
    }
    if (newPassword.length < 8) {
      toast.error("New password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmNewPassword) {
      toast.error("New passwords do not match.");
      return;
    }
    setChangingPassword(true);
    try {
      await apiRequest("auth/change-password", {
        method: "POST",
        body: { currentPassword, newPassword },
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmNewPassword("");
      toast.success("Password updated successfully.");
    } catch (err: any) {
      toast.error(err?.message || "Failed to update password.");
    } finally {
      setChangingPassword(false);
    }
  };

  const canOpenAdmin =
    user?.role === "admin" || user?.role === "super_admin" || user?.role === "editor";

  const submissions = mySubmissionsQuery.data ?? [];

  return (
    <main className="relative isolate flex min-h-screen flex-col overflow-hidden bg-[#06142e] text-white">
      {/* Ambient Institutional Backdrop (Zero Covered Photographs) */}
      <div className="no-print pointer-events-none fixed inset-0 -z-10" aria-hidden="true">
        <div className="absolute inset-0 bg-[linear-gradient(120deg,#040e21_0%,#081b3a_52%,#072542_100%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_80%_15%,rgba(0,152,217,0.22),transparent_44%),radial-gradient(circle_at_15%_85%,rgba(20,184,166,0.16),transparent_42%)]" />
      </div>

      {/* Translucent Top Header */}
      <header className="no-print sticky top-0 z-40 border-b border-white/12 bg-[#06142e]/70 backdrop-blur-xl">
        <div className="mx-auto flex h-[74px] max-w-[1400px] items-center justify-between px-5 md:px-8 lg:px-12">
          <BrandMark light />
          <Link href="/" className="button-ghost-light px-4 py-2 text-xs">
            <ArrowLeft className="size-4" /> Back to Website
          </Link>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-[1400px] flex-1 flex-col gap-10 px-4 py-10 md:px-8 lg:px-12">
        {user ? (
          /* -------------------- Authenticated Member Workspace -------------------- */
          <div className="space-y-10">
            <div className="no-print grid gap-6 lg:grid-cols-[1.15fr_0.85fr] lg:items-center">
              <div className="glass-panel-dark p-6 sm:p-8">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/12 pb-5">
                  <BrandMark light compact asLink={false} />
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-emerald-200">
                    <span className="size-2 rounded-full bg-emerald-400" />
                    {user.role === "super_admin"
                      ? "Super Administrator"
                      : user.role === "admin"
                        ? "Administrator"
                        : user.role === "editor"
                          ? "Content Editor"
                          : "Member Account"}
                  </span>
                </div>
                <p className="mt-5 text-xs font-extrabold uppercase tracking-wider text-[#7dd3fc]">
                  Authenticated Session
                </p>
                <h1 className="font-display mt-1 text-2xl font-extrabold text-white sm:text-3xl">
                  Welcome back, {user.name || user.email}
                </h1>
                <p className="mt-1 text-sm text-slate-300">Signed in as {user.email}</p>

                <div className="mt-6 flex flex-wrap gap-3">
                  {canOpenAdmin && (
                    <Link href="/admin" className="button-primary text-xs">
                      <LayoutDashboard className="size-4" />
                      Open {user.role === "editor" ? "Editor" : "Administrator"} Portal
                    </Link>
                  )}
                  <Link href="/register-resident" className="button-ghost-light text-xs">
                    Resident Registration Form
                  </Link>
                  <Link href="/contact" className="button-ghost-light text-xs">
                    Inquiry & Membership Forms
                  </Link>
                  <button type="button" onClick={() => logout()} className="button-ghost-light text-xs">
                    <LogOut className="size-4" /> Sign Out
                  </button>
                </div>
              </div>

              {/* My Submitted Forms & Drafts List */}
              <div className="glass-panel p-6 text-[#0b2347]">
                <div className="flex items-center justify-between gap-2 border-b border-slate-200/80 pb-3">
                  <div>
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#0284c7]">
                      Document Records
                    </p>
                    <h2 className="font-display text-lg font-extrabold text-[#0b2347]">
                      My Submitted Forms & Drafts
                    </h2>
                  </div>
                  <span className="rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-bold text-[#0284c7]">
                    {submissions.length}
                  </span>
                </div>

                {mySubmissionsQuery.isLoading ? (
                  <p className="py-8 text-center text-xs text-slate-500">Loading your form records…</p>
                ) : submissions.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-500">
                    <FileText className="mx-auto mb-2 size-7 text-slate-300" />
                    No A4 form submissions or drafts recorded under this account yet.
                  </div>
                ) : (
                  <div className="mt-4 max-h-[320px] space-y-2.5 overflow-y-auto pr-1">
                    {submissions.map((sub) => {
                      const meta = getA4StatusMeta(sub.status);
                      return (
                        <div
                          key={sub.id}
                          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-xs font-bold text-[#0b2347]">{sub.referenceNumber}</span>
                              <span className={`rounded border px-2 py-0.5 text-[10px] font-bold ${meta.badgeClass}`}>
                                {meta.label}
                              </span>
                            </div>
                            <p className="mt-1 truncate text-xs font-semibold text-slate-700">{sub.formTitle}</p>
                            {sub.reviewNotes && (
                              <p className="mt-0.5 text-[11px] text-amber-800">Note: {sub.reviewNotes}</p>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => setInspectedSubmission(sub)}
                            className="button-secondary px-3 py-1.5 text-[11px]"
                          >
                            View A4 / PDF
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Official A4 Password Update Document */}
            <div className="mx-auto max-w-[900px]">
              <A4DocumentShell
                formCode="PTRP-FORM-04"
                formType="portal_profile"
                title="Official Account Security & Password Change Form"
                instructions="Update your portal account password. Credentials are never written to printed or downloaded PDF copies."
                referenceNumber={`PTRP-SEC-${user.id}`}
                status="submitted"
                issuedDate={issuedDate}
                onSubmit={handleChangePassword}
                submitting={changingPassword}
                submitLabel="Update Password"
                compact
                pdfSpec={{
                  formCode: "PTRP-FORM-04",
                  title: "Account Security Record",
                  referenceNumber: `PTRP-SEC-${user.id}`,
                  status: "submitted",
                  issuedDate,
                  applicantName: user.name || undefined,
                  applicantEmail: user.email || undefined,
                  sections: [
                    {
                      title: "Verified Account Identity",
                      fields: [
                        { label: "Account Holder", value: user.name || "—" },
                        { label: "Email Address", value: user.email || "—" },
                        { label: "Assigned Role", value: user.role.replace("_", " ") },
                        { label: "Authentication", value: "Signed HttpOnly Session" },
                      ],
                    },
                  ],
                }}
              >
                <A4Page
                  pageNumber={1}
                  totalPages={1}
                  formCode="PTRP-FORM-04"
                  title="Official Account Security & Password Change Form"
                  subtitle="Authorized Member Credential Administration Sheet"
                  referenceNumber={`PTRP-SEC-${user.id}`}
                  status="submitted"
                  issuedDate={issuedDate}
                >
                  <A4Section number={1} title="Authenticated Member Particulars">
                    <A4FieldGrid columns={2}>
                      <A4Input label="Full Name" value={user.name || ""} onChange={() => {}} disabled />
                      <A4Input label="Account Email" value={user.email || ""} onChange={() => {}} disabled />
                      <A4Input label="Role Permission" value={user.role.replace("_", " ").toUpperCase()} onChange={() => {}} disabled />
                      <A4Input label="Session Type" value="Signed HttpOnly Cookie" onChange={() => {}} disabled />
                    </A4FieldGrid>
                  </A4Section>

                  <A4Section number={2} title="Change Account Password">
                    <A4FieldGrid columns={1}>
                      <A4Input
                        label="Current Password"
                        type="password"
                        required
                        value={currentPassword}
                        onChange={setCurrentPassword}
                        placeholder="Enter current password"
                      />
                    </A4FieldGrid>
                    <A4FieldGrid columns={2}>
                      <A4Input
                        label="New Password (minimum 8 characters)"
                        type="password"
                        required
                        value={newPassword}
                        onChange={setNewPassword}
                        placeholder="Enter new password"
                      />
                      <A4Input
                        label="Confirm New Password"
                        type="password"
                        required
                        value={confirmNewPassword}
                        onChange={setConfirmNewPassword}
                        placeholder="Re-enter new password"
                      />
                    </A4FieldGrid>
                  </A4Section>
                </A4Page>
              </A4DocumentShell>
            </div>
          </div>
        ) : (
          /* -------------------- Unauthenticated Split Portal + A4 Form -------------------- */
          <div className="grid w-full gap-10 lg:grid-cols-[0.88fr_1.12fr] lg:items-start lg:gap-12">
            <div className="no-print space-y-7 pt-2">
              <div>
                <span className="glass-pill">
                  <Lock className="size-3.5 text-[#38bdf8]" /> Secure Institutional Portal
                </span>
                <h1 className="font-display mt-5 text-3xl font-extrabold leading-[1.08] tracking-tight text-white sm:text-4xl lg:text-5xl">
                  Enter the PTR Alumni Network
                </h1>
                <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-200/90 sm:text-lg">
                  One trusted workspace for resident teachers, programme editors, and administrators supporting primary education across Rwanda.
                </p>
              </div>

              <div className="grid grid-cols-3 gap-3">
                {[
                  { number: "100", label: "Resident Teachers" },
                  { number: "17", label: "Model Schools" },
                  { number: "2", label: "Host TTCs" },
                ].map((stat) => (
                  <div key={stat.label} className="glass-panel-dark p-4 sm:p-5">
                    <p className="font-display tabular-nums text-2xl font-extrabold text-[#7dd3fc] sm:text-3xl">
                      {stat.number}
                    </p>
                    <p className="mt-1 text-[0.66rem] font-bold uppercase tracking-wider text-slate-200">{stat.label}</p>
                  </div>
                ))}
              </div>

              <div className="glass-panel-dark p-6">
                <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-[#7dd3fc]">Authorized Access</p>
                <ul className="mt-4 space-y-2.5 text-sm text-slate-200/90">
                  <li className="flex items-start gap-3">
                    <UsersRound className="mt-0.5 size-4 shrink-0 text-[#38bdf8]" />
                    <span>Resident teachers & PTRP graduates managing their submitted forms</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <UsersRound className="mt-0.5 size-4 shrink-0 text-[#38bdf8]" />
                    <span>Content editors managing page layouts, banners, media, and navigation</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <ShieldCheck className="mt-0.5 size-4 shrink-0 text-[#38bdf8]" />
                    <span>Authorized PTR Alumni Network administrators</span>
                  </li>
                </ul>
              </div>

              <div className="hidden sm:block">
                <p className="mb-3 text-[0.65rem] font-extrabold uppercase tracking-[0.16em] text-slate-400">
                  Official Community Channels
                </p>
                <div className="flex flex-wrap gap-2">
                  {socialLinks.map((social) => {
                    const Icon = socialIconMap[social.key] || UsersRound;
                    return (
                      <a
                        key={social.key}
                        href={social.href}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-2 rounded-xl border border-white/14 bg-white/[0.06] px-3 py-1.5 text-xs font-semibold text-slate-200 backdrop-blur-md transition hover:border-[#7dd3fc] hover:text-white"
                      >
                        <Icon className="size-3.5 text-[#7dd3fc]" />
                        {social.label}
                      </a>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Interactive A4 Institutional Access & Registration Credential Sheet */}
            <div>
              <A4DocumentShell
                formCode="PTRP-PORTAL"
                formType="portal_auth"
                title={
                  mode === "login"
                    ? "Portal Sign-In Authorization Form"
                    : mode === "register"
                      ? "Member Account Registration Form"
                      : mode === "forgot"
                        ? "Password Recovery Request"
                        : "Password Reset Verification"
                }
                referenceNumber={`PTRP-AUTH-${issuedDate.replace(/-/g, "")}`}
                status="draft"
                issuedDate={issuedDate}
                compact
                pdfSpec={{
                  formCode: "PTRP-PORTAL",
                  title: "PTR Alumni Network — Portal Access Form",
                  referenceNumber: `PTRP-AUTH-${issuedDate.replace(/-/g, "")}`,
                  status: "draft",
                  issuedDate,
                  sections: [
                    {
                      title: "Account Mode & Identifier",
                      fields: [
                        { label: "Request Type", value: mode.toUpperCase() },
                        { label: "Account Email / Username", value: username || "—" },
                        ...(name ? [{ label: "Full Name", value: name }] : []),
                      ],
                    },
                  ],
                }}
              >
                <A4Page
                  pageNumber={1}
                  totalPages={1}
                  formCode="PTRP-PORTAL"
                  title={
                    mode === "login"
                      ? "Official Portal Sign-In Sheet"
                      : mode === "register"
                        ? "Official Member Account Registration"
                        : "Account Password Recovery Form"
                  }
                  subtitle={`${brand.name} · Primary Teacher Residency Program`}
                  referenceNumber={`PTRP-AUTH-${issuedDate.replace(/-/g, "")}`}
                  status="draft"
                  issuedDate={issuedDate}
                >
                  <div className="no-print mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                    <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-1 text-xs font-bold">
                      <button
                        type="button"
                        onClick={() => {
                          setMode("login");
                          setErrorMsg(null);
                          setSuccessMsg(null);
                        }}
                        className={`rounded-md px-3.5 py-1.5 transition ${
                          mode === "login" ? "bg-white text-[#0284c7] shadow-xs" : "text-slate-600"
                        }`}
                      >
                        Sign In
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMode("register");
                          setErrorMsg(null);
                          setSuccessMsg(null);
                        }}
                        className={`rounded-md px-3.5 py-1.5 transition ${
                          mode === "register" ? "bg-white text-[#0284c7] shadow-xs" : "text-slate-600"
                        }`}
                      >
                        Register Account
                      </button>
                    </div>
                    <span className="text-[11px] font-semibold text-slate-500">
                      Signed HttpOnly Session
                    </span>
                  </div>

                  {errorMsg && (
                    <div
                      role="alert"
                      className="mb-3 flex items-start gap-2 rounded border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-800"
                    >
                      <AlertCircle className="mt-0.5 size-4 shrink-0 text-rose-600" />
                      <span>{errorMsg}</span>
                    </div>
                  )}

                  {successMsg && (
                    <div
                      role="status"
                      className="mb-3 flex items-start gap-2 rounded border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-900"
                    >
                      <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />
                      <div>
                        <p>{successMsg}</p>
                        {resetToken && (
                          <button
                            type="button"
                            onClick={() => setMode("reset")}
                            className="mt-1 font-bold text-emerald-700 underline"
                          >
                            Proceed to set new password →
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {mode === "login" && (
                    <form onSubmit={handleLogin} noValidate className="space-y-4">
                      <A4Section number={1} title="Member / Administrator Credentials">
                        <A4FieldGrid columns={1}>
                          <A4Input
                            label="Email Address or Username"
                            required
                            value={username}
                            onChange={setUsername}
                            placeholder="you@example.com or username"
                            autoComplete="username"
                          />
                          <div className="a4-field">
                            <label htmlFor="portal-login-password" className="a4-field-label">
                              Password <span className="text-rose-600">*</span>
                            </label>
                            <div className="relative">
                              <input
                                id="portal-login-password"
                                type={showPassword ? "text" : "password"}
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder="Enter your password"
                                autoComplete="current-password"
                                className="a4-input pr-20"
                              />
                              <button
                                type="button"
                                onClick={() => setShowPassword((v) => !v)}
                                className="no-print absolute right-2 top-1/2 -translate-y-1/2 inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-bold text-[#0284c7] hover:bg-sky-50"
                              >
                                {showPassword ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                                {showPassword ? "Hide" : "Show"}
                              </button>
                            </div>
                          </div>
                        </A4FieldGrid>
                        <div className="no-print flex flex-wrap items-center justify-between gap-2 pt-2 text-xs">
                          <button
                            type="button"
                            onClick={() => {
                              setMode("forgot");
                              setErrorMsg(null);
                              setSuccessMsg(null);
                            }}
                            className="inline-flex items-center gap-1 font-bold text-[#0284c7] hover:underline"
                          >
                            <KeyRound className="size-3.5" /> Forgot password?
                          </button>
                          <button type="submit" disabled={submitting} className="button-primary px-5 py-2.5 text-xs">
                            {submitting ? <Loader2 className="size-4 animate-spin" /> : "Sign In"}
                          </button>
                        </div>
                      </A4Section>
                    </form>
                  )}

                  {mode === "register" && (
                    <form onSubmit={handleRegister} noValidate className="space-y-4">
                      <A4Section number={1} title="New Member Account Details">
                        <A4FieldGrid columns={2}>
                          <A4Input
                            label="Full Name"
                            required
                            value={name}
                            onChange={setName}
                            placeholder="Your full name"
                          />
                          <A4Input
                            label="Email Address"
                            type="email"
                            required
                            value={username}
                            onChange={setUsername}
                            placeholder="name@school.rw"
                          />
                          <A4Input
                            label="Password (min 8 characters)"
                            type="password"
                            required
                            value={password}
                            onChange={setPassword}
                            placeholder="••••••••"
                          />
                          <A4Input
                            label="Confirm Password"
                            type="password"
                            required
                            value={confirmPassword}
                            onChange={setConfirmPassword}
                            placeholder="••••••••"
                          />
                        </A4FieldGrid>
                        <div className="no-print flex justify-end pt-2">
                          <button type="submit" disabled={submitting} className="button-primary px-5 py-2.5 text-xs">
                            {submitting ? <Loader2 className="size-4 animate-spin" /> : "Register Account"}
                          </button>
                        </div>
                      </A4Section>
                    </form>
                  )}

                  {mode === "forgot" && (
                    <form onSubmit={handleForgot} className="space-y-4">
                      <A4Section number={1} title="Account Recovery Details">
                        <A4FieldGrid columns={1}>
                          <A4Input
                            label="Registered Account Email"
                            type="email"
                            required
                            value={username}
                            onChange={setUsername}
                            placeholder="name@school.rw"
                          />
                        </A4FieldGrid>
                        <div className="no-print flex items-center justify-between pt-2 text-xs">
                          <button type="button" onClick={() => setMode("login")} className="font-bold text-slate-600 hover:underline">
                            ← Back to Sign In
                          </button>
                          <button type="submit" disabled={submitting} className="button-primary px-5 py-2.5 text-xs">
                            {submitting ? "Submitting…" : "Request Recovery"}
                          </button>
                        </div>
                      </A4Section>
                    </form>
                  )}

                  {mode === "reset" && (
                    <form onSubmit={handleReset} className="space-y-4">
                      <A4Section number={1} title="Verification Token & New Password">
                        <A4FieldGrid columns={1}>
                          <A4Input
                            label="Reset Token / Code"
                            required
                            value={resetToken}
                            onChange={setResetToken}
                            placeholder="Paste reset token"
                          />
                        </A4FieldGrid>
                        <A4FieldGrid columns={2}>
                          <A4Input
                            label="New Password (8+ chars)"
                            type="password"
                            required
                            value={password}
                            onChange={setPassword}
                            placeholder="••••••••"
                          />
                          <A4Input
                            label="Confirm Password"
                            type="password"
                            required
                            value={confirmPassword}
                            onChange={setConfirmPassword}
                            placeholder="••••••••"
                          />
                        </A4FieldGrid>
                        <div className="no-print flex items-center justify-between pt-2 text-xs">
                          <button type="button" onClick={() => setMode("login")} className="font-bold text-slate-600 hover:underline">
                            ← Back to Sign In
                          </button>
                          <button type="submit" disabled={submitting} className="button-primary px-5 py-2.5 text-xs">
                            {submitting ? "Updating…" : "Save New Password"}
                          </button>
                        </div>
                      </A4Section>
                    </form>
                  )}

                  <A4Section title="Institutional Notice">
                    <p className="text-xs leading-relaxed text-slate-600">
                      Portal credentials grant authorized access to PTR Alumni Network records. Need assistance? Contact{" "}
                      <Link href="/contact" className="font-bold text-[#0284c7] underline">
                        network support
                      </Link>
                      .
                    </p>
                  </A4Section>
                </A4Page>
              </A4DocumentShell>
            </div>
          </div>
        )}
      </div>

      {/* Modal to inspect any submitted A4 Form */}
      {inspectedSubmission && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-3 backdrop-blur-xs sm:p-6"
          onClick={() => setInspectedSubmission(null)}
        >
          <div
            className="max-h-[92vh] w-full max-w-[920px] overflow-y-auto rounded-2xl bg-[#eef3f8] p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="no-print mb-3 flex items-center justify-between">
              <h3 className="font-display text-base font-extrabold text-[#0b2347]">
                Official Document Copy — {inspectedSubmission.referenceNumber}
              </h3>
              <button
                type="button"
                onClick={() => setInspectedSubmission(null)}
                className="rounded-lg bg-white p-1.5 text-slate-600 shadow-xs hover:bg-slate-100"
              >
                <X className="size-4" />
              </button>
            </div>
            <A4SubmissionDocumentView record={inspectedSubmission} />
          </div>
        </div>
      )}
    </main>
  );
}
