import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  AlertCircle,
  ArrowUpRight,
  Bell,
  BookOpen,
  CheckCircle2,
  Clock,
  FileText,
  KeyRound,
  LayoutDashboard,
  Lightbulb,
  Loader2,
  LogOut,
  Plus,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  UploadCloud,
  UserRound,
  XCircle,
} from "lucide-react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/_core/hooks/useAuth";
import { apiRequest, queryKeys, resolveMediaUrl, useApiQuery } from "@/lib/api";
import { PageHero } from "@/components/ptrp/PageHero";
import { PublicImage } from "@/components/ptrp/PublicImage";
import { bestPracticeCategories, residentTeacherPhotoUrl } from "@/data/ptrp";

type PortalTab = "dashboard" | "profile" | "practices" | "notifications";

type AccessStatus = {
  authenticated: boolean;
  canAccessPortal: boolean;
  status: string;
  residentId?: number;
  fullName?: string;
  modelSchool?: string | null;
  cohort?: string | null;
  rejectionReason?: string | null;
  infoRequestNote?: string | null;
};

type BestPracticeItem = {
  id: number;
  title: string;
  category: string;
  modelSchool: string | null;
  subject: string | null;
  educationLevel: string | null;
  cohort: string | null;
  description: string;
  teachingChallenge: string | null;
  strategy: string | null;
  implementationSteps: string | null;
  learningOutcomes: string | null;
  lessonsLearned: string | null;
  recommendations: string | null;
  status: string;
  reviewFeedback: string | null;
  attachments?: Array<{ id?: number; fileType: "image" | "document" | "video_link"; title: string; url: string; mimeType?: string; size?: number }>;
  updatedAt?: string;
};

