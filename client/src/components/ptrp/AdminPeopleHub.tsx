import { useMemo, useState } from "react";
import {
  Archive,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Link2,
  Loader2,
  Pencil,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Unlink,
  UserPlus,
  X,
} from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { apiRequest, queryKeys, useApiQuery } from "@/lib/api";
import { AdminPreviewModal, type AdminPreviewPayload } from "./AdminPreviewModal";
import { ConfirmDialog } from "./DesignSystem";
import { HoverPreviewImage } from "./HoverPreviewImage";
import { MediaUploadField } from "./MediaUploadField";
import { A4AdminFormWrapper } from "./a4/A4AdminFormWrapper";
import { A4FieldGrid, A4Input, A4Section, A4Select, A4Textarea } from "./a4/A4Fields";

export type LinkableProfileRef = {
  entityType: "resident_teachers" | "coordinators" | "mentors" | "stakeholders";
  entityId: number;
  fullName: string;
  email?: string;
  userId?: number | null;
  accountEmail?: string | null;
  accountRole?: string | null;
  accountStatus?: string | null;
};

/**
 * Independent Login Account Linker Modal.
 * Ensures public profiles remain cleanly separated from portal login permissions unless an administrator
 * explicitly provisions or links an account (and never auto-grants admin rights).
 */
