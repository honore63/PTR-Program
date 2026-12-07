import { useEffect, useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Ban,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Eye,
  FileText,
  History,
  KeyRound,
  LayoutGrid,
  List,
  Loader2,
  MessageSquarePlus,
  Pencil,
  RotateCcw,
  Search,
  ShieldAlert,
  Sparkles,
  Trash2,
  Upload,
  UserCheck,
  UserPlus,
  X,
  XCircle,
} from "lucide-react";
import { apiRequest, queryKeys, resolveMediaUrl, useApiQuery } from "@/lib/api";
import { AdminPreviewModal, type AdminPreviewPayload } from "@/components/ptrp/AdminPreviewModal";
import { AccountLinkModal, type LinkableProfileRef } from "@/components/ptrp/AdminPeopleHub";
import { MediaUploadField } from "@/components/ptrp/MediaUploadField";
import { HoverPreviewImage } from "@/components/ptrp/HoverPreviewImage";
import { ConfirmDialog } from "@/components/ptrp/DesignSystem";
import { PublicImage } from "@/components/ptrp/PublicImage";
import { fileToBase64Payload } from "@/components/ptrp/a4/a4Helpers";

type ResidentApp = {
  id: number;
  userId: number | null;
  fullName: string;
  email: string;
  phone: string | null;
  gender: string | null;
  dateOfBirth: string | null;
  district: string | null;
  sector: string | null;
  modelSchool: string | null;
  hostTtc: string | null;
  cohort: string | null;
  participationYear: string | null;
  teachingExperience: string | null;
  qualifications: string | null;
  position: string | null;
  bestPractice: string | null;
  subjects: string | null;
  skills: string | null;
  bio: string | null;
  photoUrl: string | null;
  rejectionReason: string | null;
  infoRequestNote: string | null;
  pendingProfileChanges: { modelSchool?: string; cohort?: string } | null;
  supportingDocs?: Array<{ title?: string; url: string; mimeType?: string }>;
  status: string;
  isFeatured: boolean | number;
  isAlumni: boolean | number;
  userAccountStatus?: string | null;
  practiceCount?: number;
  submittedAt: string;
  reviewedAt: string | null;
  reviewerName?: string | null;
  history?: Array<{ id: number; action: string; fromStatus: string | null; toStatus: string | null; note: string | null; actorName: string | null; createdAt: string }>;
  attachments?: Array<{ id: number; originalFilename: string; url: string; mimeType: string; fieldName: string }>;
};