async function uploadResidentFile(file: File) {
  const base64 = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const res = String(reader.result || "");
      resolve(res.includes(",") ? res.split(",")[1] : res);
    };
    reader.onerror = () => reject(new Error("Could not read file."));
    reader.readAsDataURL(file);
  });
  return apiRequest<{ id: number; filename: string; url: string; mimeType: string; size: number }>("resident-portal/upload", {
    method: "POST",
    body: { filename: file.name, mimeType: file.type || "application/octet-stream", size: file.size, base64 },
  });
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    draft: "bg-slate-100 text-slate-700 border-slate-200",
    pending_review: "bg-amber-50 text-amber-800 border-amber-200",
    changes_requested: "bg-orange-50 text-orange-800 border-orange-200",
    published: "bg-emerald-50 text-emerald-700 border-emerald-200",
    rejected: "bg-rose-50 text-rose-700 border-rose-200",
    approved: "bg-sky-50 text-sky-800 border-sky-200",
  };
  return (
    <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider ${map[status] ?? "bg-slate-100 text-slate-700"}`}>
      {status.replace(/_/g, " ")}
    </span>
  );
}

export default function ResidentsPortalPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const [, setLocation] = useLocation();
  const qc = useQueryClient();
  const [tab, setTab] = useState<PortalTab>("dashboard");
  const [editingPractice, setEditingPractice] = useState<Partial<BestPracticeItem> | null>(null);
  const [uploading, setUploading] = useState(false);

  const accessQuery = useApiQuery<AccessStatus>(queryKeys.residentPortalStatus, "resident-portal/access-status", !authLoading);
  const access = accessQuery.data;

  const dashboardQuery = useApiQuery<any>(
    queryKeys.residentPortalDashboard,
    "resident-portal/dashboard",
    Boolean(access?.canAccessPortal),
  );
  const practicesQuery = useApiQuery<BestPracticeItem[]>(
    queryKeys.residentPortalPractices,
    "resident-portal/best-practices",
    Boolean(access?.canAccessPortal),
  );

  const [profileForm, setProfileForm] = useState<any>(null);
  const [pwForm, setPwForm] = useState({ currentPassword: "", newPassword: "", confirmPassword: "" });

  useEffect(() => {
    if (dashboardQuery.data?.resident && !profileForm) {
      const r = dashboardQuery.data.resident;
      const pf = r.publicFields || { showEmail: false, showPhone: false, showPhoto: true, showBio: true, showSchool: true };
      setProfileForm({
        phone: r.phone || "",
        district: r.district || "",
        sector: r.sector || "",
        position: r.position || "",
        subjects: r.subjects || "",
        skills: r.skills || "",
        contributions: r.contributions || "",
        bio: r.bio || "",
        teachingExperience: r.teachingExperience || "",
        qualifications: r.qualifications || "",
        photoUrl: r.photoUrl || "",
        supportingDocs: Array.isArray(r.supportingDocs) ? r.supportingDocs : [],
        publicConsent: r.publicConsent !== 0 && r.publicConsent !== false,
        publicFields: pf,
        requestedModelSchool: "",
        requestedCohort: "",
      });
    }
  }, [dashboardQuery.data, profileForm]);

  const invalidatePortal = () => {
    qc.invalidateQueries({ queryKey: queryKeys.residentPortalDashboard });
    qc.invalidateQueries({ queryKey: queryKeys.residentPortalPractices });
    qc.invalidateQueries({ queryKey: queryKeys.residentPortalStatus });
    qc.invalidateQueries({ queryKey: queryKeys.publicBestPractices });
  };

  const saveProfileMut = useMutation({
    mutationFn: (body: any) => apiRequest("resident-portal/profile", { method: "PUT", body }),
    onSuccess: () => {
      invalidatePortal();
      toast.success("Profile updated.");
    },
    onError: (err: any) => toast.error(err?.message || "Failed to update profile."),
  });

  const savePracticeMut = useMutation({
    mutationFn: (payload: Partial<BestPracticeItem>) =>
      payload.id
        ? apiRequest(`resident-portal/best-practices/${payload.id}`, { method: "PUT", body: payload })
        : apiRequest("resident-portal/best-practices", { method: "POST", body: payload }),
    onSuccess: (_, vars) => {
      invalidatePortal();
      setEditingPractice(null);
      toast.success(vars.status === "pending_review" ? "Best practice submitted for administrator review!" : "Draft saved.");
    },
    onError: (err: any) => toast.error(err?.message || "Could not save best practice."),
  });

  const deletePracticeMut = useMutation({
    mutationFn: (id: number) => apiRequest(`resident-portal/best-practices/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      invalidatePortal();
      toast.success("Draft deleted.");
    },
  });

  const markReadMut = useMutation({
    mutationFn: (id: number) => apiRequest(`resident-portal/notifications/${id}/read`, { method: "PATCH" }),
    onSuccess: () => invalidatePortal(),
  });

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pwForm.newPassword.length < 8) {
      toast.error("New password must be at least 8 characters.");
      return;
    }
    if (pwForm.newPassword !== pwForm.confirmPassword) {
      toast.error("Passwords do not match.");
      return;
    }
    try {
      await apiRequest("auth/change-password", {
        method: "POST",
        body: { currentPassword: pwForm.currentPassword, newPassword: pwForm.newPassword },
      });
      setPwForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
      toast.success("Password updated successfully.");
    } catch (err: any) {
      toast.error(err?.message || "Password update failed.");
    }
  };

  if (authLoading || accessQuery.isLoading) {
    return (
      <div className="flex min-h-[65vh] items-center justify-center bg-[#f5f9fc]">
        <Loader2 className="mr-2 size-6 animate-spin text-[#0098d9]" />
        <span className="text-sm font-semibold text-slate-600">Checking Residents Portal access...</span>
      </div>
    );
  }

  if (!user || !access?.authenticated) {
    return (
      <main className="bg-[#f5f9fc] py-16 md:py-24">
        <div className="mx-auto max-w-xl px-5">
          <div className="surface-card p-8 text-center">
            <ShieldCheck className="mx-auto size-12 text-[#0098d9]" />
            <h1 className="font-display mt-4 text-2xl font-extrabold text-[#0b2347]">Residents Portal</h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Sign in with your approved resident teacher account to manage your profile and submit best practices for the PTRP library.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link href="/portal" className="button-primary text-xs">Sign In to Portal <ArrowUpRight className="size-4" /></Link>
              <Link href="/register-resident" className="button-secondary text-xs">Register as Resident</Link>
            </div>
          </div>
        </div>
      </main>
    );
  }

  if (!access.canAccessPortal) {
    return (
      <main className="bg-[#f5f9fc] py-16 md:py-24">
        <div className="mx-auto max-w-2xl px-5">
          <div className="surface-card border-t-4 border-t-amber-500 p-8">
            <div className="flex items-start gap-4">
              {access.status === "rejected" || access.status === "suspended" ? (
                <XCircle className="mt-1 size-8 shrink-0 text-rose-600" />
              ) : (
                <Clock className="mt-1 size-8 shrink-0 text-amber-600" />
              )}
              <div>
                <span className="inline-flex rounded-full bg-amber-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-amber-800">
                  Status: {access.status.replace(/_/g, " ")}
                </span>
                <h1 className="font-display mt-3 text-2xl font-extrabold text-[#0b2347]">
                  Residents Portal Access Pending Verification
                </h1>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  {access.status === "rejected"
                    ? "Your resident teacher application was not approved."
                    : access.status === "suspended"
                      ? "Your Residents Portal access is currently suspended."
                      : access.status === "not_registered"
                        ? "Your account is not linked to an approved resident teacher registration yet."
                        : "Your registration is saved and awaiting administrator review. Residents Portal features activate automatically once an administrator approves your application."}
                </p>
                {access.rejectionReason && (
                  <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-900">
                    <strong>Administrator Reason:</strong> {access.rejectionReason}
                  </div>
                )}
                {access.infoRequestNote && (
                  <div className="mt-4 rounded-xl border border-sky-200 bg-sky-50 p-3 text-sm text-sky-900">
                    <strong>Requested Information:</strong> {access.infoRequestNote}
                  </div>
                )}
                <div className="mt-6 flex flex-wrap gap-3">
                  {access.status === "not_registered" && (
                    <Link href="/register-resident" className="button-primary text-xs">Complete Resident Registration</Link>
                  )}
                  <Link href="/practices" className="button-secondary text-xs">Browse Public Best Practices</Link>
                  <button type="button" onClick={() => logout().then(() => setLocation("/"))} className="button-secondary text-xs">
                    <LogOut className="size-3.5" /> Sign Out
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    );
  }

  const dash = dashboardQuery.data;
  const resident = dash?.resident;
  const stats = dash?.stats || {};
  const myPractices: BestPracticeItem[] = practicesQuery.data || dash?.myPractices || [];
  const notifications = dash?.notifications || [];

  return (
    <main className="bg-[#f5f9fc] pb-20">
      <PageHero
        eyebrow="Approved Resident Workspace"
        title={`Welcome, ${resident?.fullName || user.name}`}
        description={`${resident?.modelSchool || "PTRP Model School"} · ${resident?.cohort || "Primary Teacher Residency Program"}`}
        meta="Verified Resident Account"
        icon={ShieldCheck}
      >
        <Link href="/practices" className="button-primary">
          Public Best Practices Library <ArrowUpRight className="size-4" />
        </Link>
        <button type="button" onClick={() => logout().then(() => setLocation("/"))} className="button-ghost-light">
          <LogOut className="size-4" /> Sign Out
        </button>
      </PageHero>

      <div className="mx-auto max-w-[1400px] px-5 pt-10 md:px-8 lg:px-12">
        {/* Sub-navigation tabs */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-2 shadow-xs">
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: "dashboard" as const, label: "Dashboard", icon: LayoutDashboard },
              { id: "profile" as const, label: "My Profile & Consent", icon: UserRound },
              { id: "practices" as const, label: `My Best Practices (${myPractices.length})`, icon: Lightbulb },
              { id: "notifications" as const, label: `Notifications (${stats.unreadNotifications || 0})`, icon: Bell },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold uppercase tracking-wider transition ${
                  tab === item.id ? "bg-[#0098d9] text-white shadow-xs" : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                <item.icon className="size-4" /> {item.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => {
              setTab("practices");
              setEditingPractice({
                title: "",
                category: bestPracticeCategories[0],
                modelSchool: resident?.modelSchool || "",
                subject: "",
                educationLevel: "Upper Primary (P4–P6)",
                cohort: resident?.cohort || "",
                description: "",
                teachingChallenge: "",
                strategy: "",
                implementationSteps: "",
                learningOutcomes: "",
                lessonsLearned: "",
                recommendations: "",
                attachments: [],
                status: "draft",
              });
            }}
            className="button-primary text-xs"
          >
            <Plus className="size-4" /> Share New Best Practice
          </button>
        </div>

        {/* Tab: Dashboard */}
        {tab === "dashboard" && (
          <div className="mt-8 space-y-8">
            <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
              <div className="surface-card flex flex-wrap items-center gap-6 p-6">
                <div className="size-24 shrink-0 overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
                  {resident?.photoUrl ? (
                    <PublicImage src={residentTeacherPhotoUrl(resident.photoUrl) ?? resident.photoUrl} alt={resident.fullName} objectPosition="center 20%" className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-xl font-extrabold text-[#0284c7]">
                      {(resident?.fullName || "RT").slice(0, 2).toUpperCase()}
                    </div>
                  )}
                </div>
                <div className="flex-1">
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                    <CheckCircle2 className="size-3.5" /> Approved Resident Teacher
                  </span>
                  <h2 className="font-display mt-2 text-2xl font-extrabold text-[#0b2347]">{resident?.fullName}</h2>
                  <p className="mt-1 text-sm font-medium text-slate-600">
                    {resident?.modelSchool || "School not specified"} · {resident?.district || "Rwanda"} · {resident?.cohort || "PTRP"}
                  </p>
                  <p className="mt-1 text-xs text-[#0284c7]">{resident?.subjects || resident?.bestPractice || "Primary Education"}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-2">
                {[
                  { label: "Total Submissions", value: stats.totalPractices || 0 },
                  { label: "Published", value: stats.publishedPractices || 0 },
                  { label: "Pending Review", value: stats.pendingPractices || 0 },
                  { label: "Drafts / Revisions", value: (stats.draftPractices || 0) + (stats.changesRequestedPractices || 0) },
                ].map((kpi) => (
                  <div key={kpi.label} className="surface-card p-4">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{kpi.label}</p>
                    <p className="font-display mt-1 text-2xl font-extrabold tabular-nums text-[#0b2347]">{kpi.value}</p>
                  </div>
                ))}
              </div>
            </div>

            {dash?.recentPublished?.length > 0 && (
              <div className="surface-card p-6">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-lg font-extrabold text-[#0b2347]">Recent Published Best Practices</h3>
                  <Link href="/practices" className="text-xs font-bold uppercase tracking-wider text-[#0284c7] hover:underline">View All</Link>
                </div>
                <div className="mt-4 grid gap-4 md:grid-cols-3">
                  {dash.recentPublished.map((bp: any) => (
                    <Link key={bp.id} href={`/practices/${bp.id}`} className="rounded-xl border border-slate-200 p-4 transition hover:border-[#0098d9] hover:bg-sky-50/30">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#0284c7]">{bp.category}</span>
                      <h4 className="font-display mt-1.5 font-extrabold text-[#0b2347]">{bp.title}</h4>
                      <p className="mt-1 text-xs text-slate-500">{bp.teacherName} · {bp.resolvedSchool}</p>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Tab: Profile & Consent */}
        {tab === "profile" && profileForm && (
          <div className="mt-8 grid gap-6 lg:grid-cols-[1.3fr_0.7fr]">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                saveProfileMut.mutate(profileForm);
              }}
              className="surface-card space-y-5 p-6"
            >
              <h2 className="font-display text-lg font-extrabold text-[#0b2347]">Update Educator Profile & Privacy Consent</h2>
              <div className="flex flex-wrap items-center gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="size-16 shrink-0 overflow-hidden rounded-xl bg-white">
                  {profileForm.photoUrl ? (
                    <PublicImage src={residentTeacherPhotoUrl(profileForm.photoUrl) ?? profileForm.photoUrl} alt="Portrait" objectPosition="center 20%" className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-xs font-bold text-slate-400">No Photo</div>
                  )}
                </div>
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:border-[#0098d9]">
                  <UploadCloud className="size-4 text-[#0284c7]" /> {uploading ? "Uploading..." : "Upload / Replace Portrait"}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      setUploading(true);
                      try {
                        const up = await uploadResidentFile(file);
                        setProfileForm((p: any) => ({ ...p, photoUrl: up.url }));
                        toast.success("Portrait uploaded. Save profile to apply.");
                      } catch (err: any) {
                        toast.error(err?.message || "Upload failed.");
                      } finally {
                        setUploading(false);
                      }
                    }}
                  />
                </label>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="text-xs font-bold text-slate-700">Phone<input value={profileForm.phone} onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" /></label>
                <label className="text-xs font-bold text-slate-700">Position / Role<input value={profileForm.position} onChange={(e) => setProfileForm({ ...profileForm, position: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" /></label>
                <label className="text-xs font-bold text-slate-700">District<input value={profileForm.district} onChange={(e) => setProfileForm({ ...profileForm, district: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" /></label>
                <label className="text-xs font-bold text-slate-700">Sector<input value={profileForm.sector} onChange={(e) => setProfileForm({ ...profileForm, sector: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" /></label>
                <label className="text-xs font-bold text-slate-700">Teaching Experience<input value={profileForm.teachingExperience} onChange={(e) => setProfileForm({ ...profileForm, teachingExperience: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" /></label>
                <label className="text-xs font-bold text-slate-700">Qualifications<input value={profileForm.qualifications} onChange={(e) => setProfileForm({ ...profileForm, qualifications: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" /></label>
              </div>

              <label className="block text-xs font-bold text-slate-700">Subjects Taught<input value={profileForm.subjects} onChange={(e) => setProfileForm({ ...profileForm, subjects: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" /></label>
              <label className="block text-xs font-bold text-slate-700">Core Skills<input value={profileForm.skills} onChange={(e) => setProfileForm({ ...profileForm, skills: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" /></label>
              <label className="block text-xs font-bold text-slate-700">Professional Biography<textarea rows={3} value={profileForm.bio} onChange={(e) => setProfileForm({ ...profileForm, bio: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" /></label>

              {/* Public Privacy Controls */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2.5">
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#0b2347]">Public Directory Privacy Controls (Admin-Verified)</p>
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                  <input type="checkbox" checked={profileForm.publicConsent} onChange={(e) => setProfileForm({ ...profileForm, publicConsent: e.target.checked })} className="size-4 accent-[#0284c7]" />
                  Allow my approved educator profile to appear in the public Community / Resident Directory
                </label>
                <div className="grid grid-cols-2 gap-2 pl-6 sm:grid-cols-3 text-xs text-slate-600">
                  {[
                    { key: "showPhoto", label: "Show Photo" },
                    { key: "showSchool", label: "Show Model School" },
                    { key: "showBio", label: "Show Biography" },
                    { key: "showEmail", label: "Show Email" },
                    { key: "showPhone", label: "Show Phone" },
                  ].map((opt) => (
                    <label key={opt.key} className="flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={Boolean(profileForm.publicFields?.[opt.key])}
                        onChange={(e) => setProfileForm({ ...profileForm, publicFields: { ...profileForm.publicFields, [opt.key]: e.target.checked } })}
                        className="accent-[#0284c7]"
                      />
                      {opt.label}
                    </label>
                  ))}
                </div>
              </div>

              {/* Controlled Institutional Change Request */}
              <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4 space-y-3">
                <p className="text-xs font-extrabold uppercase tracking-wider text-amber-900">Request Institutional Update (Requires Admin Approval)</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="text-xs font-bold text-slate-700">
                    New Model School (current: {resident?.modelSchool || "—"})
                    <input value={profileForm.requestedModelSchool} onChange={(e) => setProfileForm({ ...profileForm, requestedModelSchool: e.target.value })} placeholder="Leave blank if unchanged" className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm" />
                  </label>
                  <label className="text-xs font-bold text-slate-700">
                    New Cohort (current: {resident?.cohort || "—"})
                    <input value={profileForm.requestedCohort} onChange={(e) => setProfileForm({ ...profileForm, requestedCohort: e.target.value })} placeholder="Leave blank if unchanged" className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm" />
                  </label>
                </div>
              </div>

              <button type="submit" disabled={saveProfileMut.isPending} className="button-primary text-xs">
                {saveProfileMut.isPending ? "Saving..." : "Save Profile & Privacy Preferences"}
              </button>
            </form>

            <form onSubmit={handlePasswordChange} className="surface-card h-fit space-y-4 p-6">
              <h3 className="flex items-center gap-2 font-display text-base font-extrabold text-[#0b2347]">
                <KeyRound className="size-4 text-[#0284c7]" /> Change Password
              </h3>
              <label className="block text-xs font-bold text-slate-700">Current Password<input type="password" required value={pwForm.currentPassword} onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" /></label>
              <label className="block text-xs font-bold text-slate-700">New Password (min 8 chars)<input type="password" required value={pwForm.newPassword} onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" /></label>
              <label className="block text-xs font-bold text-slate-700">Confirm New Password<input type="password" required value={pwForm.confirmPassword} onChange={(e) => setPwForm({ ...pwForm, confirmPassword: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" /></label>
              <button type="submit" className="button-secondary w-full justify-center text-xs">Update Password</button>
            </form>
          </div>
        )}

        {/* Tab: My Best Practices */}
        {tab === "practices" && (
          <div className="mt-8 space-y-6">
            {editingPractice ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  savePracticeMut.mutate(editingPractice);
                }}
                className="surface-card space-y-4 p-6"
              >
                <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                  <h2 className="font-display text-lg font-extrabold text-[#0b2347]">
                    {editingPractice.id ? "Edit Best Practice Submission" : "Submit a Classroom Best Practice"}
                  </h2>
                  <button type="button" onClick={() => setEditingPractice(null)} className="text-xs font-bold text-slate-500 hover:text-slate-800">Back to List</button>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="text-xs font-bold text-slate-700 sm:col-span-2">Title *<input required value={editingPractice.title || ""} onChange={(e) => setEditingPractice({ ...editingPractice, title: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" /></label>
                  <label className="text-xs font-bold text-slate-700">Category *
                    <select value={editingPractice.category || bestPracticeCategories[0]} onChange={(e) => setEditingPractice({ ...editingPractice, category: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm">
                      {bestPracticeCategories.map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </label>
                  <label className="text-xs font-bold text-slate-700">Model School<input value={editingPractice.modelSchool || ""} onChange={(e) => setEditingPractice({ ...editingPractice, modelSchool: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" /></label>
                  <label className="text-xs font-bold text-slate-700">Subject / Topic Area<input value={editingPractice.subject || ""} onChange={(e) => setEditingPractice({ ...editingPractice, subject: e.target.value })} placeholder="e.g. Mathematics, English Literacy, ICT" className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" /></label>
                  <label className="text-xs font-bold text-slate-700">Education Level / Grade<input value={editingPractice.educationLevel || ""} onChange={(e) => setEditingPractice({ ...editingPractice, educationLevel: e.target.value })} placeholder="e.g. Lower Primary (P1–P3)" className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" /></label>
                </div>
                <label className="block text-xs font-bold text-slate-700">Summary / Description *<textarea required rows={3} value={editingPractice.description || ""} onChange={(e) => setEditingPractice({ ...editingPractice, description: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" /></label>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="text-xs font-bold text-slate-700">Teaching Challenge Addressed<textarea rows={3} value={editingPractice.teachingChallenge || ""} onChange={(e) => setEditingPractice({ ...editingPractice, teachingChallenge: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" /></label>
                  <label className="text-xs font-bold text-slate-700">Strategy / Classroom Innovation<textarea rows={3} value={editingPractice.strategy || ""} onChange={(e) => setEditingPractice({ ...editingPractice, strategy: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" /></label>
                </div>
                <label className="block text-xs font-bold text-slate-700">Step-by-Step Implementation<textarea rows={4} value={editingPractice.implementationSteps || ""} onChange={(e) => setEditingPractice({ ...editingPractice, implementationSteps: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" /></label>
                <div className="grid gap-4 sm:grid-cols-3">
                  <label className="text-xs font-bold text-slate-700">Learning Outcomes<textarea rows={3} value={editingPractice.learningOutcomes || ""} onChange={(e) => setEditingPractice({ ...editingPractice, learningOutcomes: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" /></label>
                  <label className="text-xs font-bold text-slate-700">Lessons Learned<textarea rows={3} value={editingPractice.lessonsLearned || ""} onChange={(e) => setEditingPractice({ ...editingPractice, lessonsLearned: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" /></label>
                  <label className="text-xs font-bold text-slate-700">Recommendations<textarea rows={3} value={editingPractice.recommendations || ""} onChange={(e) => setEditingPractice({ ...editingPractice, recommendations: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" /></label>
                </div>

                {/* Attachments Upload */}
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-extrabold uppercase tracking-wider text-slate-600">Supporting Photos, Worksheets & Lesson Plans</p>
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:border-[#0098d9]">
                      <UploadCloud className="size-3.5 text-[#0284c7]" /> {uploading ? "Uploading..." : "Attach File"}
                      <input
                        type="file"
                        accept="image/*,.pdf,.doc,.docx,.ppt,.pptx,.txt"
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          setUploading(true);
                          try {
                            const up = await uploadResidentFile(file);
                            const fType = up.mimeType.startsWith("image/") ? "image" : "document";
                            setEditingPractice((prev) => ({
                              ...prev,
                              attachments: [...(prev?.attachments || []), { fileType: fType, title: up.filename, url: up.url, mimeType: up.mimeType, size: up.size }],
                            }));
                            toast.success("Attachment added.");
                          } catch (err: any) {
                            toast.error(err?.message || "Attachment upload failed.");
                          } finally {
                            setUploading(false);
                          }
                        }}
                      />
                    </label>
                  </div>
                  {(editingPractice.attachments?.length ?? 0) > 0 && (
                    <div className="mt-3 space-y-1.5">
                      {editingPractice.attachments?.map((att, idx) => (
                        <div key={idx} className="flex items-center justify-between rounded-lg bg-white px-3 py-2 text-xs">
                          <span className="font-medium text-slate-700">{att.title} ({att.fileType})</span>
                          <button type="button" onClick={() => setEditingPractice((p) => ({ ...p, attachments: (p?.attachments || []).filter((_, i) => i !== idx) }))} className="text-rose-600 hover:underline">Remove</button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap justify-end gap-3 border-t border-slate-200 pt-4">
                  <button
                    type="submit"
                    disabled={savePracticeMut.isPending}
                    onClick={() => setEditingPractice((p) => ({ ...p, status: "draft" }))}
                    className="button-secondary text-xs"
                  >
                    Save as Draft
                  </button>
                  <button
                    type="submit"
                    disabled={savePracticeMut.isPending}
                    onClick={() => setEditingPractice((p) => ({ ...p, status: "pending_review" }))}
                    className="button-primary text-xs"
                  >
                    <Send className="size-3.5" /> Submit for Admin Review
                  </button>
                </div>
              </form>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {myPractices.map((bp) => (
                  <article key={bp.id} className="surface-card flex flex-col justify-between p-6">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold uppercase tracking-wider text-[#0284c7]">{bp.category}</span>
                        <StatusBadge status={bp.status} />
                      </div>
                      <h3 className="font-display mt-2 text-lg font-extrabold text-[#0b2347]">{bp.title}</h3>
                      <p className="mt-2 line-clamp-3 text-sm text-slate-600">{bp.description}</p>
                      {bp.reviewFeedback && (
                        <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                          <strong>Reviewer Feedback:</strong> {bp.reviewFeedback}
                        </div>
                      )}
                    </div>
                    <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
                      <span className="text-slate-400">{bp.subject || "General"}</span>
                      <div className="flex gap-2">
                        {(bp.status === "draft" || bp.status === "changes_requested") && (
                          <button type="button" onClick={() => setEditingPractice(bp)} className="font-bold text-[#0284c7] hover:underline">Edit & Submit</button>
                        )}
                        {bp.status === "published" && (
                          <Link href={`/practices/${bp.id}`} className="font-bold text-emerald-700 hover:underline">View Published</Link>
                        )}
                        {(bp.status === "draft" || bp.status === "rejected" || bp.status === "changes_requested") && (
                          <button type="button" onClick={() => deletePracticeMut.mutate(bp.id)} className="font-bold text-rose-600 hover:underline">Delete</button>
                        )}
                      </div>
                    </div>
                  </article>
                ))}
                {myPractices.length === 0 && (
                  <div className="md:col-span-2 surface-card p-10 text-center text-slate-500">
                    You have not submitted any classroom best practices yet. Click <strong>Share New Best Practice</strong> to get started.
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Tab: Notifications */}
        {tab === "notifications" && (
          <div className="mt-8 space-y-3">
            {notifications.map((n: any) => (
              <div key={n.id} className={`surface-card flex items-start justify-between gap-4 p-4 ${n.readAt ? "opacity-75" : "border-l-4 border-l-[#0098d9]"}`}>
                <div>
                  <h4 className="font-display text-sm font-extrabold text-[#0b2347]">{n.title}</h4>
                  <p className="mt-1 text-sm text-slate-600">{n.message}</p>
                  <p className="mt-1 text-[11px] text-slate-400">{String(n.createdAt).slice(0, 16)}</p>
                </div>
                {!n.readAt && (
                  <button type="button" onClick={() => markReadMut.mutate(n.id)} className="button-secondary text-xs">
                    Mark Read
                  </button>
                )}
              </div>
            ))}
            {notifications.length === 0 && (
              <div className="surface-card p-10 text-center text-sm text-slate-500">No notifications yet.</div>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