export function AccountLinkModal({
  target,
  onClose,
  onCompleted,
}: {
  target: LinkableProfileRef | null;
  onClose: () => void;
  onCompleted: () => void;
}) {
  const [mode, setMode] = useState<"create_login" | "link_existing">("create_login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"user" | "coordinator" | "mentor" | "editor">("user");
  const [accountStatus, setAccountStatus] = useState<"active" | "inactive">("active");
  const [saving, setSaving] = useState(false);

  if (!target) return null;

  const defaultRole =
    target.entityType === "coordinators"
      ? "coordinator"
      : target.entityType === "mentors"
        ? "mentor"
        : "user";

  const runAction = async (payload: Record<string, unknown>, successMsg: string) => {
    setSaving(true);
    try {
      await apiRequest("admin/people/link-account", {
        method: "POST",
        body: {
          entityType: target.entityType,
          entityId: target.entityId,
          ...payload,
        },
      });
      toast.success(successMsg);
      onCompleted();
      onClose();
    } catch (err: any) {
      toast.error(err?.message || "Account access update failed.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Manage Portal Login Access for ${target.fullName}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-3xl border border-white/30 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-4">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#0284c7]">
              Portal Account & Access Control
            </p>
            <h3 className="font-display text-base font-extrabold text-[#0b2347]">{target.fullName}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200"
          >
            <X className="size-4" />
          </button>
        </header>

        <div className="space-y-4 p-5">
          <div className="flex items-start gap-2.5 rounded-2xl border border-sky-200 bg-sky-50/80 p-3 text-xs text-sky-900">
            <ShieldAlert className="mt-0.5 size-4 shrink-0 text-[#0284c7]" />
            <p>
              Directory profiles do not automatically create administrator logins. Portal permissions are granted
              strictly by explicit selection below (admin/super-admin elevation requires User Roles &amp; Permissions).
            </p>
          </div>

          {target.userId ? (
            <div className="space-y-3 rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-700">
                    Linked Login Account
                  </p>
                  <p className="text-sm font-bold text-[#0b2347]">{target.accountEmail || target.email}</p>
                  <p className="text-xs text-slate-600">
                    Role: <strong>{target.accountRole || "user"}</strong> · Status:{" "}
                    <strong>{target.accountStatus || "active"}</strong>
                  </p>
                </div>
                <CheckCircle2 className="size-6 text-emerald-600" />
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() =>
                    runAction(
                      {
                        mode: "toggle_access",
                        account_status: target.accountStatus === "active" ? "inactive" : "active",
                      },
                      target.accountStatus === "active" ? "Portal login suspended" : "Portal login activated",
                    )
                  }
                  className="button-secondary text-xs"
                >
                  <KeyRound className="size-3.5" />
                  {target.accountStatus === "active" ? "Suspend Access" : "Activate Access"}
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => runAction({ mode: "unlink" }, "Login account unlinked from profile")}
                  className="admin-table-action admin-danger text-xs"
                >
                  <Unlink className="size-3.5" /> Unlink Login
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => setMode("create_login")}
                  className={`rounded-lg py-2 text-xs font-bold transition ${
                    mode === "create_login" ? "bg-white text-[#0b2347] shadow-xs" : "text-slate-600"
                  }`}
                >
                  <UserPlus className="mr-1 inline size-3.5" /> Create Login Account
                </button>
                <button
                  type="button"
                  onClick={() => setMode("link_existing")}
                  className={`rounded-lg py-2 text-xs font-bold transition ${
                    mode === "link_existing" ? "bg-white text-[#0b2347] shadow-xs" : "text-slate-600"
                  }`}
                >
                  <Link2 className="mr-1 inline size-3.5" /> Link Existing Email
                </button>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">Portal Login Email</label>
                  <input
                    type="email"
                    value={email || target.email || ""}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="member@ptrp.rw"
                    className="a4-input mt-0 w-full"
                  />
                </div>

                {mode === "create_login" && (
                  <>
                    <div>
                      <label className="mb-1 block text-xs font-bold text-slate-700">
                        Initial Password (min 8 chars)
                      </label>
                      <input
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="At least 8 characters"
                        className="a4-input mt-0 w-full"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="mb-1 block text-xs font-bold text-slate-700">Non-Admin Role</label>
                        <select
                          value={role === "user" ? defaultRole : role}
                          onChange={(e) => setRole(e.target.value as any)}
                          className="a4-input mt-0 w-full"
                        >
                          <option value="user">Resident / Member</option>
                          <option value="coordinator">Programme Coordinator</option>
                          <option value="mentor">Programme Mentor</option>
                          <option value="editor">Content Editor</option>
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-bold text-slate-700">Initial Status</label>
                        <select
                          value={accountStatus}
                          onChange={(e) => setAccountStatus(e.target.value as any)}
                          className="a4-input mt-0 w-full"
                        >
                          <option value="active">Active</option>
                          <option value="inactive">Inactive</option>
                        </select>
                      </div>
                    </div>
                  </>
                )}

                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={onClose} className="button-secondary text-xs">
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => {
                      const effectiveEmail = (email || target.email || "").trim();
                      if (!effectiveEmail) {
                        toast.error("Please provide an email address.");
                        return;
                      }
                      if (mode === "create_login") {
                        if (password.length < 8) {
                          toast.error("Password must be at least 8 characters.");
                          return;
                        }
                        void runAction(
                          {
                            mode: "create_login",
                            email: effectiveEmail,
                            password,
                            role: role === "user" ? defaultRole : role,
                            account_status: accountStatus,
                          },
                          "Login account created and linked cleanly",
                        );
                      } else {
                        void runAction(
                          { mode: "link_existing", email: effectiveEmail },
                          "Existing portal account linked cleanly",
                        );
                      }
                    }}
                    className="button-primary text-xs"
                  >
                    {saving && <Loader2 className="size-3.5 animate-spin" />}
                    <span>{mode === "create_login" ? "Create & Link Login" : "Link Existing Login"}</span>
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Stakeholders & Institutional Roles Manager                                 */
/* -------------------------------------------------------------------------- */
export function StakeholdersManager() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [showCatManager, setShowCatManager] = useState(false);
  const [previewItem, setPreviewItem] = useState<AdminPreviewPayload | null>(null);
  const [linkTarget, setLinkTarget] = useState<LinkableProfileRef | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);
  const [saving, setSaving] = useState(false);

  const [catForm, setCatForm] = useState({ id: 0, name: "", slug: "", description: "", displayOrder: 0, isVisible: true });
  const [form, setForm] = useState({
    id: 0,
    categoryId: "",
    fullName: "",
    position: "",
    organization: "",
    district: "",
    email: "",
    phone: "",
    appointmentPeriod: "",
    expertise: "",
    achievements: "",
    bio: "",
    photoUrl: "",
    displayOrder: 0,
    publicVisible: true,
    status: "published",
  });

  const categoriesQuery = useApiQuery<any[]>(queryKeys.adminStakeholderCategories, "admin/stakeholder-categories");
  const stakeholdersQuery = useApiQuery<any[]>(queryKeys.adminStakeholders, "admin/stakeholders");

  const categories = categoriesQuery.data ?? [];
  const rows = stakeholdersQuery.data ?? [];

  const filtered = useMemo(() => {
    return rows.filter((r: any) => {
      const q = search.trim().toLowerCase();
      const matchesSearch =
        !q ||
        `${r.fullName} ${r.position ?? ""} ${r.organization ?? ""} ${r.district ?? ""} ${r.categoryName ?? ""}`
          .toLowerCase()
          .includes(q);
      const matchesCat = categoryFilter === "all" || String(r.categoryId) === categoryFilter;
      const matchesStatus = statusFilter === "all" || r.status === statusFilter;
      return matchesSearch && matchesCat && matchesStatus;
    });
  }, [rows, search, categoryFilter, statusFilter]);

  const refreshAll = async () => {
    await queryClient.invalidateQueries({ queryKey: queryKeys.adminStakeholderCategories });
    await queryClient.invalidateQueries({ queryKey: queryKeys.adminStakeholders });
    await queryClient.invalidateQueries({ queryKey: queryKeys.publicStakeholders });
    await queryClient.invalidateQueries({ queryKey: queryKeys.adminDashboardCharts });
  };

  const resetForm = () =>
    setForm({
      id: 0,
      categoryId: "",
      fullName: "",
      position: "",
      organization: "",
      district: "",
      email: "",
      phone: "",
      appointmentPeriod: "",
      expertise: "",
      achievements: "",
      bio: "",
      photoUrl: "",
      displayOrder: 0,
      publicVisible: true,
      status: "published",
    });

  const submitStakeholder = async () => {
    if (!form.fullName.trim()) {
      toast.error("Full name is required.");
      return;
    }
    setSaving(true);
    try {
      await apiRequest("admin/stakeholders", {
        method: "POST",
        body: {
          ...form,
          id: form.id || undefined,
          categoryId: form.categoryId ? Number(form.categoryId) : null,
          displayOrder: Number(form.displayOrder) || 0,
        },
      });
      toast.success(form.id ? "Stakeholder profile updated." : "Stakeholder profile created.");
      resetForm();
      await refreshAll();
    } catch (err: any) {
      toast.error(err?.message || "Failed to save stakeholder.");
    } finally {
      setSaving(false);
    }
  };

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: number; status: string }) =>
      apiRequest(`admin/stakeholders/${id}/status`, { method: "PATCH", body: { status } }),
    onSuccess: async () => {
      await refreshAll();
      toast.success("Stakeholder status updated.");
    },
    onError: (err: any) => toast.error(err?.message || "Status update failed."),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => apiRequest(`admin/stakeholders/${id}`, { method: "DELETE" }),
    onSuccess: async () => {
      setDeleteTarget(null);
      await refreshAll();
      toast.success("Stakeholder removed.");
    },
    onError: (err: any) => toast.error(err?.message || "Delete failed."),
  });

  const saveCategory = async () => {
    if (!catForm.name.trim()) {
      toast.error("Category name is required.");
      return;
    }
    try {
      await apiRequest("admin/stakeholder-categories", {
        method: "POST",
        body: { ...catForm, id: catForm.id || undefined },
      });
      toast.success("Stakeholder category saved.");
      setCatForm({ id: 0, name: "", slug: "", description: "", displayOrder: 0, isVisible: true });
      await refreshAll();
    } catch (err: any) {
      toast.error(err?.message || "Could not save category.");
    }
  };

  return (
    <div className="admin-content">
      <AdminPreviewModal item={previewItem} onClose={() => setPreviewItem(null)} />
      <AccountLinkModal target={linkTarget} onClose={() => setLinkTarget(null)} onCompleted={refreshAll} />
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete stakeholder profile?"
        description={`Remove "${deleteTarget?.fullName}" from the Stakeholder directory?`}
        confirmLabel="Delete Stakeholder"
        tone="danger"
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
        onCancel={() => setDeleteTarget(null)}
      />

      {/* Category Management Toggle */}
      <section className="admin-panel p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="eyebrow text-[#0284c7]">Stakeholder Role Taxonomy</p>
            <h3 className="font-display text-base font-extrabold text-[#0b2347]">
              {categories.length} Stakeholder Categories Configured
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setShowCatManager((v) => !v)}
            className="button-secondary text-xs"
          >
            {showCatManager ? "Hide Categories Editor" : "Manage Categories"}
          </button>
        </div>

        {showCatManager && (
          <div className="mt-4 space-y-4 border-t border-slate-200/70 pt-4">
            <div className="grid gap-3 sm:grid-cols-4">
              <input
                value={catForm.name}
                onChange={(e) => setCatForm({ ...catForm, name: e.target.value })}
                placeholder="Category name (e.g. Headteachers)"
                className="a4-input mt-0"
              />
              <input
                value={catForm.description}
                onChange={(e) => setCatForm({ ...catForm, description: e.target.value })}
                placeholder="Brief role description"
                className="a4-input mt-0 sm:col-span-2"
              />
              <button type="button" onClick={saveCategory} className="button-primary text-xs">
                <Plus className="size-3.5" /> {catForm.id ? "Update Category" : "Add Category"}
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {categories.map((c: any) => (
                <div
                  key={c.id}
                  className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-[#0b2347]"
                >
                  <span>
                    {c.name} ({c.memberCount ?? 0})
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setCatForm({
                        id: c.id,
                        name: c.name,
                        slug: c.slug,
                        description: c.description || "",
                        displayOrder: Number(c.displayOrder) || 0,
                        isVisible: Boolean(c.isVisible),
                      })
                    }
                    className="text-[#0284c7] hover:underline"
                    aria-label={`Edit ${c.name}`}
                  >
                    <Pencil className="size-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      <A4AdminFormWrapper
        formCode="PTRP-ADM-STK"
        formType="admin_stakeholder"
        title={form.id ? `Edit Stakeholder: ${form.fullName}` : "Register Programme Stakeholder / Leader"}
        recordId={form.id || null}
        draftStorageKey="admin_stakeholder"
        onSaveDraftPayload={form}
        onClear={resetForm}
        onSubmit={submitStakeholder}
        submitting={saving}
        submitLabel={form.id ? "Update Stakeholder" : "Save Stakeholder Profile"}
        pdfSections={() => [
          {
            title: "Stakeholder Profile Particulars",
            fields: [
              { label: "Full Name", value: form.fullName },
              { label: "Position / Title", value: form.position },
              { label: "Organization", value: form.organization },
              { label: "District", value: form.district },
              { label: "Email", value: form.email },
              { label: "Appointment Period", value: form.appointmentPeriod },
            ],
            paragraphs: [
              { label: "Biography", text: form.bio },
              { label: "Achievements", text: form.achievements },
            ],
          },
        ]}
      >
        <A4Section number={1} title="Stakeholder Classification & Identity">
          <A4FieldGrid columns={2}>
            <A4Input
              label="Full Name"
              required
              value={form.fullName}
              onChange={(v) => setForm({ ...form, fullName: v })}
              placeholder="Dr. / Mr. / Ms. Full Name"
            />
            <A4Select
              label="Stakeholder Category"
              value={form.categoryId}
              onChange={(v) => setForm({ ...form, categoryId: v })}
              options={[
                { value: "", label: "Select category…" },
                ...categories.map((c: any) => ({ value: String(c.id), label: c.name })),
              ]}
            />
            <A4Input
              label="Role / Position"
              value={form.position}
              onChange={(v) => setForm({ ...form, position: v })}
              placeholder="e.g. Headteacher, District Education Officer"
            />
            <A4Input
              label="Institution / Organization"
              value={form.organization}
              onChange={(v) => setForm({ ...form, organization: v })}
              placeholder="TTC Save / Model School / Partner Org"
            />
            <A4Input
              label="District / Region"
              value={form.district}
              onChange={(v) => setForm({ ...form, district: v })}
              placeholder="e.g. Gicumbi, Gisagara, Kigali"
            />
            <A4Input
              label="Appointment Period"
              value={form.appointmentPeriod}
              onChange={(v) => setForm({ ...form, appointmentPeriod: v })}
              placeholder="e.g. 2023 – Present"
            />
            <A4Input
              label="Email Address"
              value={form.email}
              onChange={(v) => setForm({ ...form, email: v })}
              placeholder="contact@institution.rw"
            />
            <A4Input
              label="Telephone"
              value={form.phone}
              onChange={(v) => setForm({ ...form, phone: v })}
              placeholder="+250 7XX XXX XXX"
            />
            <MediaUploadField
              label="Official Portrait Photo"
              value={form.photoUrl}
              onChange={(v) => setForm({ ...form, photoUrl: v })}
              defaultAltText={form.fullName ? `Portrait of ${form.fullName}` : "PTRP Stakeholder portrait"}
            />
            <A4Input
              label="Areas of Expertise"
              value={form.expertise}
              onChange={(v) => setForm({ ...form, expertise: v })}
              placeholder="Literacy, School Leadership, Inclusive Education"
            />
            <A4Select
              label="Publication Status"
              value={form.status}
              onChange={(v) => setForm({ ...form, status: v })}
              options={[
                { value: "draft", label: "Draft" },
                { value: "pending_review", label: "Pending Review" },
                { value: "approved", label: "Approved" },
                { value: "published", label: "Published" },
                { value: "unpublished", label: "Unpublished" },
                { value: "archived", label: "Archived" },
              ]}
            />
            <A4Textarea
              label="Biography & Mandate"
              value={form.bio}
              onChange={(v) => setForm({ ...form, bio: v })}
              rows={3}
            />
            <A4Textarea
              label="Key PTRP Contributions & Achievements"
              value={form.achievements}
              onChange={(v) => setForm({ ...form, achievements: v })}
              rows={2}
            />
          </A4FieldGrid>
          <label className="mt-2 flex items-center gap-2 text-xs font-semibold text-slate-700">
            <input
              type="checkbox"
              checked={form.publicVisible}
              onChange={(e) => setForm({ ...form, publicVisible: e.target.checked })}
              className="size-4 accent-[#0098d9]"
            />
            Visible on public Programme Team &amp; Stakeholders page when published
          </label>
        </A4Section>
      </A4AdminFormWrapper>

      {/* Stakeholder Directory List */}
      <section className="admin-panel p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="eyebrow text-[#0284c7]">Stakeholder Directory</p>
            <h3 className="font-display text-base font-extrabold text-[#0b2347]">
              {filtered.length} matching stakeholder(s)
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 size-3.5 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, title, org…"
                className="rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-xs"
              />
            </div>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold"
            >
              <option value="all">All Categories</option>
              {categories.map((c: any) => (
                <option key={c.id} value={String(c.id)}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold"
            >
              <option value="all">All Statuses</option>
              <option value="published">Published</option>
              <option value="approved">Approved</option>
              <option value="pending_review">Pending Review</option>
              <option value="draft">Draft</option>
              <option value="unpublished">Unpublished</option>
              <option value="archived">Archived</option>
            </select>
          </div>
        </div>

        {filtered.length === 0 ? (
          <p className="admin-empty">No stakeholder records match this filter yet.</p>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filtered.map((row: any) => (
              <article
                key={row.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white/85 p-4 shadow-xs transition hover:shadow-md"
              >
                <div className="space-y-3">
                  <div className="flex items-start gap-3">
                    {row.photoUrl ? (
                      <div className="w-16 shrink-0">
                        <HoverPreviewImage
                          src={row.photoUrl}
                          alt={row.fullName}
                          aspectClassName="aspect-square"
                          className="h-full w-full rounded-xl object-cover"
                        />
                      </div>
                    ) : (
                      <div className="flex size-16 shrink-0 items-center justify-center rounded-xl bg-sky-100 text-[#0284c7] font-extrabold">
                        {row.fullName?.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <span className="inline-block rounded-full bg-sky-50 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#0284c7]">
                        {row.categoryName || "Stakeholder"}
                      </span>
                      <h4 className="mt-1 truncate text-sm font-extrabold text-[#0b2347]">{row.fullName}</h4>
                      <p className="truncate text-xs font-semibold text-slate-600">
                        {row.position || row.organization || "—"}
                      </p>
                      {row.organization && row.position && (
                        <p className="truncate text-[11px] text-slate-500">{row.organization}</p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span
                      className={`admin-status ${
                        row.status === "published" || row.status === "approved"
                          ? "admin-status-published"
                          : "admin-status-draft"
                      }`}
                    >
                      {row.status}
                    </span>
                    <span className={`admin-status ${row.userId ? "admin-status-info" : "admin-status-draft"}`}>
                      {row.userId ? `Login: ${row.accountRole}` : "Profile only"}
                    </span>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    onClick={() =>
                      setPreviewItem({
                        kind: "profile",
                        title: row.fullName,
                        subtitle: [row.position, row.organization].filter(Boolean).join(" · "),
                        badge: row.categoryName || "PTRP Stakeholder",
                        status: row.status,
                        imageUrl: row.photoUrl,
                        summary: row.bio,
                        body: row.achievements,
                        email: row.email,
                        phone: row.phone,
                        location: row.district,
                        meta: [
                          { label: "Expertise", value: row.expertise },
                          { label: "Appointment", value: row.appointmentPeriod },
                        ],
                      })
                    }
                    className="admin-table-action"
                  >
                    <Eye className="size-3" /> Preview
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setLinkTarget({
                        entityType: "stakeholders",
                        entityId: row.id,
                        fullName: row.fullName,
                        email: row.email,
                        userId: row.userId,
                        accountEmail: row.accountEmail,
                        accountRole: row.accountRole,
                        accountStatus: row.accountStatus,
                      })
                    }
                    className="admin-table-action"
                  >
                    <KeyRound className="size-3" /> Access
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setForm({
                        id: row.id,
                        categoryId: row.categoryId ? String(row.categoryId) : "",
                        fullName: row.fullName,
                        position: row.position ?? "",
                        organization: row.organization ?? "",
                        district: row.district ?? "",
                        email: row.email ?? "",
                        phone: row.phone ?? "",
                        appointmentPeriod: row.appointmentPeriod ?? "",
                        expertise: row.expertise ?? "",
                        achievements: row.achievements ?? "",
                        bio: row.bio ?? "",
                        photoUrl: row.photoUrl ?? "",
                        displayOrder: Number(row.displayOrder) || 0,
                        publicVisible: Boolean(Number(row.publicVisible)),
                        status: row.status || "published",
                      })
                    }
                    className="admin-table-action"
                  >
                    <Pencil className="size-3" /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      statusMutation.mutate({
                        id: row.id,
                        status: row.status === "published" ? "unpublished" : "published",
                      })
                    }
                    className="admin-table-action"
                  >
                    {row.status === "published" ? <EyeOff className="size-3" /> : <CheckCircle2 className="size-3" />}
                    {row.status === "published" ? "Unpublish" : "Publish"}
                  </button>
                  {row.status !== "archived" && (
                    <button
                      type="button"
                      onClick={() => statusMutation.mutate({ id: row.id, status: "archived" })}
                      className="admin-table-action"
                      title="Archive"
                    >
                      <Archive className="size-3" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(row)}
                    className="admin-table-action admin-danger"
                    title="Delete"
                  >
                    <Trash2 className="size-3" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Dedicated Audit Logs Viewer                                                */
/* -------------------------------------------------------------------------- */
export function AuditLogsPanel() {
  const [search, setSearch] = useState("");
  const [entityFilter, setEntityFilter] = useState("all");
  const logsQuery = useApiQuery<any[]>(queryKeys.adminActivityLogs, "admin/activity-logs");
  const rows = logsQuery.data ?? [];

  const entityTypes = useMemo(
    () => Array.from(new Set(rows.map((r: any) => String(r.entityType || "")).filter(Boolean))).sort(),
    [rows],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r: any) => {
      const matchesEntity = entityFilter === "all" || r.entityType === entityFilter;
      const matchesQuery =
        !q ||
        `${r.action} ${r.entityType} ${r.adminName ?? ""} ${r.adminEmail ?? ""} ${JSON.stringify(r.details ?? "")}`
          .toLowerCase()
          .includes(q);
      return matchesEntity && matchesQuery;
    });
  }, [rows, search, entityFilter]);

  return (
    <div className="admin-content">
      <section className="admin-panel p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="eyebrow text-[#0284c7]">Immutable Audit Ledger</p>
            <h3 className="font-display text-base font-extrabold text-[#0b2347]">
              {filtered.length} logged administrator event(s)
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search action, admin, details…"
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs"
            />
            <select
              value={entityFilter}
              onChange={(e) => setEntityFilter(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold"
            >
              <option value="all">All Modules</option>
              {entityTypes.map((et) => (
                <option key={et} value={et}>
                  {et}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Timestamp</th>
                <th>Administrator</th>
                <th>Action</th>
                <th>Module / Record</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="text-center text-xs text-slate-500">
                    No matching audit records found.
                  </td>
                </tr>
              ) : (
                filtered.map((log: any) => (
                  <tr key={log.id}>
                    <td className="whitespace-nowrap text-xs text-slate-600">
                      {log.createdAt ? new Date(log.createdAt).toLocaleString() : "—"}
                    </td>
                    <td>
                      <strong>{log.adminName || "Administrator"}</strong>
                      <span>{log.adminEmail || `#${log.adminId}`}</span>
                    </td>
                    <td>
                      <span className="admin-status admin-status-info">
                        <ShieldCheck className="mr-1 inline size-3" /> {log.action}
                      </span>
                    </td>
                    <td className="text-xs font-semibold text-[#0b2347]">
                      {log.entityType} {log.entityId ? `#${log.entityId}` : ""}
                    </td>
                    <td className="max-w-xs truncate font-mono text-[11px] text-slate-600">
                      {log.details ? (typeof log.details === "string" ? log.details : JSON.stringify(log.details)) : "—"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