const statusPill = (status: string) => {
  const map: Record<string, string> = {
    pending: "bg-amber-50 text-amber-800 border-amber-200",
    under_review: "bg-sky-50 text-sky-800 border-sky-200",
    approved: "bg-emerald-50 text-emerald-700 border-emerald-200",
    published: "bg-teal-50 text-teal-800 border-teal-200",
    rejected: "bg-rose-50 text-rose-700 border-rose-200",
    suspended: "bg-slate-200 text-slate-800 border-slate-300",
    unpublished: "bg-slate-100 text-slate-600 border-slate-200",
  };
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider ${map[status] ?? "bg-slate-100 text-slate-700 border-slate-200"}`}>
      {status.replace("_", " ")}
    </span>
  );
};

export function AdminResidentApplicationsPanel({ openRegisterSignal = 0 }: { openRegisterSignal?: number }) {
  const qc = useQueryClient();
  const { data: apps = [], isLoading } = useApiQuery<ResidentApp[]>(queryKeys.adminResidentApplications, "admin/resident-applications");
  const { data: cohortList = [] } = useApiQuery<any[]>(queryKeys.adminCohorts, "admin/cohorts");
  const { data: schoolList = [] } = useApiQuery<any[]>(queryKeys.adminSchools, "admin/schools");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [schoolFilter, setSchoolFilter] = useState("all");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [promptModal, setPromptModal] = useState<{ id: number; name: string; action: "reject" | "request_info" | "suspend" } | null>(null);
  const [promptNote, setPromptNote] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<ResidentApp | null>(null);
  const [previewItem, setPreviewItem] = useState<AdminPreviewPayload | null>(null);
  const [linkTarget, setLinkTarget] = useState<LinkableProfileRef | null>(null);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [uploadingDocKind, setUploadingDocKind] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<"table" | "cards">("table");
  const [page, setPage] = useState(1);
  const pageSize = 12;
  const [residentForm, setResidentForm] = useState({
    id: 0,
    fullName: "",
    email: "",
    phone: "",
    gender: "",
    district: "",
    sector: "",
    modelSchool: "",
    hostTtc: "TTC Save",
    cohort: "Cohort 1 (2023–2024)",
    participationYear: "2023–2024",
    teachingExperience: "",
    qualifications: "",
    position: "Resident Teacher",
    subjects: "",
    bio: "",
    photoUrl: "",
    status: "published",
    isFeatured: false,
    isAlumni: false,
    supportingDocs: [] as Array<{ title: string; url: string; mimeType?: string }>,
    videoUrl: "",
  });

  const openResidentForm = (row?: ResidentApp) => {
    if (row) {
      setResidentForm({
        id: row.id,
        fullName: row.fullName || "",
        email: row.email || "",
        phone: row.phone ?? "",
        gender: row.gender ?? "",
        district: row.district ?? "",
        sector: row.sector ?? "",
        modelSchool: row.modelSchool ?? "",
        hostTtc: row.hostTtc ?? "TTC Save",
        cohort: row.cohort ?? "Cohort 1 (2023–2024)",
        participationYear: row.participationYear ?? "2023–2024",
        teachingExperience: row.teachingExperience ?? "",
        qualifications: row.qualifications ?? "",
        position: row.position ?? "Resident Teacher",
        subjects: row.subjects ?? "",
        bio: row.bio ?? "",
        photoUrl: row.photoUrl ?? "",
        status: row.status || "approved",
        isFeatured: Boolean(Number(row.isFeatured)),
        isAlumni: Boolean(Number(row.isAlumni)),
        supportingDocs: Array.isArray(row.supportingDocs)
          ? row.supportingDocs.map((d) => ({
              title: d.title || "Supporting document",
              url: d.url,
              mimeType: d.mimeType,
            }))
          : [],
        videoUrl: "",
      });
    } else {
      setResidentForm({
        id: 0,
        fullName: "",
        email: "",
        phone: "",
        gender: "",
        district: "",
        sector: "",
        modelSchool: "",
        hostTtc: "TTC Save",
        cohort: cohortList[0]?.name || "Cohort 1 (2023–2024)",
        participationYear: "2023–2024",
        teachingExperience: "",
        qualifications: "",
        position: "Resident Teacher",
        subjects: "",
        bio: "",
        photoUrl: "",
        status: "published",
        isFeatured: false,
        isAlumni: false,
        supportingDocs: [],
        videoUrl: "",
      });
    }
    setEditModalOpen(true);
  };

  useEffect(() => {
    if (openRegisterSignal > 0) {
      openResidentForm();
    }
  }, [openRegisterSignal]);

  const detailQuery = useApiQuery<ResidentApp>(
    queryKeys.adminResidentApplication(selectedId ?? 0),
    `admin/resident-applications/${selectedId}`,
    selectedId !== null,
  );

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: queryKeys.adminResidentApplications });
    qc.invalidateQueries({ queryKey: queryKeys.adminResidentTeachers });
    qc.invalidateQueries({ queryKey: queryKeys.publicResidentTeachers });
    qc.invalidateQueries({ queryKey: queryKeys.adminDashboardCharts });
    qc.invalidateQueries({ queryKey: queryKeys.adminOverview });
    if (selectedId) qc.invalidateQueries({ queryKey: queryKeys.adminResidentApplication(selectedId) });
  };

  const handleOptionalDocUpload = async (kind: "CV" | "Degree" | "Video", file?: File) => {
    if (!file) return;
    if (file.size <= 0 || file.size > 10 * 1024 * 1024) {
      toast.error("File must be between 1 byte and 10 MB.");
      return;
    }
    setUploadingDocKind(kind);
    try {
      const payload = await fileToBase64Payload(file);
      const uploaded = await apiRequest<{ url: string; mimeType?: string }>("admin/media/upload", {
        method: "POST",
        body: {
          filename: payload.filename,
          mimeType: payload.mimeType,
          size: payload.size,
          base64: payload.base64,
          folder: "resident-docs",
          title: `${kind}: ${payload.filename}`,
        },
      });
      setResidentForm((prev) => ({
        ...prev,
        supportingDocs: [
          ...prev.supportingDocs,
          { title: `${kind}: ${payload.filename}`, url: uploaded.url, mimeType: payload.mimeType },
        ],
      }));
      toast.success(`${kind} uploaded (${payload.filename}).`);
    } catch (err: any) {
      toast.error(err?.message || `Failed to upload ${kind}.`);
    } finally {
      setUploadingDocKind(null);
    }
  };

  const saveResidentMut = useMutation({
    mutationFn: (payload: typeof residentForm) => {
      const mergedDocs = [
        ...payload.supportingDocs,
        ...(payload.videoUrl.trim()
          ? [{ title: "Teaching Demonstration Video (Link)", url: payload.videoUrl.trim(), mimeType: "video/url" }]
          : []),
      ];
      return apiRequest("admin/resident-teachers", {
        method: "POST",
        body: { ...payload, supportingDocs: mergedDocs, id: payload.id || undefined },
      });
    },
    onSuccess: () => {
      invalidate();
      setEditModalOpen(false);
      toast.success(residentForm.id ? "Resident profile updated." : "Resident registered successfully.");
    },
    onError: (err: any) => toast.error(err?.message || "Failed to save resident profile."),
  });

  const decisionMut = useMutation({
    mutationFn: ({ id, action, note }: { id: number; action: string; note?: string }) =>
      apiRequest(`admin/resident-applications/${id}/decision`, { method: "PATCH", body: { action, note } }),
    onSuccess: (_, vars) => {
      invalidate();
      setPromptModal(null);
      setPromptNote("");
      toast.success(`Application updated (${vars.action.replace("_", " ")}).`);
    },
    onError: (err: any) => toast.error(err?.message || "Failed to update application."),
  });

  const deleteMut = useMutation({
    mutationFn: (id: number) => apiRequest(`admin/resident-teachers/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      invalidate();
      setDeleteTarget(null);
      setSelectedId(null);
      toast.success("Resident record deleted.");
    },
    onError: (err: any) => toast.error(err?.message || "Failed to delete resident record."),
  });

  const schools = useMemo(
    () => Array.from(new Set(apps.map((a) => a.modelSchool).filter(Boolean) as string[])).sort(),
    [apps],
  );

  const stats = useMemo(() => ({
    total: apps.length,
    pending: apps.filter((a) => a.status === "pending").length,
    underReview: apps.filter((a) => a.status === "under_review").length,
    approved: apps.filter((a) => a.status === "approved" || a.status === "published").length,
    rejected: apps.filter((a) => a.status === "rejected").length,
    suspended: apps.filter((a) => a.status === "suspended").length,
  }), [apps]);

  const filtered = useMemo(() => {
    return apps.filter((a) => {
      if (statusFilter !== "all" && a.status !== statusFilter) return false;
      if (schoolFilter !== "all" && a.modelSchool !== schoolFilter) return false;
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return `${a.fullName} ${a.email} ${a.modelSchool || ""} ${a.district || ""} ${a.cohort || ""}`.toLowerCase().includes(q);
    });
  }, [apps, statusFilter, schoolFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedApps = useMemo(
    () => filtered.slice((safePage - 1) * pageSize, safePage * pageSize),
    [filtered, safePage],
  );

  const detail = detailQuery.data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-extrabold text-white">
            Resident Teachers &amp; Applications{" "}
            <span className="ml-2 rounded-full border border-cyan-400/35 bg-cyan-500/15 px-3 py-0.5 text-xs font-bold text-cyan-300">
              {stats.total} total
            </span>
          </h2>
          <p className="mt-1 text-sm text-slate-300">
            Click <strong>+ Register New Resident</strong> to add a resident teacher directly, or click <strong>Inspect</strong> / <strong>Approve</strong> on any applicant below.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => openResidentForm()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-300/60 bg-cyan-500 px-4 py-2.5 text-xs font-extrabold text-[#041021] shadow-lg transition hover:bg-cyan-400"
          >
            <UserPlus className="size-4" /> + Register New Resident
          </button>
          <a href={`${import.meta.env.BASE_URL}api/admin/resident-applications/export`} className="button-secondary text-xs">
            <Download className="size-4" /> Export CSV
          </a>
        </div>
      </div>

      {/* KPI summary */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {[
          { label: "Total", value: stats.total, tone: "text-[#0b2347]" },
          { label: "Pending", value: stats.pending, tone: "text-amber-700" },
          { label: "Under Review", value: stats.underReview, tone: "text-[#0284c7]" },
          { label: "Approved", value: stats.approved, tone: "text-emerald-700" },
          { label: "Rejected", value: stats.rejected, tone: "text-rose-700" },
          { label: "Suspended", value: stats.suspended, tone: "text-slate-700" },
        ].map((card) => (
          <div key={card.label} className="rounded-xl border border-slate-200 bg-white p-3.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{card.label}</p>
            <p className={`font-display mt-1 text-2xl font-extrabold tabular-nums ${card.tone}`}>{card.value}</p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 rounded-2xl border border-slate-200 bg-white p-4">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 size-4 text-slate-400" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search applicant name, email, school, district..." className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-[#0098d9]" />
        </div>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700">
          <option value="all">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="under_review">Under Review</option>
          <option value="approved">Approved</option>
          <option value="published">Published</option>
          <option value="rejected">Rejected</option>
          <option value="suspended">Suspended</option>
        </select>
        <select value={schoolFilter} onChange={(e) => setSchoolFilter(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700">
          <option value="all">All Model Schools</option>
          {schools.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setViewMode("table")}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold transition ${viewMode === "table" ? "bg-white text-[#0284c7] shadow-xs" : "text-slate-600"}`}
            aria-label="Table view"
          >
            <List className="size-3.5" /> Table
          </button>
          <button
            type="button"
            onClick={() => setViewMode("cards")}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold transition ${viewMode === "cards" ? "bg-white text-[#0284c7] shadow-xs" : "text-slate-600"}`}
            aria-label="Card view"
          >
            <LayoutGrid className="size-3.5" /> Cards
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-12 text-slate-500"><Loader2 className="mr-2 size-5 animate-spin" /> Loading resident applications...</div>
      ) : viewMode === "cards" ? (
        <div className="space-y-4">
          {pagedApps.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white/85 p-10 text-center text-sm text-slate-500">
              No resident applications match the selected filters.
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {pagedApps.map((app) => (
                <article
                  key={app.id}
                  className="flex flex-col justify-between rounded-2xl border border-white/60 bg-white/88 p-4 shadow-sm backdrop-blur-md transition hover:-translate-y-0.5 hover:shadow-md"
                >
                  <div>
                    {app.photoUrl ? (
                      <HoverPreviewImage
                        src={app.photoUrl}
                        alt={`Portrait of ${app.fullName}`}
                        aspectClassName="aspect-[16/10]"
                        objectPosition="center 20%"
                      />
                    ) : (
                      <div className="flex aspect-[16/10] items-center justify-center rounded-xl bg-gradient-to-br from-[#0b2347] to-[#0284c7] text-lg font-extrabold text-sky-200">
                        {app.fullName.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div className="mt-3 flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h4 className="truncate font-display text-base font-extrabold text-[#0b2347]">{app.fullName}</h4>
                        <p className="truncate text-xs font-semibold text-[#0284c7]">
                          {app.position || "Resident Teacher"} · {app.modelSchool || "School pending"}
                        </p>
                      </div>
                      {statusPill(app.status)}
                    </div>
                    <p className="mt-1 truncate text-xs text-slate-500">{app.email}</p>
                    <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-600">
                      {app.bio || app.bestPractice || `${app.cohort || "Cohort 1"} · ${app.district || "Rwanda"}`}
                    </p>
                  </div>
                  <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3">
                    <button type="button" onClick={() => setSelectedId(app.id)} className="rounded-lg border border-slate-200 px-2 py-1 text-xs font-bold text-slate-700 hover:border-[#0098d9]">
                      Inspect
                    </button>
                    <button type="button" onClick={() => openResidentForm(app)} className="rounded-lg border border-slate-200 px-2 py-1 text-xs font-bold text-slate-700 hover:border-[#0098d9]">
                      Edit
                    </button>
                    {(app.status === "pending" || app.status === "under_review") && (
                      <button type="button" onClick={() => decisionMut.mutate({ id: app.id, action: "approve" })} className="rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1 text-xs font-bold text-emerald-700">
                        Approve
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setPreviewItem({ kind: "profile", title: app.fullName, subtitle: [app.position || "Resident Teacher", app.modelSchool].filter(Boolean).join(" · "), badge: app.cohort || "PTRP Resident", status: app.status, imageUrl: app.photoUrl || undefined, summary: app.bio || undefined, email: app.email, phone: app.phone || undefined, location: [app.district, app.sector].filter(Boolean).join(", ") })}
                      className="rounded-lg border border-slate-200 px-2 py-1 text-xs font-bold text-[#0284c7] hover:bg-sky-50"
                    >
                      Preview
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-bold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">Resident</th>
                <th className="px-4 py-3">School</th>
                <th className="px-4 py-3">Cohort</th>
                <th className="px-4 py-3">Submitted</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pagedApps.map((app) => (
                <tr key={app.id} className="hover:bg-slate-50/60">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="size-10 shrink-0 overflow-hidden rounded-full border border-slate-200 bg-slate-100">
                        {app.photoUrl ? (
                          <PublicImage src={app.photoUrl} alt={app.fullName} objectPosition="center 20%" className="h-full w-full object-cover" />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-xs font-extrabold text-[#0284c7]">
                            {app.fullName.slice(0, 2).toUpperCase()}
                          </div>
                        )}
                      </div>
                      <div>
                        <p className="font-bold text-[#0b2347]">
                          {app.fullName}
                          {app.pendingProfileChanges && (
                            <span className="ml-1.5 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">Change Req</span>
                          )}
                        </p>
                        <p className="text-xs text-slate-500">{app.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-800">{app.modelSchool || "—"}</p>
                    <p className="text-xs text-slate-500">{app.district || ""}</p>
                  </td>
                  <td className="px-4 py-3 text-slate-700">{app.cohort || app.participationYear || "—"}</td>
                  <td className="px-4 py-3 text-xs text-slate-500">{app.submittedAt ? String(app.submittedAt).slice(0, 10) : "—"}</td>
                  <td className="px-4 py-3">{statusPill(app.status)}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap items-center justify-end gap-1.5">
                      <button type="button" onClick={() => setSelectedId(app.id)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-xs font-bold text-slate-700 hover:border-[#0098d9] hover:text-[#0284c7]">
                        <Eye className="size-3.5" /> Inspect
                      </button>
                      <button
                        type="button"
                        title="Preview Public Card"
                        onClick={() =>
                          setPreviewItem({
                            kind: "profile",
                            title: app.fullName,
                            subtitle: [app.position || "Resident Teacher", app.modelSchool].filter(Boolean).join(" · "),
                            badge: app.cohort || "PTRP Resident",
                            status: app.status,
                            imageUrl: app.photoUrl || undefined,
                            summary: app.bio || undefined,
                            email: app.email,
                            phone: app.phone || undefined,
                            location: [app.district, app.sector].filter(Boolean).join(", "),
                            meta: [
                              { label: "Host TTC", value: app.hostTtc },
                              { label: "Subjects", value: app.subjects },
                              { label: "Best Practice", value: app.bestPractice },
                            ],
                          })
                        }
                        className="rounded-lg border border-slate-200 px-2 py-1 text-xs font-bold text-slate-700 hover:border-[#0098d9] hover:text-[#0284c7]"
                      >
                        Preview
                      </button>
                      <button
                        type="button"
                        title="Edit Resident Profile"
                        onClick={() => openResidentForm(app)}
                        className="rounded-lg border border-slate-200 p-1.5 text-slate-700 hover:border-[#0098d9] hover:text-[#0284c7]"
                      >
                        <Pencil className="size-3.5" />
                      </button>
                      <button
                        type="button"
                        title="Manage Portal Login Access"
                        onClick={() =>
                          setLinkTarget({
                            entityType: "resident_teachers",
                            entityId: app.id,
                            fullName: app.fullName,
                            email: app.email,
                            userId: app.userId,
                            accountEmail: app.email,
                            accountRole: "user",
                            accountStatus: app.userAccountStatus || (app.userId ? "active" : null),
                          })
                        }
                        className="rounded-lg border border-slate-200 p-1.5 text-slate-700 hover:border-[#0098d9] hover:text-[#0284c7]"
                      >
                        <KeyRound className="size-3.5" />
                      </button>
                      {(app.status === "pending" || app.status === "under_review") && (
                        <>
                          <button type="button" onClick={() => decisionMut.mutate({ id: app.id, action: "approve" })} className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700 hover:bg-emerald-100">
                            Approve
                          </button>
                          <button type="button" onClick={() => { setPromptNote(""); setPromptModal({ id: app.id, name: app.fullName, action: "reject" }); }} className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-bold text-rose-700 hover:bg-rose-100">
                            Reject
                          </button>
                        </>
                      )}
                      {app.status === "approved" && (
                        <button type="button" onClick={() => decisionMut.mutate({ id: app.id, action: "publish" })} className="rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1 text-xs font-bold text-teal-800 hover:bg-teal-100">
                          Publish
                        </button>
                      )}
                      {(app.status === "approved" || app.status === "published") && (
                        <button type="button" onClick={() => { setPromptNote(""); setPromptModal({ id: app.id, name: app.fullName, action: "suspend" }); }} title="Suspend Portal Access" className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100">
                          <Ban className="size-3.5" />
                        </button>
                      )}
                      {app.status === "suspended" && (
                        <button type="button" onClick={() => decisionMut.mutate({ id: app.id, action: "reinstate" })} className="rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1 text-xs font-bold text-sky-700">
                          Reinstate
                        </button>
                      )}
                      <button type="button" onClick={() => setDeleteTarget(app)} title="Delete" className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50">
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {pagedApps.length === 0 && (
                <tr><td colSpan={6} className="px-4 py-10 text-center text-slate-500">No resident applications match the selected filters.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-white/85 px-4 py-2.5 text-xs font-semibold text-slate-600">
          <span>
            Showing {(safePage - 1) * pageSize + 1}–{Math.min(safePage * pageSize, filtered.length)} of {filtered.length} residents
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 disabled:opacity-45"
            >
              <ChevronLeft className="size-3.5" /> Prev
            </button>
            <span className="px-2 font-bold text-[#0b2347]">Page {safePage} of {totalPages}</span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 disabled:opacity-45"
            >
              Next <ChevronRight className="size-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Detail Inspection Drawer */}
      {selectedId !== null && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-xs">
          <div className="h-full w-full max-w-2xl overflow-y-auto bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-200 pb-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#0284c7]">Application Review</p>
                <h3 className="font-display mt-1 text-xl font-extrabold text-[#0b2347]">{detail?.fullName || "Loading..."}</h3>
              </div>
              <button type="button" onClick={() => setSelectedId(null)} className="rounded-lg p-1.5 text-slate-400 hover:text-slate-700"><X className="size-5" /></button>
            </div>

            {detailQuery.isLoading || !detail ? (
              <div className="flex items-center justify-center py-16 text-slate-500"><Loader2 className="mr-2 size-5 animate-spin" /> Loading details...</div>
            ) : (
              <div className="mt-5 space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <div className="flex items-center gap-4">
                    <div className="size-16 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-white">
                      {detail.photoUrl ? (
                        <PublicImage src={detail.photoUrl} alt={detail.fullName} objectPosition="center 20%" className="h-full w-full object-cover" />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center font-bold text-[#0284c7]">{detail.fullName.slice(0, 2)}</div>
                      )}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        {statusPill(detail.status)}
                        <span className="text-xs text-slate-500">Portal user: <strong>{detail.userAccountStatus || "inactive"}</strong></span>
                      </div>
                      <p className="mt-1 text-xs text-slate-600">{detail.email} · {detail.phone || "No phone"}</p>
                    </div>
                  </div>
                </div>

                {detail.pendingProfileChanges && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                    <p className="font-bold">Pending School / Cohort Change Request</p>
                    <p className="mt-1 text-xs">
                      {detail.pendingProfileChanges.modelSchool && <>Requested School: <strong>{detail.pendingProfileChanges.modelSchool}</strong> · </>}
                      {detail.pendingProfileChanges.cohort && <>Requested Cohort: <strong>{detail.pendingProfileChanges.cohort}</strong></>}
                    </p>
                    <button type="button" onClick={() => decisionMut.mutate({ id: detail.id, action: "approve_profile_changes" })} className="mt-2 rounded-lg bg-amber-700 px-3 py-1 text-xs font-bold text-white hover:bg-amber-800">
                      Approve Requested Changes
                    </button>
                  </div>
                )}

                <div className="grid gap-3 rounded-2xl border border-slate-200 p-4 text-sm sm:grid-cols-2">
                  <div><span className="text-xs font-bold text-slate-400">Model School</span><p className="font-semibold text-[#0b2347]">{detail.modelSchool || "—"}</p></div>
                  <div><span className="text-xs font-bold text-slate-400">Host TTC</span><p className="font-semibold text-[#0b2347]">{detail.hostTtc || "—"}</p></div>
                  <div><span className="text-xs font-bold text-slate-400">District / Sector</span><p className="font-semibold text-[#0b2347]">{[detail.district, detail.sector].filter(Boolean).join(" · ") || "—"}</p></div>
                  <div><span className="text-xs font-bold text-slate-400">Cohort / Year</span><p className="font-semibold text-[#0b2347]">{detail.cohort || detail.participationYear || "—"}</p></div>
                  <div><span className="text-xs font-bold text-slate-400">Role / Position</span><p className="font-semibold text-[#0b2347]">{detail.position || "—"}</p></div>
                  <div><span className="text-xs font-bold text-slate-400">Teaching Experience</span><p className="font-semibold text-[#0b2347]">{detail.teachingExperience || "—"}</p></div>
                  <div className="sm:col-span-2"><span className="text-xs font-bold text-slate-400">Qualifications</span><p className="text-slate-700">{detail.qualifications || "—"}</p></div>
                  <div className="sm:col-span-2"><span className="text-xs font-bold text-slate-400">Subjects & Skills</span><p className="text-slate-700">{[detail.subjects, detail.skills].filter(Boolean).join(" · ") || "—"}</p></div>
                  <div className="sm:col-span-2"><span className="text-xs font-bold text-slate-400">Biography</span><p className="text-slate-700 whitespace-pre-line">{detail.bio || "—"}</p></div>
                </div>

                {/* Attachments / Supporting Docs */}
                {((detail.attachments?.length ?? 0) > 0 || (detail.supportingDocs?.length ?? 0) > 0) && (
                  <div className="rounded-2xl border border-slate-200 p-4">
                    <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                      <FileText className="size-4 text-[#0284c7]" /> Supporting Documents
                    </h4>
                    <div className="mt-3 space-y-2">
                      {detail.attachments?.map((att) => (
                        <a key={att.id} href={resolveMediaUrl(att.url) ?? att.url} target="_blank" rel="noreferrer" className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-[#0284c7] hover:bg-slate-50">
                          <span>{att.originalFilename} ({att.fieldName})</span>
                          <span>Open</span>
                        </a>
                      ))}
                      {detail.supportingDocs?.map((doc, idx) => (
                        <a key={idx} href={resolveMediaUrl(doc.url) ?? doc.url} target="_blank" rel="noreferrer" className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-[#0284c7] hover:bg-slate-50">
                          <span>{doc.title || "Supporting document"}</span>
                          <span>Open</span>
                        </a>
                      ))}
                    </div>
                  </div>
                )}

                {/* Decision Bar */}
                <div className="flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <button type="button" onClick={() => decisionMut.mutate({ id: detail.id, action: "under_review" })} className="inline-flex items-center gap-1.5 rounded-xl border border-sky-200 bg-white px-3 py-2 text-xs font-bold text-sky-700 hover:bg-sky-50">
                    <Clock className="size-3.5" /> Under Review
                  </button>
                  <button type="button" onClick={() => decisionMut.mutate({ id: detail.id, action: "approve" })} className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-700">
                    <UserCheck className="size-3.5" /> Approve Portal Access
                  </button>
                  <button type="button" onClick={() => decisionMut.mutate({ id: detail.id, action: "publish" })} className="inline-flex items-center gap-1.5 rounded-xl bg-[#0098d9] px-3 py-2 text-xs font-bold text-white hover:bg-[#0284c7]">
                    <Sparkles className="size-3.5" /> Approve & Publish Profile
                  </button>
                  <button type="button" onClick={() => { setPromptNote(""); setPromptModal({ id: detail.id, name: detail.fullName, action: "request_info" }); }} className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-white px-3 py-2 text-xs font-bold text-amber-800 hover:bg-amber-50">
                    <MessageSquarePlus className="size-3.5" /> Request Info
                  </button>
                  <button type="button" onClick={() => { setPromptNote(""); setPromptModal({ id: detail.id, name: detail.fullName, action: "reject" }); }} className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50">
                    <XCircle className="size-3.5" /> Reject
                  </button>
                  {detail.status === "suspended" ? (
                    <button type="button" onClick={() => decisionMut.mutate({ id: detail.id, action: "reinstate" })} className="inline-flex items-center gap-1.5 rounded-xl border border-sky-200 bg-white px-3 py-2 text-xs font-bold text-sky-700">
                      <RotateCcw className="size-3.5" /> Reinstate
                    </button>
                  ) : (
                    <button type="button" onClick={() => { setPromptNote(""); setPromptModal({ id: detail.id, name: detail.fullName, action: "suspend" }); }} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700">
                      <Ban className="size-3.5" /> Suspend
                    </button>
                  )}
                </div>

                {/* History Timeline */}
                {detail.history && detail.history.length > 0 && (
                  <div className="rounded-2xl border border-slate-200 p-4">
                    <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                      <History className="size-4 text-[#0284c7]" /> Application Audit History
                    </h4>
                    <div className="mt-3 space-y-2.5">
                      {detail.history.map((h) => (
                        <div key={h.id} className="rounded-xl bg-slate-50 px-3 py-2 text-xs">
                          <div className="flex items-center justify-between font-bold text-[#0b2347]">
                            <span>{h.action.replace(/_/g, " ")} ({h.fromStatus || "new"} → {h.toStatus})</span>
                            <span className="font-normal text-slate-400">{String(h.createdAt).slice(0, 16)}</span>
                          </div>
                          {h.note && <p className="mt-1 text-slate-600">{h.note}</p>}
                          {h.actorName && <p className="mt-0.5 text-[11px] text-slate-400">By {h.actorName}</p>}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Reason / Feedback Modal */}
      {promptModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <h3 className="font-display text-lg font-extrabold text-[#0b2347]">
              {promptModal.action === "reject" ? "Reject Application" : promptModal.action === "request_info" ? "Request Additional Info" : "Suspend Resident Account"}
            </h3>
            <p className="mt-1 text-sm text-slate-600">Applicant: <strong>{promptModal.name}</strong></p>
            <textarea
              rows={4}
              value={promptNote}
              onChange={(e) => setPromptNote(e.target.value)}
              placeholder={promptModal.action === "suspend" ? "Optional reason for suspension..." : "Enter clear feedback or reason (required)..."}
              className="mt-4 w-full rounded-xl border border-slate-200 p-3 text-sm outline-none focus:border-[#0098d9]"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setPromptModal(null)} className="button-secondary text-xs">Cancel</button>
              <button
                type="button"
                disabled={decisionMut.isPending || (promptModal.action !== "suspend" && !promptNote.trim())}
                onClick={() => decisionMut.mutate({ id: promptModal.id, action: promptModal.action, note: promptNote.trim() })}
                className="button-primary text-xs"
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}

      <AdminPreviewModal item={previewItem} onClose={() => setPreviewItem(null)} />
      <AccountLinkModal target={linkTarget} onClose={() => setLinkTarget(null)} onCompleted={invalidate} />

      {editModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-2 backdrop-blur-sm sm:p-4">
          <div className="max-h-[92dvh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-white/40 bg-white p-4 shadow-2xl sm:rounded-3xl sm:p-6">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#0284c7]">
                  Resident Teachers Registry
                </p>
                <h3 className="font-display text-lg font-extrabold text-[#0b2347]">
                  {residentForm.id ? `Edit Resident: ${residentForm.fullName}` : "Register New Resident Teacher"}
                </h3>
              </div>
              <button type="button" onClick={() => setEditModalOpen(false)} className="rounded-lg p-1.5 text-slate-400 hover:text-slate-700">
                <X className="size-5" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                saveResidentMut.mutate(residentForm);
              }}
              className="mt-4 space-y-4"
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-xs font-bold text-slate-700">
                  Full Name *
                  <input required value={residentForm.fullName} onChange={(e) => setResidentForm({ ...residentForm, fullName: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
                </label>
                <label className="block text-xs font-bold text-slate-700">
                  Email Address *
                  <input required type="email" value={residentForm.email} onChange={(e) => setResidentForm({ ...residentForm, email: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
                </label>
                <label className="block text-xs font-bold text-slate-700">
                  Telephone / Phone Number
                  <input value={residentForm.phone} onChange={(e) => setResidentForm({ ...residentForm, phone: e.target.value })} placeholder="+250 7XX XXX XXX" className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
                </label>
                <label className="block text-xs font-bold text-slate-700">
                  Gender
                  <select value={residentForm.gender} onChange={(e) => setResidentForm({ ...residentForm, gender: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm">
                    <option value="">Select gender…</option>
                    <option value="Female">Female</option>
                    <option value="Male">Male</option>
                  </select>
                </label>
                <label className="block text-xs font-bold text-slate-700">
                  School Where Studying / Teaching
                  <input
                    list="resident-school-options"
                    value={residentForm.modelSchool}
                    onChange={(e) => setResidentForm({ ...residentForm, modelSchool: e.target.value })}
                    placeholder="Type or choose school name..."
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                  <datalist id="resident-school-options">
                    {schoolList.map((s: any) => (
                      <option key={s.id} value={s.name}>{s.name} ({s.district})</option>
                    ))}
                  </datalist>
                </label>
                <label className="block text-xs font-bold text-slate-700">
                  District
                  <input value={residentForm.district} onChange={(e) => setResidentForm({ ...residentForm, district: e.target.value })} placeholder="e.g. Gicumbi, Gisagara" className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
                </label>
                <label className="block text-xs font-bold text-slate-700">
                  Cohort
                  <select value={residentForm.cohort} onChange={(e) => setResidentForm({ ...residentForm, cohort: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm">
                    <option value="Cohort 1 (2023–2024)">Cohort 1 (2023–2024)</option>
                    {cohortList.filter((c: any) => c.name !== "Cohort 1 (2023–2024)").map((c: any) => (
                      <option key={c.id} value={c.name}>{c.name}</option>
                    ))}
                  </select>
                </label>
                <label className="block text-xs font-bold text-slate-700">
                  Host TTC
                  <select value={residentForm.hostTtc} onChange={(e) => setResidentForm({ ...residentForm, hostTtc: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm">
                    <option value="TTC Save">TTC Save</option>
                    <option value="TTC de la Salle Byumba">TTC de la Salle Byumba</option>
                  </select>
                </label>
                <label className="block text-xs font-bold text-slate-700">
                  Participation Period
                  <input value={residentForm.participationYear} onChange={(e) => setResidentForm({ ...residentForm, participationYear: e.target.value })} placeholder="2023–2024" className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
                </label>
                <label className="block text-xs font-bold text-slate-700">
                  Workflow Status
                  <select value={residentForm.status} onChange={(e) => setResidentForm({ ...residentForm, status: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm">
                    <option value="published">Published</option>
                    <option value="approved">Approved</option>
                    <option value="pending">Pending</option>
                    <option value="under_review">Under Review</option>
                    <option value="unpublished">Unpublished</option>
                    <option value="suspended">Suspended</option>
                    <option value="draft">Draft</option>
                  </select>
                </label>
              </div>
              <MediaUploadField
                label="Profile Photograph"
                value={residentForm.photoUrl}
                onChange={(v) => setResidentForm({ ...residentForm, photoUrl: v })}
                defaultAltText={residentForm.fullName ? `Portrait of ${residentForm.fullName}` : "Resident teacher photo"}
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-xs font-bold text-slate-700">
                  Subjects Taught
                  <input value={residentForm.subjects} onChange={(e) => setResidentForm({ ...residentForm, subjects: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
                </label>
                <label className="block text-xs font-bold text-slate-700">
                  Qualifications
                  <input value={residentForm.qualifications} onChange={(e) => setResidentForm({ ...residentForm, qualifications: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
                </label>
              </div>
              <label className="block text-xs font-bold text-slate-700">
                Biography &amp; Professional Summary
                <textarea rows={3} value={residentForm.bio} onChange={(e) => setResidentForm({ ...residentForm, bio: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
              </label>

              <div className="space-y-3 rounded-2xl border border-slate-200 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-slate-700">CV, Degree &amp; Teaching Videos (Optional)</p>
                    <p className="text-[11px] text-slate-500">
                      Optional — upload a CV, academic degree/certificate, or teaching video (MP4/WebM/PDF/DOCX, max 10 MB).
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:border-[#0098d9]">
                      {uploadingDocKind === "CV" ? <Loader2 className="size-3.5 animate-spin" /> : <Upload className="size-3.5 text-[#0284c7]" />}
                      <span>+ CV (Optional)</span>
                      <input type="file" accept=".pdf,.doc,.docx,.txt,.jpg,.jpeg,.png" className="hidden" onChange={(e) => { void handleOptionalDocUpload("CV", e.target.files?.[0]); e.target.value = ""; }} />
                    </label>
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:border-[#0098d9]">
                      {uploadingDocKind === "Degree" ? <Loader2 className="size-3.5 animate-spin" /> : <Upload className="size-3.5 text-[#0284c7]" />}
                      <span>+ Degree (Optional)</span>
                      <input type="file" accept=".pdf,.doc,.docx,.jpg,.jpeg,.png" className="hidden" onChange={(e) => { void handleOptionalDocUpload("Degree", e.target.files?.[0]); e.target.value = ""; }} />
                    </label>
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:border-[#0098d9]">
                      {uploadingDocKind === "Video" ? <Loader2 className="size-3.5 animate-spin" /> : <Upload className="size-3.5 text-[#0284c7]" />}
                      <span>+ Video (Optional)</span>
                      <input type="file" accept=".mp4,.webm,video/mp4,video/webm" className="hidden" onChange={(e) => { void handleOptionalDocUpload("Video", e.target.files?.[0]); e.target.value = ""; }} />
                    </label>
                  </div>
                </div>
                {residentForm.supportingDocs.length > 0 && (
                  <div className="space-y-1.5">
                    {residentForm.supportingDocs.map((doc, idx) => (
                      <div key={`${doc.url}-${idx}`} className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 px-3 py-1.5 text-xs">
                        <a href={resolveMediaUrl(doc.url) ?? doc.url} target="_blank" rel="noreferrer" className="truncate font-semibold text-[#0284c7] hover:underline">
                          {doc.title}
                        </a>
                        <button
                          type="button"
                          onClick={() =>
                            setResidentForm((prev) => ({
                              ...prev,
                              supportingDocs: prev.supportingDocs.filter((_, i) => i !== idx),
                            }))
                          }
                          className="rounded p-1 text-rose-400 hover:text-rose-600"
                          title="Remove file"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                <label className="block text-xs font-bold text-slate-700">
                  Teaching Video Link (Optional)
                  <input
                    type="url"
                    value={residentForm.videoUrl}
                    onChange={(e) => setResidentForm({ ...residentForm, videoUrl: e.target.value })}
                    placeholder="https://youtube.com/... or video link (optional)"
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </label>
              </div>
              <div className="flex flex-wrap gap-6 text-xs font-bold text-slate-700">
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={residentForm.isFeatured} onChange={(e) => setResidentForm({ ...residentForm, isFeatured: e.target.checked })} className="size-4 accent-[#0098d9]" />
                  Feature on public Highlights
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={residentForm.isAlumni} onChange={(e) => setResidentForm({ ...residentForm, isAlumni: e.target.checked })} className="size-4 accent-[#0098d9]" />
                  Mark as Graduated Alumni Member
                </label>
              </div>
              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <button type="button" onClick={() => setEditModalOpen(false)} className="button-secondary text-xs">Cancel</button>
                <button type="submit" disabled={saveResidentMut.isPending} className="button-primary text-xs">
                  {saveResidentMut.isPending && <Loader2 className="size-3.5 animate-spin" />}
                  <span>{residentForm.id ? "Save Changes" : "Register Resident"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Resident Record"
        description={`Permanently delete "${deleteTarget?.fullName}" and their submitted best practices?`}
        confirmLabel="Delete"
        tone="danger"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMut.mutate(deleteTarget.id)}
      />
    </div>
  );
}
