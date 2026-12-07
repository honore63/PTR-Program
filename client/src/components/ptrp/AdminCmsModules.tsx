import { useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Archive,
  Award,
  BookOpen,
  CheckCircle2,
  Eye,
  ExternalLink,
  FolderOpen,
  Handshake,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import { apiRequest, queryKeys, resolveMediaUrl, useApiQuery } from "@/lib/api";
import { AdminPreviewModal, type AdminPreviewPayload } from "@/components/ptrp/AdminPreviewModal";
import { ConfirmDialog } from "@/components/ptrp/DesignSystem";
import { PublicImage } from "@/components/ptrp/PublicImage";

function StatusBadge({ status }: { status: string }) {
  const cls =
    status === "published" || status === "approved"
      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
      : status === "archived"
        ? "bg-slate-100 text-slate-600 border-slate-200"
        : "bg-amber-50 text-amber-800 border-amber-200";
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider ${cls}`}>
      {status}
    </span>
  );
}

async function uploadMediaFile(file: File): Promise<string> {
  const base64 = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const res = String(reader.result || "");
      resolve(res.includes(",") ? res.split(",")[1] : res);
    };
    reader.onerror = () => reject(new Error("Failed to read file."));
    reader.readAsDataURL(file);
  });
  const uploaded = await apiRequest<{ url: string }>("admin/media/upload", {
    method: "POST",
    body: {
      filename: file.name,
      mimeType: file.type || "application/octet-stream",
      size: file.size,
      base64,
    },
  });
  return uploaded.url;
}

/* ========================================================================== */
/* Partners Manager                                                           */
/* ========================================================================== */

type PartnerRecord = {
  id: number;
  name: string;
  shortName: string;
  role: string;
  category: string;
  description: string | null;
  logoUrl: string | null;
  websiteUrl: string | null;
  contactEmail: string | null;
  displayOrder: number;
  status: "draft" | "published" | "archived";
  updatedAt?: string;
};

export function PartnersManager() {
  const qc = useQueryClient();
  const { data: partners = [], isLoading } = useApiQuery<PartnerRecord[]>(queryKeys.adminPartners, "admin/partners");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [editing, setEditing] = useState<Partial<PartnerRecord> | null>(null);
  const [viewing, setViewing] = useState<PartnerRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PartnerRecord | null>(null);
  const [uploading, setUploading] = useState(false);

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: queryKeys.adminPartners });
    qc.invalidateQueries({ queryKey: queryKeys.publicPartners });
    qc.invalidateQueries({ queryKey: queryKeys.adminOverview });
  };

  const saveMut = useMutation({
    mutationFn: (payload: Partial<PartnerRecord>) =>
      apiRequest<PartnerRecord>("admin/partners", { method: "POST", body: payload }),
    onSuccess: () => {
      invalidate();
      setEditing(null);
      toast.success("Partner saved to database.");
    },
    onError: (err: any) => toast.error(err?.message || "Failed to save partner."),
  });

  const statusMut = useMutation({
    mutationFn: ({ id, status }: { id: number; status: string }) =>
      apiRequest(`admin/partners/${id}/status`, { method: "PATCH", body: { status } }),
    onSuccess: () => {
      invalidate();
      toast.success("Partner status updated.");
    },
    onError: (err: any) => toast.error(err?.message || "Failed to update status."),
  });

  const deleteMut = useMutation({
    mutationFn: (id: number) => apiRequest(`admin/partners/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      invalidate();
      setDeleteTarget(null);
      toast.success("Partner permanently deleted.");
    },
    onError: (err: any) => toast.error(err?.message || "Failed to delete partner."),
  });

  const filtered = useMemo(() => {
    return partners.filter((p) => {
      if (statusFilter !== "all" && p.status !== statusFilter) return false;
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return `${p.name} ${p.shortName} ${p.role} ${p.category}`.toLowerCase().includes(q);
    });
  }, [partners, search, statusFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-extrabold text-[#0b2347]">
            Programme Partners <span className="ml-2 rounded-full bg-[#0098d9]/12 px-3 py-0.5 text-xs font-bold text-[#0284c7]">{partners.length} total</span>
          </h2>
          <p className="mt-1 text-sm text-slate-600">Create, edit, publish, archive, or remove official programme partners.</p>
        </div>
        <button
          type="button"
          onClick={() =>
            setEditing({ name: "", shortName: "", role: "", category: "Institutional Partner", description: "", logoUrl: "", websiteUrl: "", contactEmail: "", displayOrder: partners.length + 1, status: "published" })
          }
          className="button-primary text-xs"
        >
          <Plus className="size-4" /> Add Partner
        </button>
      </div>

      <div className="flex flex-wrap gap-3 rounded-2xl border border-slate-200 bg-white p-4">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 size-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search partners by name, role, category..."
            className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-[#0098d9]"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700"
        >
          <option value="all">All Statuses</option>
          <option value="published">Published</option>
          <option value="draft">Draft</option>
          <option value="archived">Archived</option>
        </select>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-12 text-slate-500">
          <Loader2 className="size-5 animate-spin text-[#38bdf8]" aria-label="Loading" />
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-bold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">Partner</th>
                <th className="px-4 py-3">Role / Category</th>
                <th className="px-4 py-3">Order</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50/60">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-white p-1">
                        {p.logoUrl ? (
                          <PublicImage src={p.logoUrl} alt={p.name} className="h-full w-full object-contain" />
                        ) : (
                          <Handshake className="size-4 text-[#0284c7]" />
                        )}
                      </div>
                      <div>
                        <p className="font-bold text-[#0b2347]">{p.name}</p>
                        <p className="text-xs text-slate-500">{p.shortName}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-800">{p.role}</p>
                    <p className="text-xs text-slate-500">{p.category}</p>
                  </td>
                  <td className="px-4 py-3 tabular-nums text-slate-600">{p.displayOrder}</td>
                  <td className="px-4 py-3"><StatusBadge status={p.status} /></td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1.5">
                      <button type="button" onClick={() => setViewing(p)} title="View details" className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:border-[#0098d9] hover:text-[#0284c7]">
                        <Eye className="size-4" />
                      </button>
                      <button type="button" onClick={() => setEditing(p)} title="Edit" className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:border-[#0098d9] hover:text-[#0284c7]">
                        <Pencil className="size-4" />
                      </button>
                      {p.status !== "published" ? (
                        <button type="button" onClick={() => statusMut.mutate({ id: p.id, status: "published" })} title="Publish" className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700 hover:bg-emerald-100">
                          Publish
                        </button>
                      ) : (
                        <button type="button" onClick={() => statusMut.mutate({ id: p.id, status: "draft" })} title="Unpublish" className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-800 hover:bg-amber-100">
                          Unpublish
                        </button>
                      )}
                      {p.status !== "archived" ? (
                        <button type="button" onClick={() => statusMut.mutate({ id: p.id, status: "archived" })} title="Archive" className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:text-slate-800">
                          <Archive className="size-4" />
                        </button>
                      ) : (
                        <button type="button" onClick={() => statusMut.mutate({ id: p.id, status: "draft" })} title="Restore" className="rounded-lg border border-slate-200 p-1.5 text-sky-600 hover:bg-sky-50">
                          <RefreshCw className="size-4" />
                        </button>
                      )}
                      <button type="button" onClick={() => setDeleteTarget(p)} title="Delete" className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50">
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr><td colSpan={5} className="px-4 py-10 text-center text-slate-500">No partners match your filter.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="font-display text-lg font-extrabold text-[#0b2347]">{editing.id ? "Edit Partner" : "Add Partner"}</h3>
              <button type="button" onClick={() => setEditing(null)} className="rounded-lg p-1 text-slate-400 hover:text-slate-700"><X className="size-5" /></button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                saveMut.mutate(editing);
              }}
              className="mt-4 space-y-4"
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-xs font-bold text-slate-700">
                  Official Name *
                  <input required value={editing.name || ""} onChange={(e) => setEditing({ ...editing, name: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
                </label>
                <label className="block text-xs font-bold text-slate-700">
                  Short Name / Acronym *
                  <input required value={editing.shortName || ""} onChange={(e) => setEditing({ ...editing, shortName: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
                </label>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-xs font-bold text-slate-700">
                  Programme Role *
                  <input required value={editing.role || ""} onChange={(e) => setEditing({ ...editing, role: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
                </label>
                <label className="block text-xs font-bold text-slate-700">
                  Category
                  <input value={editing.category || ""} onChange={(e) => setEditing({ ...editing, category: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
                </label>
              </div>
              <label className="block text-xs font-bold text-slate-700">
                Description
                <textarea rows={3} value={editing.description || ""} onChange={(e) => setEditing({ ...editing, description: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
              </label>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-xs font-bold text-slate-700">
                  Website URL
                  <input value={editing.websiteUrl || ""} onChange={(e) => setEditing({ ...editing, websiteUrl: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
                </label>
                <label className="block text-xs font-bold text-slate-700">
                  Contact Email
                  <input type="email" value={editing.contactEmail || ""} onChange={(e) => setEditing({ ...editing, contactEmail: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
                </label>
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700">
                    Logo URL
                    <input value={editing.logoUrl || ""} onChange={(e) => setEditing({ ...editing, logoUrl: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
                  </label>
                  <label className="mt-2 inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100">
                    <UploadCloud className="size-3.5" /> {uploading ? "Uploading..." : "Upload Logo"}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        setUploading(true);
                        try {
                          const url = await uploadMediaFile(file);
                          setEditing((prev) => (prev ? { ...prev, logoUrl: url } : prev));
                          toast.success("Logo uploaded.");
                        } catch (err: any) {
                          toast.error(err?.message || "Upload failed.");
                        } finally {
                          setUploading(false);
                        }
                      }}
                    />
                  </label>
                </div>
                <label className="block text-xs font-bold text-slate-700">
                  Status
                  <select value={editing.status || "published"} onChange={(e) => setEditing({ ...editing, status: e.target.value as any })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm">
                    <option value="published">Published</option>
                    <option value="draft">Draft</option>
                    <option value="archived">Archived</option>
                  </select>
                </label>
              </div>
              <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
                <button type="button" onClick={() => setEditing(null)} className="button-secondary text-xs">Cancel</button>
                <button type="submit" disabled={saveMut.isPending} className="button-primary text-xs">
                  {saveMut.isPending ? "Saving..." : "Save Partner"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {viewing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-3">
              <div>
                <StatusBadge status={viewing.status} />
                <h3 className="font-display mt-2 text-xl font-extrabold text-[#0b2347]">{viewing.name}</h3>
                <p className="text-xs font-bold text-[#0284c7]">{viewing.shortName} · {viewing.role}</p>
              </div>
              <button type="button" onClick={() => setViewing(null)} className="rounded-lg p-1 text-slate-400 hover:text-slate-700"><X className="size-5" /></button>
            </div>
            <div className="mt-4 space-y-3 text-sm text-slate-700">
              {viewing.description && <p className="leading-relaxed">{viewing.description}</p>}
              {viewing.websiteUrl && (
                <a href={viewing.websiteUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 font-bold text-[#0284c7] hover:underline">
                  {viewing.websiteUrl} <ExternalLink className="size-3.5" />
                </a>
              )}
              {viewing.contactEmail && <p><strong>Contact:</strong> {viewing.contactEmail}</p>}
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Partner"
        description={`Are you sure you want to permanently delete "${deleteTarget?.name}"? You can archive it instead to preserve history.`}
        confirmLabel="Delete Partner"
        tone="danger"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMut.mutate(deleteTarget.id)}
      />
    </div>
  );
}

/* ========================================================================== */
/* Resources Manager                                                          */
/* ========================================================================== */

type ResourceRecord = {
  id: number;
  title: string;
  category: string;
  fileType: string;
  description: string | null;
  fileLabel: string | null;
  fileUrl: string;
  accessLevel: "public" | "residents_only";
  downloadCount: number;
  displayOrder: number;
  status: "draft" | "published" | "archived";
};

export function ResourcesManager() {
  const qc = useQueryClient();
  const { data: items = [], isLoading } = useApiQuery<ResourceRecord[]>(queryKeys.adminResources, "admin/resources");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [editing, setEditing] = useState<Partial<ResourceRecord> | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ResourceRecord | null>(null);
  const [previewItem, setPreviewItem] = useState<AdminPreviewPayload | null>(null);
  const [uploading, setUploading] = useState(false);

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: queryKeys.adminResources });
    qc.invalidateQueries({ queryKey: queryKeys.publicResources });
    qc.invalidateQueries({ queryKey: queryKeys.adminOverview });
  };

  const saveMut = useMutation({
    mutationFn: (payload: Partial<ResourceRecord>) =>
      apiRequest<ResourceRecord>("admin/resources", { method: "POST", body: payload }),
    onSuccess: () => {
      invalidate();
      setEditing(null);
      toast.success("Resource saved.");
    },
    onError: (err: any) => toast.error(err?.message || "Failed to save resource."),
  });

  const statusMut = useMutation({
    mutationFn: ({ id, status }: { id: number; status: string }) =>
      apiRequest(`admin/resources/${id}/status`, { method: "PATCH", body: { status } }),
    onSuccess: () => {
      invalidate();
      toast.success("Resource status updated.");
    },
    onError: (err: any) => toast.error(err?.message || "Status update failed."),
  });

  const deleteMut = useMutation({
    mutationFn: (id: number) => apiRequest(`admin/resources/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      invalidate();
      setDeleteTarget(null);
      toast.success("Resource deleted.");
    },
    onError: (err: any) => toast.error(err?.message || "Failed to delete resource."),
  });

  const filtered = useMemo(() => {
    return items.filter((r) => {
      if (statusFilter !== "all" && r.status !== statusFilter) return false;
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return `${r.title} ${r.category} ${r.fileType} ${r.description || ""}`.toLowerCase().includes(q);
    });
  }, [items, search, statusFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-extrabold text-[#0b2347]">
            Teaching Resources & Guides <span className="ml-2 rounded-full bg-[#0098d9]/12 px-3 py-0.5 text-xs font-bold text-[#0284c7]">{items.length} total</span>
          </h2>
          <p className="mt-1 text-sm text-slate-600">Manage downloadable guides, templates, access permissions, and publications.</p>
        </div>
        <button
          type="button"
          onClick={() =>
            setEditing({ title: "", category: "Lesson plans and teaching materials", fileType: "Guide", description: "", fileLabel: "PDF · classroom guide", fileUrl: "", accessLevel: "public", displayOrder: items.length + 1, status: "published" })
          }
          className="button-primary text-xs"
        >
          <Plus className="size-4" /> Add Resource
        </button>
      </div>

      <div className="flex flex-wrap gap-3 rounded-2xl border border-slate-200 bg-white p-4">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 size-4 text-slate-400" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search resources..." className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-[#0098d9]" />
        </div>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700">
          <option value="all">All Statuses</option>
          <option value="published">Published</option>
          <option value="draft">Draft</option>
          <option value="archived">Archived</option>
        </select>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-12 text-[#38bdf8]" aria-label="Loading"><Loader2 className="size-5 animate-spin" /></div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-bold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">Resource</th>
                <th className="px-4 py-3">Category / Type</th>
                <th className="px-4 py-3">Access</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50/60">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#0098d9]/12 text-[#0284c7]">
                        <BookOpen className="size-4" />
                      </span>
                      <div>
                        <p className="font-bold text-[#0b2347]">{r.title}</p>
                        <p className="text-xs text-slate-500">{r.fileLabel || r.fileUrl}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-800">{r.category}</p>
                    <p className="text-xs text-slate-500">{r.fileType} · {r.downloadCount} downloads</p>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${r.accessLevel === "residents_only" ? "bg-indigo-50 text-indigo-700" : "bg-slate-100 text-slate-700"}`}>
                      {r.accessLevel === "residents_only" ? "Residents Only" : "Public"}
                    </span>
                  </td>
                  <td className="px-4 py-3"><StatusBadge status={r.status} /></td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        title="Preview Public Card"
                        onClick={() =>
                          setPreviewItem({
                            kind: "resource",
                            title: r.title,
                            subtitle: r.fileLabel || r.fileType,
                            badge: r.category,
                            status: r.status,
                            summary: r.description || undefined,
                            meta: [
                              { label: "File Type", value: r.fileType },
                              { label: "Access Level", value: r.accessLevel === "residents_only" ? "Residents Only" : "Public" },
                              { label: "Downloads", value: r.downloadCount },
                              { label: "File URL", value: r.fileUrl },
                            ],
                          })
                        }
                        className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:text-[#0284c7]"
                      >
                        <Eye className="size-4" />
                      </button>
                      <a href={resolveMediaUrl(r.fileUrl) ?? r.fileUrl} target="_blank" rel="noreferrer" title="Open file" className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:text-[#0284c7]">
                        <ExternalLink className="size-4" />
                      </a>
                      <button type="button" onClick={() => setEditing(r)} title="Edit" className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:text-[#0284c7]">
                        <Pencil className="size-4" />
                      </button>
                      {r.status !== "published" ? (
                        <button type="button" onClick={() => statusMut.mutate({ id: r.id, status: "published" })} className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700">Publish</button>
                      ) : (
                        <button type="button" onClick={() => statusMut.mutate({ id: r.id, status: "draft" })} className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-800">Unpublish</button>
                      )}
                      {r.status !== "archived" ? (
                        <button type="button" onClick={() => statusMut.mutate({ id: r.id, status: "archived" })} title="Archive" className="rounded-lg border border-slate-200 p-1.5 text-slate-500"><Archive className="size-4" /></button>
                      ) : (
                        <button type="button" onClick={() => statusMut.mutate({ id: r.id, status: "draft" })} title="Restore" className="rounded-lg border border-slate-200 p-1.5 text-sky-600"><RefreshCw className="size-4" /></button>
                      )}
                      <button type="button" onClick={() => setDeleteTarget(r)} title="Delete" className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50"><Trash2 className="size-4" /></button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr><td colSpan={5} className="px-4 py-10 text-center text-slate-500">No resources match your filter.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="font-display text-lg font-extrabold text-[#0b2347]">{editing.id ? "Edit Resource" : "Add Resource"}</h3>
              <button type="button" onClick={() => setEditing(null)} className="rounded-lg p-1 text-slate-400 hover:text-slate-700"><X className="size-5" /></button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                saveMut.mutate(editing);
              }}
              className="mt-4 space-y-4"
            >
              <label className="block text-xs font-bold text-slate-700">
                Title *
                <input required value={editing.title || ""} onChange={(e) => setEditing({ ...editing, title: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
              </label>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-xs font-bold text-slate-700">
                  Category *
                  <input required value={editing.category || ""} onChange={(e) => setEditing({ ...editing, category: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
                </label>
                <label className="block text-xs font-bold text-slate-700">
                  File Type (Guide, Toolkit, Handbook, Newsletter)
                  <input value={editing.fileType || ""} onChange={(e) => setEditing({ ...editing, fileType: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
                </label>
              </div>
              <label className="block text-xs font-bold text-slate-700">
                Description
                <textarea rows={3} value={editing.description || ""} onChange={(e) => setEditing({ ...editing, description: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
              </label>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-xs font-bold text-slate-700">
                  File URL *
                  <input required value={editing.fileUrl || ""} onChange={(e) => setEditing({ ...editing, fileUrl: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
                </label>
                <label className="block text-xs font-bold text-slate-700">
                  File Label (e.g. PDF · 1.2 MB)
                  <input value={editing.fileLabel || ""} onChange={(e) => setEditing({ ...editing, fileLabel: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
                </label>
              </div>
              <div>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100">
                  <UploadCloud className="size-3.5" /> {uploading ? "Uploading..." : "Upload Document (PDF, DOCX, PPTX, TXT)"}
                  <input
                    type="file"
                    accept=".pdf,.doc,.docx,.ppt,.pptx,.txt"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      setUploading(true);
                      try {
                        const url = await uploadMediaFile(file);
                        setEditing((prev) => (prev ? { ...prev, fileUrl: url, fileLabel: `${file.name.split(".").pop()?.toUpperCase() || "FILE"} · ${(file.size / 1024).toFixed(0)} KB` } : prev));
                        toast.success("Resource file uploaded.");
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
                <label className="block text-xs font-bold text-slate-700">
                  Access Level
                  <select value={editing.accessLevel || "public"} onChange={(e) => setEditing({ ...editing, accessLevel: e.target.value as any })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm">
                    <option value="public">Public (All Visitors)</option>
                    <option value="residents_only">Approved Residents Only</option>
                  </select>
                </label>
                <label className="block text-xs font-bold text-slate-700">
                  Status
                  <select value={editing.status || "published"} onChange={(e) => setEditing({ ...editing, status: e.target.value as any })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm">
                    <option value="published">Published</option>
                    <option value="draft">Draft</option>
                    <option value="archived">Archived</option>
                  </select>
                </label>
              </div>
              <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
                <button type="button" onClick={() => setEditing(null)} className="button-secondary text-xs">Cancel</button>
                <button type="submit" disabled={saveMut.isPending} className="button-primary text-xs">
                  {saveMut.isPending ? "Saving..." : "Save Resource"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <AdminPreviewModal item={previewItem} onClose={() => setPreviewItem(null)} />
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Resource"
        description={`Permanently delete "${deleteTarget?.title}"?`}
        confirmLabel="Delete Resource"
        tone="danger"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMut.mutate(deleteTarget.id)}
      />
    </div>
  );
}

/* ========================================================================== */
/* Impact & Achievements Manager                                              */
/* ========================================================================== */

type ImpactRecord = {
  id: number;
  title: string;
  category: string;
  metricValue: string | null;
  metricLabel: string | null;
  description: string;
  period: string | null;
  sourceNote: string | null;
  imageUrl: string | null;
  displayOrder: number;
  status: "draft" | "published" | "archived";
};

export function ImpactManager() {
  const qc = useQueryClient();
  const { data: items = [], isLoading } = useApiQuery<ImpactRecord[]>(queryKeys.adminImpact, "admin/impact");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [editing, setEditing] = useState<Partial<ImpactRecord> | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ImpactRecord | null>(null);

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: queryKeys.adminImpact });
    qc.invalidateQueries({ queryKey: queryKeys.publicImpact });
    qc.invalidateQueries({ queryKey: queryKeys.adminOverview });
  };

  const saveMut = useMutation({
    mutationFn: (payload: Partial<ImpactRecord>) =>
      apiRequest<ImpactRecord>("admin/impact", { method: "POST", body: payload }),
    onSuccess: () => {
      invalidate();
      setEditing(null);
      toast.success("Impact record saved.");
    },
    onError: (err: any) => toast.error(err?.message || "Failed to save impact record."),
  });

  const statusMut = useMutation({
    mutationFn: ({ id, status }: { id: number; status: string }) =>
      apiRequest(`admin/impact/${id}/status`, { method: "PATCH", body: { status } }),
    onSuccess: () => {
      invalidate();
      toast.success("Impact record status updated.");
    },
    onError: (err: any) => toast.error(err?.message || "Failed to update status."),
  });

  const deleteMut = useMutation({
    mutationFn: (id: number) => apiRequest(`admin/impact/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      invalidate();
      setDeleteTarget(null);
      toast.success("Impact record deleted.");
    },
    onError: (err: any) => toast.error(err?.message || "Failed to delete record."),
  });

  const filtered = useMemo(() => {
    return items.filter((r) => {
      if (statusFilter !== "all" && r.status !== statusFilter) return false;
      if (!search.trim()) return true;
      return `${r.title} ${r.category} ${r.metricValue || ""} ${r.description}`.toLowerCase().includes(search.toLowerCase());
    });
  }, [items, search, statusFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-extrabold text-[#0b2347]">
            Impact & Achievements <span className="ml-2 rounded-full bg-[#0098d9]/12 px-3 py-0.5 text-xs font-bold text-[#0284c7]">{items.length} total</span>
          </h2>
          <p className="mt-1 text-sm text-slate-600">Manage verified statistics, milestones, and documented programme outcomes.</p>
        </div>
        <button
          type="button"
          onClick={() =>
            setEditing({ title: "", category: "Programme Milestone", metricValue: "", metricLabel: "", description: "", period: "2023 – 2024", sourceNote: "", imageUrl: "", displayOrder: items.length + 1, status: "published" })
          }
          className="button-primary text-xs"
        >
          <Plus className="size-4" /> Add Impact Record
        </button>
      </div>

      <div className="flex flex-wrap gap-3 rounded-2xl border border-slate-200 bg-white p-4">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 size-4 text-slate-400" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search impact records..." className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-[#0098d9]" />
        </div>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700">
          <option value="all">All Statuses</option>
          <option value="published">Published</option>
          <option value="draft">Draft</option>
          <option value="archived">Archived</option>
        </select>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-12 text-slate-500"><Loader2 className="mr-2 size-5 animate-spin" /> Loading impact records...</div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((item) => (
            <article key={item.id} className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-50 px-2.5 py-0.5 text-[11px] font-bold text-[#0284c7]">
                    <Award className="size-3.5" /> {item.category}
                  </span>
                  <StatusBadge status={item.status} />
                </div>
                {item.metricValue && (
                  <p className="font-display mt-3 text-2xl font-extrabold text-[#0b2347]">
                    {item.metricValue} <span className="text-sm font-semibold text-slate-500">{item.metricLabel}</span>
                  </p>
                )}
                <h3 className="font-display mt-2 text-base font-extrabold text-[#0b2347]">{item.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{item.description}</p>
                {item.sourceNote && <p className="mt-2 text-xs text-slate-400">Source: {item.sourceNote}</p>}
              </div>
              <div className="mt-4 flex items-center justify-end gap-1.5 border-t border-slate-100 pt-3">
                <button type="button" onClick={() => setEditing(item)} className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-bold text-slate-700 hover:border-[#0098d9]">Edit</button>
                {item.status !== "published" ? (
                  <button type="button" onClick={() => statusMut.mutate({ id: item.id, status: "published" })} className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700">Publish</button>
                ) : (
                  <button type="button" onClick={() => statusMut.mutate({ id: item.id, status: "draft" })} className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-800">Unpublish</button>
                )}
                {item.status !== "archived" ? (
                  <button type="button" onClick={() => statusMut.mutate({ id: item.id, status: "archived" })} title="Archive" className="rounded-lg border border-slate-200 p-1.5 text-slate-500"><Archive className="size-4" /></button>
                ) : (
                  <button type="button" onClick={() => statusMut.mutate({ id: item.id, status: "draft" })} title="Restore" className="rounded-lg border border-slate-200 p-1.5 text-sky-600"><RefreshCw className="size-4" /></button>
                )}
                <button type="button" onClick={() => setDeleteTarget(item)} title="Delete" className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50"><Trash2 className="size-4" /></button>
              </div>
            </article>
          ))}
          {filtered.length === 0 && (
            <div className="md:col-span-2 rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-slate-500">
              <FolderOpen className="mx-auto mb-2 size-8 text-slate-300" /> No impact records found.
            </div>
          )}
        </div>
      )}

      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="font-display text-lg font-extrabold text-[#0b2347]">{editing.id ? "Edit Impact Record" : "Add Impact Record"}</h3>
              <button type="button" onClick={() => setEditing(null)} className="rounded-lg p-1 text-slate-400 hover:text-slate-700"><X className="size-5" /></button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                saveMut.mutate(editing);
              }}
              className="mt-4 space-y-4"
            >
              <label className="block text-xs font-bold text-slate-700">
                Title *
                <input required value={editing.title || ""} onChange={(e) => setEditing({ ...editing, title: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
              </label>
              <div className="grid gap-4 sm:grid-cols-3">
                <label className="block text-xs font-bold text-slate-700">
                  Category
                  <input value={editing.category || ""} onChange={(e) => setEditing({ ...editing, category: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
                </label>
                <label className="block text-xs font-bold text-slate-700">
                  Metric Value (e.g. 100)
                  <input value={editing.metricValue || ""} onChange={(e) => setEditing({ ...editing, metricValue: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
                </label>
                <label className="block text-xs font-bold text-slate-700">
                  Metric Label
                  <input value={editing.metricLabel || ""} onChange={(e) => setEditing({ ...editing, metricLabel: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
                </label>
              </div>
              <label className="block text-xs font-bold text-slate-700">
                Description *
                <textarea required rows={3} value={editing.description || ""} onChange={(e) => setEditing({ ...editing, description: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
              </label>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-xs font-bold text-slate-700">
                  Period / Year
                  <input value={editing.period || ""} onChange={(e) => setEditing({ ...editing, period: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
                </label>
                <label className="block text-xs font-bold text-slate-700">
                  Verification Source
                  <input value={editing.sourceNote || ""} onChange={(e) => setEditing({ ...editing, sourceNote: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
                </label>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-xs font-bold text-slate-700">
                  Image URL
                  <input value={editing.imageUrl || ""} onChange={(e) => setEditing({ ...editing, imageUrl: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
                </label>
                <label className="block text-xs font-bold text-slate-700">
                  Status
                  <select value={editing.status || "published"} onChange={(e) => setEditing({ ...editing, status: e.target.value as any })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm">
                    <option value="published">Published</option>
                    <option value="draft">Draft</option>
                    <option value="archived">Archived</option>
                  </select>
                </label>
              </div>
              <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
                <button type="button" onClick={() => setEditing(null)} className="button-secondary text-xs">Cancel</button>
                <button type="submit" disabled={saveMut.isPending} className="button-primary text-xs">
                  {saveMut.isPending ? "Saving..." : "Save Impact Record"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Impact Record"
        description={`Permanently delete "${deleteTarget?.title}"?`}
        confirmLabel="Delete Record"
        tone="danger"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMut.mutate(deleteTarget.id)}
      />
    </div>
  );
}
