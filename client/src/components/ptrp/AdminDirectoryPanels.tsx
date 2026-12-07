import { useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  KeyRound,
  LayoutGrid,
  List,
  Pencil,
  Plus,
  Search,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { apiRequest } from "@/lib/api";
import { residentTeacherPhotoUrl } from "@/data/ptrp";
import { AdminPreviewModal, type AdminPreviewPayload } from "./AdminPreviewModal";
import { AccountLinkModal, type LinkableProfileRef } from "./AdminPeopleHub";
import { HoverPreviewImage } from "./HoverPreviewImage";
import { ConfirmDialog } from "./DesignSystem";
import { MediaUploadField } from "./MediaUploadField";
import { PublicImage } from "./PublicImage";
import { A4AdminFormWrapper } from "./a4/A4AdminFormWrapper";
import { A4FieldGrid, A4Input, A4Section, A4Select, A4Textarea } from "./a4/A4Fields";

export function NotificationsPanel({ notifications, onRead, onReadAll, marking, markingRead }: any) {
  const unreadCount = notifications.filter((n: any) => !n.readAt).length;
  return (
    <div className="admin-content">
      <section className="admin-panel">
        <div className="admin-panel-heading">
          <div>
            <p className="eyebrow text-[#0284c7]">System Alerts</p>
            <h3>Admin Notifications ({notifications.length})</h3>
          </div>
          {notifications.length > 0 && (
            <button
              type="button"
              className="button-secondary text-xs"
              onClick={onReadAll}
              disabled={marking || markingRead || unreadCount === 0}
            >
              {marking ? "Marking…" : `Mark all read (${unreadCount})`}
            </button>
          )}
        </div>
        {notifications.length === 0 ? (
          <p className="admin-muted py-8 text-center">
            No notifications yet. Registration and publishing events appear here automatically.
          </p>
        ) : (
          <div className="mt-4 grid gap-3">
            {notifications.map((n: any) => (
              <div
                key={n.id}
                className={`flex flex-col justify-between gap-3 rounded-xl border p-4 sm:flex-row sm:items-start ${
                  n.readAt ? "border-slate-200/80 bg-white" : "border-sky-200 bg-sky-50/50"
                }`}
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <strong className="text-sm font-bold text-[#0b2347]">{n.title}</strong>
                    {!n.readAt && <span className="admin-status admin-status-info">Unread</span>}
                  </div>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{n.message}</p>
                  <small className="mt-2 block text-[0.68rem] font-bold uppercase tracking-wider text-slate-400">
                    {n.type}
                    {n.createdAt ? ` · ${new Date(n.createdAt).toLocaleString()}` : ""}
                  </small>
                </div>
                {!n.readAt && (
                  <button
                    type="button"
                    className="admin-table-action shrink-0"
                    onClick={() => onRead(n.id)}
                    disabled={markingRead}
                  >
                    <CheckCircle2 className="size-3.5" /> Mark read
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export function AnalyticsPanel({ analytics }: any) {
  const topPages = Array.isArray(analytics?.topPages) ? analytics.topPages : [];
  const maxViews = Math.max(1, ...topPages.map((p: any) => Number(p.views) || 0));

  return (
    <div className="admin-content">
      <div className="admin-stats">
        <div className="admin-stat">
          <span>Total Recorded Views</span>
          <strong>{analytics?.totalViews ?? 0}</strong>
        </div>
        <div className="admin-stat">
          <span>Views · Last 7 Days</span>
          <strong>{analytics?.viewsLast7Days ?? 0}</strong>
        </div>
        <div className="admin-stat">
          <span>Tracked Routes</span>
          <strong>{analytics?.trackedPaths ?? 0}</strong>
        </div>
      </div>

      <section className="admin-panel">
        <div className="admin-panel-heading">
          <div>
            <p className="eyebrow text-[#0284c7]">Traffic Distribution</p>
            <h3>Top Visited Pages</h3>
          </div>
        </div>
        {topPages.length === 0 ? (
          <p className="admin-muted py-8 text-center">No page views recorded yet.</p>
        ) : (
          <div className="mt-4 grid gap-3">
            {topPages.map((p: any) => {
              const pct = Math.max(4, Math.round(((Number(p.views) || 0) / maxViews) * 100));
              return (
                <div key={p.path} className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <span className="font-mono text-xs font-bold text-[#0b2347]">{p.path}</span>
                    <strong className="tabular-nums font-display text-sm font-extrabold text-[#0284c7]">
                      {p.views} views
                    </strong>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200/80">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#0098d9] to-[#14b8a6]"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

export function NavigationManager({ rows, onSave, onDelete, saving }: any) {
  const [form, setForm] = useState({
    id: 0,
    label: "",
    href: "",
    parentId: "",
    sortOrder: 0,
    isVisible: true,
    status: "published",
  });
  const [search, setSearch] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);

  const filtered = rows.filter((row: any) =>
    `${row.label} ${row.href}`.toLowerCase().includes(search.trim().toLowerCase()),
  );
  const edit = (row: any) =>
    setForm({
      id: row.id,
      label: row.label,
      href: row.href,
      parentId: row.parentId ? String(row.parentId) : "",
      sortOrder: Number(row.sortOrder) || 0,
      isVisible: Boolean(Number(row.isVisible)),
      status: row.status,
    });

  const submit = () => {
    if (!form.label.trim() || !form.href.trim()) {
      toast.error("Enter a navigation label and destination.");
      return;
    }
    onSave({
      ...form,
      id: form.id || undefined,
      parentId: form.parentId ? Number(form.parentId) : null,
      sortOrder: Number(form.sortOrder) || 0,
    });
    setForm({ id: 0, label: "", href: "", parentId: "", sortOrder: 0, isVisible: true, status: "published" });
  };

  return (
    <div className="admin-content">
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete navigation item?"
        description={`Remove "${deleteTarget?.label}" and any nested child links from custom navigation?`}
        confirmLabel="Delete Item"
        onConfirm={() => {
          if (deleteTarget) onDelete(deleteTarget.id);
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />

      <A4AdminFormWrapper
        formCode="PTRP-ADM-NAV"
        formType="admin_navigation"
        title={form.id ? `Edit Navigation Item: ${form.label}` : "Add Custom Navigation Item"}
        recordId={form.id || null}
        draftStorageKey="admin_navigation"
        onSaveDraftPayload={form}
        onClear={() =>
          setForm({ id: 0, label: "", href: "", parentId: "", sortOrder: 0, isVisible: true, status: "published" })
        }
        onSubmit={submit}
        submitting={saving}
        submitLabel={form.id ? "Update Menu Item" : "Add Menu Item"}
        pdfSections={() => [
          {
            title: "Navigation Link Configuration",
            fields: [
              { label: "Menu Label", value: form.label },
              { label: "Destination", value: form.href },
              { label: "Order", value: String(form.sortOrder) },
              { label: "Visibility", value: form.isVisible ? "Visible" : "Hidden" },
              { label: "Status", value: form.status },
            ],
          },
        ]}
      >
        <A4Section number={1} title="Menu Item Details">
          <A4FieldGrid columns={2}>
            <A4Input
              label="Menu Label"
              required
              value={form.label}
              onChange={(v) => setForm({ ...form, label: v })}
              placeholder="About the Programme"
              maxLength={120}
            />
            <A4Input
              label="Link Destination"
              required
              value={form.href}
              onChange={(v) => setForm({ ...form, href: v })}
              placeholder="/about or https://example.org"
              maxLength={500}
            />
            <A4Select
              label="Dropdown Parent"
              value={form.parentId}
              onChange={(v) => setForm({ ...form, parentId: v })}
              placeholder="Top-level link"
              options={rows
                .filter((row: any) => !row.parentId && row.id !== form.id)
                .map((row: any) => ({ value: String(row.id), label: row.label }))}
            />
            <A4Input
              label="Display Order"
              type="number"
              value={String(form.sortOrder)}
              onChange={(v) => setForm({ ...form, sortOrder: Number(v) || 0 })}
            />
            <A4Select
              label="Visibility"
              value={form.isVisible ? "yes" : "no"}
              onChange={(v) => setForm({ ...form, isVisible: v === "yes" })}
              options={[
                { value: "yes", label: "Visible" },
                { value: "no", label: "Hidden" },
              ]}
            />
            <A4Select
              label="Publication Status"
              value={form.status}
              onChange={(v) => setForm({ ...form, status: v })}
              options={[
                { value: "published", label: "Published" },
                { value: "draft", label: "Draft" },
              ]}
            />
          </A4FieldGrid>
        </A4Section>
      </A4AdminFormWrapper>

      <section className="admin-panel">
        <div className="admin-panel-heading">
          <div>
            <p className="eyebrow text-[#0284c7]">Navigation Links</p>
            <h3>{rows.length} configured item(s)</h3>
          </div>
          <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2">
            <Search className="size-4 text-slate-400" />
            <input
              className="w-48 bg-transparent text-xs outline-none sm:w-64"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search labels or URLs…"
            />
          </label>
        </div>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Label</th>
                <th>Destination</th>
                <th>Parent</th>
                <th>Order</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {filtered.map((row: any) => (
                <tr key={row.id}>
                  <td>
                    <strong>{row.label}</strong>
                  </td>
                  <td className="font-mono text-xs">{row.href}</td>
                  <td>{rows.find((item: any) => item.id === Number(row.parentId))?.label ?? "—"}</td>
                  <td className="tabular-nums">{row.sortOrder}</td>
                  <td>
                    <span
                      className={`admin-status ${
                        row.status === "published" && Number(row.isVisible)
                          ? "admin-status-published"
                          : "admin-status-draft"
                      }`}
                    >
                      {row.status}
                      {!Number(row.isVisible) ? " · hidden" : ""}
                    </span>
                  </td>
                  <td className="admin-row-actions">
                    <div className="inline-flex gap-1.5">
                      <button type="button" className="admin-table-action" onClick={() => edit(row)}>
                        <Pencil className="size-3.5" /> Edit
                      </button>
                      <button
                        type="button"
                        className="admin-table-action admin-danger"
                        onClick={() => setDeleteTarget(row)}
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {!filtered.length && (
                <tr>
                  <td colSpan={6} className="admin-empty">
                    No custom navigation items found. Default bundled links remain active until published items exist.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export function WebsiteSettingsManager({ rows, onSave, onDelete, saving }: any) {
  const [settingKey, setSettingKey] = useState("");
  const [settingValue, setSettingValue] = useState("");
  const [search, setSearch] = useState("");
  const [deleteKey, setDeleteKey] = useState<string | null>(null);

  const examples = [
    ["siteName", "PTR Alumni Network"],
    ["tagline", "Inspire, Educate and Empower."],
    ["logoUrl", "/ptrp-logo.svg"],
    ["contactEmail", "info@ptr.rw"],
    ["contactPhone", ""],
    ["contactAddress", ""],
    ["footerText", ""],
    ["primaryColor", "#0b2347"],
    ["accentColor", "#0098d9"],
    ["metaTitle", ""],
    ["metaDescription", ""],
    ["social.facebook", ""],
    ["social.instagram", ""],
    ["social.youtube", ""],
    ["social.linkedin", ""],
  ];

  const filtered = rows.filter((row: any) =>
    `${row.settingKey} ${row.settingValue}`.toLowerCase().includes(search.trim().toLowerCase()),
  );
  const submit = () => {
    if (!/^[a-z][a-z0-9._-]{0,99}$/.test(settingKey) || !settingValue.trim()) {
      toast.error("Enter a valid setting key and non-empty value.");
      return;
    }
    onSave({ settingKey, settingValue });
    setSettingKey("");
    setSettingValue("");
  };

  return (
    <div className="admin-content">
      <ConfirmDialog
        open={Boolean(deleteKey)}
        title="Delete website setting?"
        description={`Remove "${deleteKey}"? The public website will revert to its bundled default value.`}
        confirmLabel="Delete Setting"
        onConfirm={() => {
          if (deleteKey) onDelete(deleteKey);
          setDeleteKey(null);
        }}
        onCancel={() => setDeleteKey(null)}
      />

      <A4AdminFormWrapper
        formCode="PTRP-ADM-SET"
        formType="admin_settings"
        title={settingKey ? `Configure Setting: ${settingKey}` : "Website Identity & Configuration Setting"}
        draftStorageKey="admin_settings"
        onSaveDraftPayload={{ settingKey, settingValue }}
        onClear={() => {
          setSettingKey("");
          setSettingValue("");
        }}
        onSubmit={submit}
        submitting={saving}
        submitLabel="Save Setting"
        pdfSections={() => [
          {
            title: "Website Configuration Entry",
            fields: [
              { label: "Setting Key", value: settingKey },
              { label: "Setting Value", value: settingValue, fullWidth: true },
            ],
          },
        ]}
      >
        <A4Section number={1} title="Quick Keys & Setting Entry">
          <p className="text-xs text-slate-500">
            Public keys customize brand titles, colours, social URLs, and contact metadata. Never store passwords or API secrets here.
          </p>
          <div className="no-print flex flex-wrap gap-1.5">
            {examples
              .filter(([key]) => !rows.some((row: any) => row.settingKey === key))
              .map(([key, value]) => (
                <button
                  key={key}
                  type="button"
                  className="admin-table-action rounded-full px-3 py-1"
                  onClick={() => {
                    setSettingKey(key);
                    setSettingValue(value);
                  }}
                >
                  + {key}
                </button>
              ))}
          </div>
          <A4FieldGrid columns={1}>
            <A4Input
              label="Setting Key"
              required
              value={settingKey}
              onChange={setSettingKey}
              placeholder="contactEmail"
              maxLength={100}
            />
            <A4Textarea
              label="Setting Value"
              required
              value={settingValue}
              onChange={setSettingValue}
              rows={2}
              maxLength={50000}
            />
          </A4FieldGrid>
        </A4Section>
      </A4AdminFormWrapper>

      <section className="admin-panel">
        <div className="admin-panel-heading">
          <div>
            <p className="eyebrow text-[#0284c7]">Stored Configuration</p>
            <h3>{rows.length} active setting(s)</h3>
          </div>
          <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2">
            <Search className="size-4 text-slate-400" />
            <input
              className="w-48 bg-transparent text-xs outline-none sm:w-64"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Filter settings…"
            />
          </label>
        </div>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Key</th>
                <th>Value</th>
                <th>Updated</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {filtered.map((row: any) => (
                <tr key={row.settingKey}>
                  <td>
                    <strong className="font-mono text-xs">{row.settingKey}</strong>
                  </td>
                  <td className="max-w-[380px] truncate">{row.settingValue}</td>
                  <td>{row.updatedAt ? new Date(row.updatedAt).toLocaleDateString() : "—"}</td>
                  <td className="admin-row-actions">
                    <div className="inline-flex gap-1.5">
                      <button
                        type="button"
                        className="admin-table-action"
                        onClick={() => {
                          setSettingKey(row.settingKey);
                          setSettingValue(row.settingValue);
                        }}
                      >
                        <Pencil className="size-3.5" /> Edit
                      </button>
                      <button
                        type="button"
                        className="admin-table-action admin-danger"
                        onClick={() => setDeleteKey(row.settingKey)}
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {!filtered.length && (
                <tr>
                  <td colSpan={4} className="admin-empty">
                    No website settings match. Choose a recommended key above to customize.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export function SchoolsManager({ rows, onDelete, onRefresh }: any) {
  const [form, setForm] = useState({
    id: 0,
    name: "",
    district: "",
    description: "",
    imageUrl: "",
    latitude: "",
    longitude: "",
    status: "published",
  });
  const [search, setSearch] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);

  const filtered = useMemo(
    () => rows.filter((r: any) => `${r.name} ${r.district}`.toLowerCase().includes(search.toLowerCase())),
    [rows, search],
  );

  const submit = async () => {
    if (!form.name.trim() || !form.district.trim()) {
      toast.error("School name and district are required.");
      return;
    }
    setSaving(true);
    try {
      await apiRequest("admin/schools", {
        method: "POST",
        body: {
          ...form,
          id: form.id || undefined,
          latitude: form.latitude || null,
          longitude: form.longitude || null,
        },
      });
      toast.success("Model school saved");
      setForm({
        id: 0,
        name: "",
        district: "",
        description: "",
        imageUrl: "",
        latitude: "",
        longitude: "",
        status: "published",
      });
      onRefresh();
    } catch (error: any) {
      toast.error(error.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="admin-content">
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete model school?"
        description={`Permanently delete "${deleteTarget?.name}" from the database?`}
        confirmLabel="Delete School"
        onConfirm={() => {
          if (deleteTarget) onDelete(deleteTarget.id);
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />

      <A4AdminFormWrapper
        formCode="PTRP-ADM-SCH"
        formType="admin_school"
        title={form.id ? `Model School Record: ${form.name}` : "Add Model School Record"}
        recordId={form.id || null}
        draftStorageKey="admin_school"
        onSaveDraftPayload={form}
        onClear={() =>
          setForm({ id: 0, name: "", district: "", description: "", imageUrl: "", latitude: "", longitude: "", status: "published" })
        }
        onSubmit={submit}
        submitting={saving}
        submitLabel="Save School"
        pdfSections={() => [
          {
            title: "Model School Information",
            fields: [
              { label: "School Name", value: form.name },
              { label: "District", value: form.district },
              { label: "Status", value: form.status },
              { label: "Coordinates", value: [form.latitude, form.longitude].filter(Boolean).join(", ") },
              { label: "Image URL", value: form.imageUrl, fullWidth: true },
            ],
            paragraphs: [{ label: "Description", text: form.description }],
          },
        ]}
      >
        <A4Section number={1} title="Model School Particulars">
          <A4FieldGrid columns={2}>
            <A4Input label="School Name" required value={form.name} onChange={(v) => setForm({ ...form, name: v })} placeholder="GS Matimba" />
            <A4Input label="District" required value={form.district} onChange={(v) => setForm({ ...form, district: v })} placeholder="Nyagatare" />
            <A4Textarea label="Description" value={form.description} onChange={(v) => setForm({ ...form, description: v })} rows={2} />
            <A4Select
              label="Status"
              value={form.status}
              onChange={(v) => setForm({ ...form, status: v })}
              options={[
                { value: "published", label: "Published" },
                { value: "draft", label: "Draft" },
              ]}
            />
            <MediaUploadField
              label="School Photo"
              value={form.imageUrl}
              onChange={(v) => setForm({ ...form, imageUrl: v })}
              placeholder="/uploads/… or image URL"
              defaultAltText={form.name ? `${form.name} model school` : "PTRP model school photo"}
              hint="Upload new photo or pick from Media Library"
            />
            <A4Input label="Latitude" value={form.latitude} onChange={(v) => setForm({ ...form, latitude: v })} placeholder="-1.9403" />
            <A4Input label="Longitude" value={form.longitude} onChange={(v) => setForm({ ...form, longitude: v })} placeholder="29.8739" />
          </A4FieldGrid>
        </A4Section>
      </A4AdminFormWrapper>

      <section className="admin-panel">
        <div className="admin-panel-heading">
          <div>
            <p className="eyebrow text-[#0284c7]">Demonstration Network</p>
            <h3>{filtered.length} school record(s)</h3>
          </div>
          <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2">
            <Search className="size-4 text-slate-400" />
            <input
              className="w-48 bg-transparent text-xs outline-none sm:w-64"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search schools or districts…"
            />
          </label>
        </div>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>School Name</th>
                <th>District</th>
                <th>Coordinates</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {filtered.length ? (
                filtered.map((row: any) => (
                  <tr key={row.id}>
                    <td>
                      <strong>{row.name}</strong>
                    </td>
                    <td>{row.district}</td>
                    <td className="tabular-nums text-xs">
                      {row.latitude && row.longitude ? `${row.latitude}, ${row.longitude}` : "Fallback map pin"}
                    </td>
                    <td>
                      <span
                        className={`admin-status ${
                          row.status === "published" ? "admin-status-published" : "admin-status-draft"
                        }`}
                      >
                        {row.status}
                      </span>
                    </td>
                    <td className="admin-row-actions">
                      <div className="inline-flex gap-1.5">
                        <button
                          type="button"
                          className="admin-table-action"
                          onClick={() =>
                            setForm({
                              id: row.id,
                              name: row.name,
                              district: row.district,
                              description: row.description ?? "",
                              imageUrl: row.imageUrl ?? "",
                              latitude: row.latitude ?? "",
                              longitude: row.longitude ?? "",
                              status: row.status,
                            })
                          }
                        >
                          <Pencil className="size-3.5" /> Edit
                        </button>
                        <button
                          type="button"
                          className="admin-table-action admin-danger"
                          onClick={() => setDeleteTarget(row)}
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} className="admin-empty">
                    No custom school records in database. Public map uses bundled 17-school list until records are added.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export function TeachersManager({ rows, schools, onDelete, onRefresh }: any) {
  const [form, setForm] = useState({
    id: 0,
    fullName: "",
    email: "",
    phone: "",
    schoolId: "",
    bio: "",
    photoUrl: "",
    status: "pending",
  });
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);

  const submit = async () => {
    if (!form.fullName.trim()) {
      toast.error("Full name is required.");
      return;
    }
    setSaving(true);
    try {
      await apiRequest("admin/teachers", {
        method: "POST",
        body: { ...form, id: form.id || undefined, schoolId: form.schoolId || null },
      });
      toast.success("Teacher record saved");
      setForm({ id: 0, fullName: "", email: "", phone: "", schoolId: "", bio: "", photoUrl: "", status: "pending" });
      onRefresh();
    } catch (error: any) {
      toast.error(error.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="admin-content">
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete teacher application?"
        description={`Remove "${deleteTarget?.fullName}" from teacher applications?`}
        confirmLabel="Delete Record"
        onConfirm={() => {
          if (deleteTarget) onDelete(deleteTarget.id);
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />

      <A4AdminFormWrapper
        formCode="PTRP-ADM-TCH"
        formType="admin_teacher"
        title={form.id ? `Edit Teacher Record: ${form.fullName}` : "Add Teacher Application Record"}
        recordId={form.id || null}
        draftStorageKey="admin_teacher"
        onSaveDraftPayload={form}
        onClear={() => setForm({ id: 0, fullName: "", email: "", phone: "", schoolId: "", bio: "", photoUrl: "", status: "pending" })}
        onSubmit={submit}
        submitting={saving}
        submitLabel="Save Teacher"
        pdfSections={() => [
          {
            title: "Teacher Application Record",
            fields: [
              { label: "Full Name", value: form.fullName },
              { label: "Email", value: form.email },
              { label: "Phone", value: form.phone },
              { label: "Status", value: form.status },
              { label: "Photo URL", value: form.photoUrl, fullWidth: true },
            ],
            paragraphs: [{ label: "Biography", text: form.bio }],
          },
        ]}
      >
        <A4Section number={1} title="Teacher Application Information">
          <A4FieldGrid columns={2}>
            <A4Input label="Full Name" required value={form.fullName} onChange={(v) => setForm({ ...form, fullName: v })} />
            <A4Input label="Email" value={form.email} onChange={(v) => setForm({ ...form, email: v })} />
            <A4Input label="Phone" value={form.phone} onChange={(v) => setForm({ ...form, phone: v })} />
            <A4Select
              label="Assigned School"
              value={String(form.schoolId)}
              onChange={(v) => setForm({ ...form, schoolId: v })}
              placeholder="None selected"
              options={schools.map((s: any) => ({ value: String(s.id), label: s.name }))}
            />
            <A4Select
              label="Status"
              value={form.status}
              onChange={(v) => setForm({ ...form, status: v })}
              options={[
                { value: "pending", label: "Pending" },
                { value: "approved", label: "Approved" },
                { value: "inactive", label: "Inactive" },
              ]}
            />
            <MediaUploadField
              label="Applicant Photo"
              value={form.photoUrl}
              onChange={(v) => setForm({ ...form, photoUrl: v })}
              placeholder="/uploads/… or photo URL"
              defaultAltText={form.fullName ? `Portrait of ${form.fullName}` : "Teacher application portrait"}
            />
            <A4Textarea label="Biography" value={form.bio} onChange={(v) => setForm({ ...form, bio: v })} rows={3} />
          </A4FieldGrid>
        </A4Section>
      </A4AdminFormWrapper>

      <section className="admin-panel">
        <div className="admin-panel-heading">
          <div>
            <p className="eyebrow text-[#0284c7]">Records</p>
            <h3>{rows.length} teacher application(s)</h3>
          </div>
        </div>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>School</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.length ? (
                rows.map((row: any) => (
                  <tr key={row.id}>
                    <td>
                      <strong>{row.fullName}</strong>
                      <span>{row.email || "No email"}</span>
                    </td>
                    <td>{row.schoolName || "—"}</td>
                    <td>
                      <span
                        className={`admin-status ${
                          row.status === "approved" ? "admin-status-published" : "admin-status-draft"
                        }`}
                      >
                        {row.status}
                      </span>
                    </td>
                    <td className="admin-row-actions">
                      <div className="inline-flex gap-1.5">
                        <button
                          type="button"
                          className="admin-table-action"
                          onClick={() =>
                            setForm({
                              id: row.id,
                              fullName: row.fullName,
                              email: row.email ?? "",
                              phone: row.phone ?? "",
                              schoolId: row.schoolId ?? "",
                              bio: row.bio ?? "",
                              photoUrl: row.photoUrl ?? "",
                              status: row.status,
                            })
                          }
                        >
                          <Pencil className="size-3.5" /> Edit
                        </button>
                        <button
                          type="button"
                          className="admin-table-action admin-danger"
                          onClick={() => setDeleteTarget(row)}
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={4} className="admin-empty">
                    No standalone teacher applications yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export function AlumniManager({ rows, schools, onDelete, onRefresh }: any) {
  const [form, setForm] = useState({
    id: 0,
    fullName: "",
    email: "",
    phone: "",
    graduationYear: "",
    schoolId: "",
    bio: "",
    status: "pending",
  });
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);

  const submit = async () => {
    if (!form.fullName.trim()) {
      toast.error("Full name is required.");
      return;
    }
    setSaving(true);
    try {
      await apiRequest("admin/alumni", {
        method: "POST",
        body: {
          ...form,
          id: form.id || undefined,
          graduationYear: form.graduationYear ? Number(form.graduationYear) : null,
          schoolId: form.schoolId || null,
        },
      });
      toast.success("Alumni profile saved");
      setForm({
        id: 0,
        fullName: "",
        email: "",
        phone: "",
        graduationYear: "",
        schoolId: "",
        bio: "",
        status: "pending",
      });
      onRefresh();
    } catch (error: any) {
      toast.error(error.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="admin-content">
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete alumni record?"
        description={`Remove "${deleteTarget?.fullName}" from standalone alumni records?`}
        confirmLabel="Delete Alumni"
        onConfirm={() => {
          if (deleteTarget) onDelete(deleteTarget.id);
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />

      <A4AdminFormWrapper
        formCode="PTRP-ADM-ALM"
        formType="admin_alumni"
        title={form.id ? `Edit Alumni Profile: ${form.fullName}` : "Add Alumni Profile"}
        recordId={form.id || null}
        draftStorageKey="admin_alumni"
        onSaveDraftPayload={form}
        onClear={() =>
          setForm({ id: 0, fullName: "", email: "", phone: "", graduationYear: "", schoolId: "", bio: "", status: "pending" })
        }
        onSubmit={submit}
        submitting={saving}
        submitLabel="Save Alumni"
        pdfSections={() => [
          {
            title: "Alumni Directory Profile",
            fields: [
              { label: "Full Name", value: form.fullName },
              { label: "Email", value: form.email },
              { label: "Phone", value: form.phone },
              { label: "Graduation Year", value: String(form.graduationYear) },
              { label: "Status", value: form.status },
            ],
            paragraphs: [{ label: "Short Biography", text: form.bio }],
          },
        ]}
      >
        <A4Section number={1} title="Alumni Profile Particulars">
          <A4FieldGrid columns={2}>
            <A4Input label="Full Name" required value={form.fullName} onChange={(v) => setForm({ ...form, fullName: v })} />
            <A4Input label="Email" value={form.email} onChange={(v) => setForm({ ...form, email: v })} />
            <A4Input label="Phone" value={form.phone} onChange={(v) => setForm({ ...form, phone: v })} />
            <A4Input label="Graduation Year" value={String(form.graduationYear)} onChange={(v) => setForm({ ...form, graduationYear: v })} placeholder="2024" />
            <A4Select
              label="School"
              value={String(form.schoolId)}
              onChange={(v) => setForm({ ...form, schoolId: v })}
              placeholder="— None selected"
              options={schools.map((s: any) => ({ value: String(s.id), label: s.name }))}
            />
            <A4Select
              label="Status"
              value={form.status}
              onChange={(v) => setForm({ ...form, status: v })}
              options={[
                { value: "pending", label: "Pending" },
                { value: "approved", label: "Approved" },
                { value: "rejected", label: "Rejected" },
              ]}
            />
            <A4Textarea label="Short Bio" value={form.bio} onChange={(v) => setForm({ ...form, bio: v })} rows={3} />
          </A4FieldGrid>
        </A4Section>
      </A4AdminFormWrapper>

      <section className="admin-panel">
        <div className="admin-panel-heading">
          <div>
            <p className="eyebrow text-[#0284c7]">Standalone Alumni Records</p>
            <h3>{rows.length} record(s)</h3>
          </div>
        </div>
        <p className="admin-muted mt-3">
          Resident teachers flagged as PTRP Alumni Network members are managed in Resident Teachers so both directories remain synchronized.
        </p>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Graduation</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.length ? (
                rows.map((row: any) => (
                  <tr key={row.id}>
                    <td>
                      <strong>{row.fullName}</strong>
                      <span>{row.email || "No email"}</span>
                    </td>
                    <td className="tabular-nums">{row.graduationYear || "—"}</td>
                    <td>
                      <span
                        className={`admin-status ${
                          row.status === "approved"
                            ? "admin-status-published"
                            : row.status === "rejected"
                              ? "admin-status-danger"
                              : "admin-status-draft"
                        }`}
                      >
                        {row.status}
                      </span>
                    </td>
                    <td className="admin-row-actions">
                      <div className="inline-flex gap-1.5">
                        <button
                          type="button"
                          className="admin-table-action"
                          onClick={() =>
                            setForm({
                              id: row.id,
                              fullName: row.fullName,
                              email: row.email ?? "",
                              phone: row.phone ?? "",
                              graduationYear: row.graduationYear ?? "",
                              schoolId: row.schoolId ?? "",
                              bio: row.bio ?? "",
                              status: row.status,
                            })
                          }
                        >
                          <Pencil className="size-3.5" /> Edit
                        </button>
                        <button
                          type="button"
                          className="admin-table-action admin-danger"
                          onClick={() => setDeleteTarget(row)}
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={4} className="admin-empty">
                    No standalone alumni records yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export function NewsManager({ rows, onDelete, onRefresh }: any) {
  const [form, setForm] = useState({
    id: 0,
    slug: "",
    title: "",
    category: "Announcements",
    excerpt: "",
    body: "",
    imageUrl: "",
    status: "draft",
  });
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);
  const [previewItem, setPreviewItem] = useState<AdminPreviewPayload | null>(null);

  const submit = async () => {
    if (!form.title.trim() || !form.slug.trim()) {
      toast.error("Article title and slug are required.");
      return;
    }
    setSaving(true);
    try {
      await apiRequest("admin/news", { method: "POST", body: { ...form, id: form.id || undefined } });
      toast.success("News article saved");
      setForm({
        id: 0,
        slug: "",
        title: "",
        category: "Announcements",
        excerpt: "",
        body: "",
        imageUrl: "",
        status: "draft",
      });
      onRefresh();
    } catch (error: any) {
      toast.error(error.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="admin-content">
      <AdminPreviewModal item={previewItem} onClose={() => setPreviewItem(null)} />
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete news article?"
        description={`Permanently delete "${deleteTarget?.title}"?`}
        confirmLabel="Delete Article"
        onConfirm={() => {
          if (deleteTarget) onDelete(deleteTarget.id);
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />

      <A4AdminFormWrapper
        formCode="PTRP-ADM-NWS"
        formType="admin_news"
        title={form.id ? `Edit Article: ${form.title}` : "Official News & Activity Publication Form"}
        recordId={form.id || null}
        draftStorageKey="admin_news"
        onSaveDraftPayload={form}
        onClear={() =>
          setForm({ id: 0, slug: "", title: "", category: "Announcements", excerpt: "", body: "", imageUrl: "", status: "draft" })
        }
        onSubmit={submit}
        submitting={saving}
        submitLabel={form.status === "published" ? "Publish Article" : "Save Draft"}
        pdfSections={() => [
          {
            title: "Article Metadata",
            fields: [
              { label: "Headline", value: form.title, fullWidth: true },
              { label: "Slug", value: form.slug },
              { label: "Category", value: form.category },
              { label: "Publication Status", value: form.status },
              { label: "Featured Image URL", value: form.imageUrl },
            ],
            paragraphs: [
              { label: "Excerpt", text: form.excerpt },
              { label: "Article Body", text: form.body },
            ],
          },
        ]}
      >
        <A4Section number={1} title="Article Header & Media">
          <A4FieldGrid columns={2}>
            <A4Input
              label="Article Title"
              required
              value={form.title}
              onChange={(title) =>
                setForm((cur) => ({
                  ...cur,
                  title,
                  slug: cur.id ? cur.slug : title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
                }))
              }
            />
            <A4Input label="URL Slug" required value={form.slug} onChange={(v) => setForm({ ...form, slug: v })} />
            <A4Select
              label="Category"
              value={form.category}
              onChange={(v) => setForm({ ...form, category: v })}
              options={["Announcements", "Events", "Training", "Success Stories", "Videos"].map((c) => ({ value: c, label: c }))}
            />
            <A4Select
              label="Publication Status"
              value={form.status}
              onChange={(v) => setForm({ ...form, status: v })}
              options={[
                { value: "draft", label: "Draft" },
                { value: "published", label: "Published" },
              ]}
            />
            <MediaUploadField
              label="Featured Article Image"
              value={form.imageUrl}
              onChange={(v) => setForm({ ...form, imageUrl: v })}
              placeholder="/uploads/… or image URL"
              defaultAltText={form.title ? `${form.title} cover image` : "PTRP news article image"}
              hint="Upload directly to Media Library or reuse existing media"
            />
          </A4FieldGrid>
        </A4Section>
        <A4Section number={2} title="Editorial Content">
          <A4FieldGrid columns={1}>
            <A4Textarea label="Excerpt" value={form.excerpt} onChange={(v) => setForm({ ...form, excerpt: v })} rows={2} />
            <A4Textarea label="Article Body" required value={form.body} onChange={(v) => setForm({ ...form, body: v })} rows={6} />
          </A4FieldGrid>
        </A4Section>
      </A4AdminFormWrapper>

      <section className="admin-panel">
        <div className="admin-panel-heading">
          <div>
            <p className="eyebrow text-[#0284c7]">Articles Archive</p>
            <h3>{rows.length} article(s)</h3>
          </div>
        </div>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Title</th>
                <th>Category</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.length ? (
                rows.map((row: any) => (
                  <tr key={row.id}>
                    <td>
                      <strong>{row.title}</strong>
                      <span>/{row.slug}</span>
                    </td>
                    <td>{row.category}</td>
                    <td>
                      <span
                        className={`admin-status ${
                          row.status === "published" ? "admin-status-published" : "admin-status-draft"
                        }`}
                      >
                        {row.status}
                      </span>
                    </td>
                    <td className="admin-row-actions">
                      <div className="inline-flex gap-1.5">
                        <button
                          type="button"
                          className="admin-table-action"
                          onClick={() =>
                            setPreviewItem({
                              kind: "news",
                              title: row.title,
                              subtitle: `/${row.slug}`,
                              badge: row.category || "Announcements",
                              status: row.status,
                              imageUrl: row.imageUrl || undefined,
                              summary: row.excerpt || undefined,
                              body: row.body || undefined,
                            })
                          }
                        >
                          <Eye className="size-3.5" /> Preview
                        </button>
                        <button
                          type="button"
                          className="admin-table-action"
                          onClick={() =>
                            setForm({
                              id: row.id,
                              slug: row.slug,
                              title: row.title,
                              category: row.category,
                              excerpt: row.excerpt ?? "",
                              body: row.body,
                              imageUrl: row.imageUrl ?? "",
                              status: row.status,
                            })
                          }
                        >
                          <Pencil className="size-3.5" /> Edit
                        </button>
                        <button
                          type="button"
                          className="admin-table-action admin-danger"
                          onClick={() => setDeleteTarget(row)}
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={4} className="admin-empty">
                    No database articles yet. Bundled PTRP news posts display until published articles are added.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export function GalleryManager({ rows, onDelete, onRefresh }: any) {
  const [form, setForm] = useState({
    id: 0,
    title: "",
    caption: "",
    url: "",
    mediaType: "image",
    category: "",
    status: "approved",
  });
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);

  const submit = async () => {
    if (!form.title.trim() || !form.url.trim()) {
      toast.error("Title and media URL are required.");
      return;
    }
    setSaving(true);
    try {
      await apiRequest("admin/gallery", { method: "POST", body: { ...form, id: form.id || undefined } });
      toast.success("Gallery item saved");
      setForm({ id: 0, title: "", caption: "", url: "", mediaType: "image", category: "", status: "approved" });
      onRefresh();
    } catch (error: any) {
      toast.error(error.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="admin-content">
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete gallery item?"
        description={`Remove "${deleteTarget?.title}" from the gallery?`}
        confirmLabel="Delete Item"
        onConfirm={() => {
          if (deleteTarget) onDelete(deleteTarget.id);
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />

      <A4AdminFormWrapper
        formCode="PTRP-ADM-GAL"
        formType="admin_gallery"
        title={form.id ? `Edit Gallery Item: ${form.title}` : "Add Gallery Media Item"}
        recordId={form.id || null}
        draftStorageKey="admin_gallery"
        onSaveDraftPayload={form}
        onClear={() => setForm({ id: 0, title: "", caption: "", url: "", mediaType: "image", category: "", status: "approved" })}
        onSubmit={submit}
        submitting={saving}
        submitLabel="Save Gallery Item"
        pdfSections={() => [
          {
            title: "Gallery Item Record",
            fields: [
              { label: "Title", value: form.title },
              { label: "Media URL", value: form.url },
              { label: "Media Type", value: form.mediaType },
              { label: "Album / Category", value: form.category },
              { label: "Approval Status", value: form.status },
            ],
            paragraphs: [{ label: "Caption & Attribution", text: form.caption }],
          },
        ]}
      >
        <A4Section number={1} title="Gallery Media Details">
          <A4FieldGrid columns={2}>
            <A4Input label="Title" required value={form.title} onChange={(v) => setForm({ ...form, title: v })} />
            <A4Select
              label="Media Type"
              value={form.mediaType}
              onChange={(v) => setForm({ ...form, mediaType: v })}
              options={[
                { value: "image", label: "Image" },
                { value: "video", label: "Video" },
              ]}
            />
            <A4Input label="Album / Category" value={form.category} onChange={(v) => setForm({ ...form, category: v })} />
            <A4Select
              label="Approval Status"
              value={form.status}
              onChange={(v) => setForm({ ...form, status: v })}
              options={[
                { value: "pending", label: "Pending" },
                { value: "approved", label: "Approved" },
                { value: "archived", label: "Archived" },
              ]}
            />
            <MediaUploadField
              label="Gallery Media URL"
              value={form.url}
              onChange={(v) => setForm({ ...form, url: v })}
              placeholder="/uploads/… or https://…"
              defaultAltText={form.title || "PTRP gallery media"}
              hint="Upload an image to Media Library, pick an existing asset, or paste a video link"
            />
            <A4Textarea label="Caption & Attribution" value={form.caption} onChange={(v) => setForm({ ...form, caption: v })} rows={2} />
          </A4FieldGrid>
        </A4Section>
      </A4AdminFormWrapper>

      <section className="admin-panel">
        <div className="admin-panel-heading">
          <div>
            <p className="eyebrow text-[#0284c7]">Published &amp; Pending Media</p>
            <h3>{rows.length} gallery record(s)</h3>
          </div>
        </div>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Item</th>
                <th>Type</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.length ? (
                rows.map((row: any) => (
                  <tr key={row.id}>
                    <td>
                      <strong>{row.title}</strong>
                      <span className="max-w-xs truncate">{row.url}</span>
                    </td>
                    <td>{row.mediaType}</td>
                    <td>
                      <span
                        className={`admin-status ${
                          row.status === "approved" ? "admin-status-published" : "admin-status-draft"
                        }`}
                      >
                        {row.status}
                      </span>
                    </td>
                    <td className="admin-row-actions">
                      <div className="inline-flex gap-1.5">
                        <button
                          type="button"
                          className="admin-table-action"
                          onClick={() =>
                            setForm({
                              id: row.id,
                              title: row.title,
                              caption: row.caption ?? "",
                              url: row.url,
                              mediaType: row.mediaType,
                              category: row.category ?? "",
                              status: row.status,
                            })
                          }
                        >
                          <Pencil className="size-3.5" /> Edit
                        </button>
                        <button
                          type="button"
                          className="admin-table-action admin-danger"
                          onClick={() => setDeleteTarget(row)}
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={4} className="admin-empty">
                    No custom gallery records yet. Bundled PTRP photographs remain active on the public Gallery page.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export function PracticesManager({ rows, onDelete, onRefresh }: any) {
  const [form, setForm] = useState({
    id: 0,
    title: "",
    category: "Teaching practice",
    summary: "",
    body: "",
    documentUrl: "",
    imageUrl: "",
    status: "draft",
  });
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);

  const submit = async () => {
    if (!form.title.trim()) {
      toast.error("Practice title is required.");
      return;
    }
    setSaving(true);
    try {
      await apiRequest("admin/best-practices", { method: "POST", body: { ...form, id: form.id || undefined } });
      toast.success("Best practice saved");
      setForm({
        id: 0,
        title: "",
        category: "Teaching practice",
        summary: "",
        body: "",
        documentUrl: "",
        imageUrl: "",
        status: "draft",
      });
      onRefresh();
    } catch (error: any) {
      toast.error(error.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="admin-content">
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete best practice?"
        description={`Remove "${deleteTarget?.title}" from best practices?`}
        confirmLabel="Delete Practice"
        onConfirm={() => {
          if (deleteTarget) onDelete(deleteTarget.id);
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />

      <A4AdminFormWrapper
        formCode="PTRP-ADM-PRC"
        formType="admin_practice"
        title={form.id ? `Edit Best Practice: ${form.title}` : "Publish Classroom Best Practice"}
        recordId={form.id || null}
        draftStorageKey="admin_practice"
        onSaveDraftPayload={form}
        onClear={() =>
          setForm({ id: 0, title: "", category: "Teaching practice", summary: "", body: "", documentUrl: "", imageUrl: "", status: "draft" })
        }
        onSubmit={submit}
        submitting={saving}
        submitLabel="Save Best Practice"
        pdfSections={() => [
          {
            title: "Classroom Resource Details",
            fields: [
              { label: "Title", value: form.title },
              { label: "Category", value: form.category },
              { label: "Status", value: form.status },
              { label: "Document URL", value: form.documentUrl },
              { label: "Image URL", value: form.imageUrl, fullWidth: true },
            ],
            paragraphs: [
              { label: "Summary", text: form.summary },
              { label: "Detailed Guidance", text: form.body },
            ],
          },
        ]}
      >
        <A4Section number={1} title="Classroom Resource Specification">
          <A4FieldGrid columns={2}>
            <A4Input label="Title" required value={form.title} onChange={(v) => setForm({ ...form, title: v })} />
            <A4Input label="Category" value={form.category} onChange={(v) => setForm({ ...form, category: v })} />
            <A4Input label="Document URL" value={form.documentUrl} onChange={(v) => setForm({ ...form, documentUrl: v })} />
            <A4Select
              label="Status"
              value={form.status}
              onChange={(v) => setForm({ ...form, status: v })}
              options={[
                { value: "draft", label: "Draft" },
                { value: "published", label: "Published" },
              ]}
            />
            <MediaUploadField
              label="Practice Visual Image"
              value={form.imageUrl}
              onChange={(v) => setForm({ ...form, imageUrl: v })}
              placeholder="/uploads/… or image URL"
              defaultAltText={form.title || "PTRP classroom practice visual"}
            />
            <A4Textarea label="Summary" value={form.summary} onChange={(v) => setForm({ ...form, summary: v })} rows={2} />
            <A4Textarea label="Detailed Guidance" required value={form.body} onChange={(v) => setForm({ ...form, body: v })} rows={5} />
          </A4FieldGrid>
        </A4Section>
      </A4AdminFormWrapper>

      <section className="admin-panel">
        <div className="admin-panel-heading">
          <div>
            <p className="eyebrow text-[#0284c7]">Published &amp; Draft Practices</p>
            <h3>{rows.length} record(s)</h3>
          </div>
        </div>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Title</th>
                <th>Category</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.length ? (
                rows.map((row: any) => (
                  <tr key={row.id}>
                    <td>
                      <strong>{row.title}</strong>
                    </td>
                    <td>{row.category}</td>
                    <td>
                      <span
                        className={`admin-status ${
                          row.status === "published" ? "admin-status-published" : "admin-status-draft"
                        }`}
                      >
                        {row.status}
                      </span>
                    </td>
                    <td className="admin-row-actions">
                      <div className="inline-flex gap-1.5">
                        <button
                          type="button"
                          className="admin-table-action"
                          onClick={() =>
                            setForm({
                              id: row.id,
                              title: row.title,
                              category: row.category,
                              summary: row.summary ?? "",
                              body: row.body,
                              documentUrl: row.documentUrl ?? "",
                              imageUrl: row.imageUrl ?? "",
                              status: row.status,
                            })
                          }
                        >
                          <Pencil className="size-3.5" /> Edit
                        </button>
                        <button
                          type="button"
                          className="admin-table-action admin-danger"
                          onClick={() => setDeleteTarget(row)}
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={4} className="admin-empty">
                    No best practices recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export function TeamManager({
  rows,
  role,
  onDelete,
  onRefresh,
}: {
  rows: any[];
  role: "coordinator" | "mentor";
  onDelete: (id: number) => void;
  onRefresh: () => void;
}) {
  const [form, setForm] = useState(() => ({
    id: 0,
    fullName: "",
    position: role === "coordinator" ? "Programme Coordinator" : "School Mentor",
    organization: role === "coordinator" ? "TTC De La Salle Byumba" : "De La Salle",
    district: "",
    schoolName: "",
    email: "",
    phone: "",
    photoUrl: "",
    bio: "",
    responsibilities: "",
    expertise: "",
    achievements: "",
    appointmentPeriod: "",
    displayOrder: 0,
    isVisible: true,
    status: role === "coordinator" ? "published" : "draft",
  }));
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);
  const [previewItem, setPreviewItem] = useState<AdminPreviewPayload | null>(null);
  const [linkTarget, setLinkTarget] = useState<LinkableProfileRef | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [viewMode, setViewMode] = useState<"table" | "cards">("table");
  const [page, setPage] = useState(1);
  const teamPageSize = 12;
  const organizations = role === "coordinator" ? ["TTC De La Salle Byumba", "TTC Save", "SAVE", "PTRP Secretariat"] : ["De La Salle", "TTC Save", "SAVE", "Model School"];

  const uploadPhoto = async (file: File) => {
    if (!file.type.startsWith("image/")) {
      toast.error("Choose an image file for the profile photo.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error("Profile photos are limited to 10 MB.");
      return;
    }

    setUploadingPhoto(true);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
        reader.onerror = () => reject(reader.error ?? new Error("Could not read the selected image."));
        reader.readAsDataURL(file);
      });
      const uploaded = await apiRequest<{ url: string }>("admin/media/upload", {
        method: "POST",
        body: {
          filename: file.name,
          mimeType: file.type,
          size: file.size,
          base64,
          altText: form.fullName ? `Portrait of ${form.fullName}` : "Program team profile photo",
        },
      });
      setForm((current) => ({ ...current, photoUrl: uploaded.url }));
      toast.success("Profile photo uploaded. Save the profile to apply it.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Profile photo upload failed.");
    } finally {
      setUploadingPhoto(false);
      if (photoInputRef.current) photoInputRef.current.value = "";
    }
  };

  const submit = async () => {
    if (!form.fullName.trim()) {
      toast.error("Enter a name before saving this profile.");
      return;
    }
    setSaving(true);
    try {
      await apiRequest(role === "coordinator" ? "admin/coordinators" : "admin/mentors", {
        method: "POST",
        body: {
          ...form,
          id: form.id || undefined,
          displayOrder: form.displayOrder ? Number(form.displayOrder) : 0,
          isVisible: form.isVisible,
          status: form.status,
        },
      });
      toast.success(`${role.charAt(0).toUpperCase() + role.slice(1)} saved`);
      setForm({
        id: 0,
        fullName: "",
        position: role === "coordinator" ? "Programme Coordinator" : "School Mentor",
        organization: role === "coordinator" ? "TTC De La Salle Byumba" : "De La Salle",
        district: "",
        schoolName: "",
        email: "",
        phone: "",
        photoUrl: "",
        bio: "",
        responsibilities: "",
        expertise: "",
        achievements: "",
        appointmentPeriod: "",
        displayOrder: 0,
        isVisible: true,
        status: role === "coordinator" ? "published" : "draft",
      });
      onRefresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : `Could not save this ${role} profile.`);
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (row: any, nextStatus: string) => {
    try {
      await apiRequest(`${role === "coordinator" ? "admin/coordinators" : "admin/mentors"}/${row.id}/status`, {
        method: "PATCH",
        body: { status: nextStatus },
      });
      toast.success(`Profile marked as ${nextStatus}`);
      onRefresh();
    } catch (err: any) {
      toast.error(err?.message || "Failed to update status.");
    }
  };

  const filteredRows = rows.filter((row: any) => {
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      `${row.fullName} ${row.organization ?? ""} ${row.district ?? ""} ${row.schoolName ?? ""}`
        .toLowerCase()
        .includes(q);
    const matchesStatus = statusFilter === "all" || row.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const totalTeamPages = Math.max(1, Math.ceil(filteredRows.length / teamPageSize));
  const safeTeamPage = Math.min(page, totalTeamPages);
  const pagedTeamRows = filteredRows.slice((safeTeamPage - 1) * teamPageSize, safeTeamPage * teamPageSize);

  return (
    <div className="admin-content">
      <AdminPreviewModal item={previewItem} onClose={() => setPreviewItem(null)} />
      <AccountLinkModal
        target={linkTarget}
        onClose={() => setLinkTarget(null)}
        onCompleted={onRefresh}
      />
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Delete ${role} profile?`}
        description={`Remove "${deleteTarget?.fullName}" from ${role}s?`}
        confirmLabel="Delete Profile"
        onConfirm={() => {
          if (deleteTarget) onDelete(deleteTarget.id);
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />

      <A4AdminFormWrapper
        formCode={role === "coordinator" ? "PTRP-ADM-CRD" : "PTRP-ADM-MNT"}
        formType={`admin_${role}`}
        title={form.id ? `Edit ${role}: ${form.fullName}` : `Add ${role === "coordinator" ? "Coordinator" : "Mentor"} Profile`}
        recordId={form.id || null}
        draftStorageKey={`admin_${role}`}
        onSaveDraftPayload={form}
        onClear={() =>
          setForm({
            id: 0,
            fullName: "",
            position: role === "coordinator" ? "Programme Coordinator" : "School Mentor",
            organization: role === "coordinator" ? "TTC De La Salle Byumba" : "De La Salle",
            district: "",
            schoolName: "",
            email: "",
            phone: "",
            photoUrl: "",
            bio: "",
            responsibilities: "",
            expertise: "",
            achievements: "",
            appointmentPeriod: "",
            displayOrder: 0,
            isVisible: true,
            status: role === "coordinator" ? "published" : "draft",
          })
        }
        onSubmit={submit}
        submitting={saving || uploadingPhoto}
        submitLabel={`Save ${role}`}
        pdfSections={() => [
          {
            title: "Programme Team Profile",
            fields: [
              { label: "Full Name", value: form.fullName },
              { label: "Role Title", value: role === "coordinator" ? "Coordinator of PTRP" : "Program Mentor" },
              { label: "Organization", value: form.organization },
              { label: "Email", value: form.email },
              { label: "Phone", value: form.phone },
              { label: "Status", value: form.status },
            ],
            paragraphs: [
              { label: "Biography", text: form.bio },
              { label: "Responsibilities", text: form.responsibilities },
            ],
          },
        ]}
      >
        <A4Section number={1} title={role === "coordinator" ? "Coordinator Details, Team & Area" : "Personal & Institutional Particulars"}>
          <A4FieldGrid columns={2}>
            <A4Input
              label={role === "coordinator" ? "Names of the Coordinator" : "Full Name"}
              required
              value={form.fullName}
              onChange={(v) => setForm({ ...form, fullName: v })}
              placeholder={role === "coordinator" ? "Enter coordinator full name(s)" : "Full name"}
            />
            <A4Input label="Position / Title" value={form.position} onChange={(v) => setForm({ ...form, position: v })} placeholder={role === "coordinator" ? "Coordinator of PTRP" : "Program Mentor"} />
            {role === "coordinator" ? (
              <A4Input
                label="Coordination Team"
                value={form.organization}
                onChange={(v) => setForm({ ...form, organization: v })}
                placeholder="e.g. PTRP Secretariat, TTC Save Team, TTC Byumba Team"
              />
            ) : (
              <A4Select
                label="Organization / TTC"
                value={form.organization}
                onChange={(v) => setForm({ ...form, organization: v })}
                options={organizations.map((org) => ({ value: org, label: org }))}
              />
            )}
            <A4Input
              label={role === "coordinator" ? "Coordination Area / District" : "District"}
              value={form.district}
              onChange={(v) => setForm({ ...form, district: v })}
              placeholder={role === "coordinator" ? "e.g. Gicumbi, Gisagara, National" : "e.g. Gicumbi, Gisagara"}
            />
            <A4Input label="Assigned Model School" value={form.schoolName} onChange={(v) => setForm({ ...form, schoolName: v })} placeholder="Optional model school name" />
            <A4Input label="Appointment Period" value={form.appointmentPeriod} onChange={(v) => setForm({ ...form, appointmentPeriod: v })} placeholder="e.g. 2023 – Present" />
            <A4Input label="Email Address" value={form.email} onChange={(v) => setForm({ ...form, email: v })} placeholder="name@domain.rw" />
            <A4Input label="Phone Number" value={form.phone} onChange={(v) => setForm({ ...form, phone: v })} placeholder="+250 7XX XXX XXX" />
            <MediaUploadField
              label={role === "coordinator" ? "Coordinator Image" : "Profile Photo URL"}
              value={form.photoUrl}
              onChange={(v) => setForm({ ...form, photoUrl: v })}
              placeholder="/uploads/… or Image URL"
              defaultAltText={form.fullName ? `Portrait of ${form.fullName}` : "Program team profile photo"}
              hint="Choose from Media Library or upload directly below"
            />
            <div className="sm:col-span-2 flex flex-wrap items-center gap-4">
              <label className="no-print upload-drop flex-1">
                <UploadCloud className="size-6 text-[#0284c7]" />
                <strong>{uploadingPhoto ? "Uploading image…" : role === "coordinator" ? "Upload coordinator image" : "Upload profile photo"}</strong>
                <small>JPG, PNG, GIF or WebP · Up to 10 MB</small>
                <input
                  ref={photoInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/gif,image/webp"
                  disabled={uploadingPhoto}
                  onChange={(event) => event.target.files?.[0] && uploadPhoto(event.target.files[0])}
                />
              </label>
              {form.photoUrl && (
                <PublicImage
                  src={form.photoUrl}
                  alt={`Profile photo preview for ${form.fullName || "team member"}`}
                  className="size-16 rounded-xl border border-slate-200 object-cover"
                />
              )}
            </div>
            <A4Textarea label="Biography" value={form.bio} onChange={(v) => setForm({ ...form, bio: v })} rows={3} />
            <A4Textarea label="Responsibilities" value={form.responsibilities} onChange={(v) => setForm({ ...form, responsibilities: v })} rows={2} />
            <A4Input label="Areas of Expertise" value={form.expertise} onChange={(v) => setForm({ ...form, expertise: v })} placeholder="Mentoring, Literacy, Pedagogy" />
            <A4Textarea label="Key Achievements" value={form.achievements} onChange={(v) => setForm({ ...form, achievements: v })} rows={2} />
            <A4Input
              label="Display Order"
              type="number"
              value={String(form.displayOrder)}
              onChange={(v) => setForm({ ...form, displayOrder: Number(v) || 0 })}
            />
            <A4Select
              label="Workflow Status"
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
          </A4FieldGrid>
          <label className="mt-1 flex items-center gap-2.5 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={form.isVisible}
              onChange={(e) => setForm({ ...form, isVisible: e.target.checked })}
              className="size-4 accent-[#0098d9]"
            />
            <span>Visible on public Program Team directory when published</span>
          </label>
        </A4Section>
      </A4AdminFormWrapper>

      <section className="admin-panel">
        <div className="admin-panel-heading">
          <div>
            <p className="eyebrow text-[#0284c7]">
              {role === "coordinator" ? "Programme Coordinators" : "Programme Mentors"}
            </p>
            <h3>{filteredRows.length} matching record(s)</h3>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 size-3.5 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, org, district…"
                className="rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-xs"
              />
            </div>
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
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5">
              <button
                type="button"
                onClick={() => setViewMode("table")}
                className={`inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-bold ${viewMode === "table" ? "bg-white text-[#0284c7] shadow-xs" : "text-slate-600"}`}
                aria-label="Table view"
              >
                <List className="size-3.5" /> Table
              </button>
              <button
                type="button"
                onClick={() => setViewMode("cards")}
                className={`inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-bold ${viewMode === "cards" ? "bg-white text-[#0284c7] shadow-xs" : "text-slate-600"}`}
                aria-label="Cards view"
              >
                <LayoutGrid className="size-3.5" /> Cards
              </button>
            </div>
          </div>
        </div>
        {viewMode === "cards" ? (
          <div className="grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-3">
            {pagedTeamRows.length ? (
              pagedTeamRows.map((row: any) => (
                <article key={row.id} className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md">
                  <div>
                    {row.photoUrl ? (
                      <HoverPreviewImage
                        src={row.photoUrl}
                        alt={`Portrait of ${row.fullName}`}
                        aspectClassName="aspect-[16/10]"
                        objectPosition="center 20%"
                      />
                    ) : (
                      <div className="flex aspect-[16/10] items-center justify-center rounded-xl bg-gradient-to-br from-[#0b2347] to-[#0284c7] text-lg font-extrabold text-sky-200">
                        {String(row.fullName || "PT").slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div className="mt-3 flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h4 className="truncate font-display text-base font-extrabold text-[#0b2347]">{row.fullName}</h4>
                        <p className="truncate text-xs font-semibold text-[#0284c7]">
                          {row.position || (role === "coordinator" ? "Programme Coordinator" : "Program Mentor")}
                        </p>
                        <p className="truncate text-[11px] text-slate-500">{row.organization}{row.schoolName ? ` · ${row.schoolName}` : ""}</p>
                      </div>
                      <span className={`admin-status ${row.status === "published" || row.status === "approved" ? "admin-status-published" : "admin-status-draft"}`}>
                        {row.status}
                      </span>
                    </div>
                    {row.bio && <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-600">{row.bio}</p>}
                  </div>
                  <div className="mt-3 flex flex-wrap gap-1.5 border-t border-slate-100 pt-3">
                    <button
                      type="button"
                      className="admin-table-action"
                      onClick={() =>
                        setPreviewItem({
                          kind: "profile",
                          title: row.fullName,
                          subtitle: [row.position, row.organization].filter(Boolean).join(" · "),
                          badge: role === "coordinator" ? "Coordinator of PTRP" : "Program Mentor",
                          status: row.status,
                          imageUrl: row.photoUrl,
                          summary: row.bio,
                          body: row.responsibilities || row.achievements,
                          email: row.email,
                          phone: row.phone,
                          location: row.district,
                        })
                      }
                    >
                      <Eye className="size-3.5" /> Preview
                    </button>
                    <button
                      type="button"
                      className="admin-table-action"
                      onClick={() =>
                        setForm({
                          id: row.id,
                          fullName: row.fullName,
                          position: row.position ?? "",
                          organization: row.organization,
                          district: row.district ?? "",
                          schoolName: row.schoolName ?? "",
                          email: row.email ?? "",
                          phone: row.phone ?? "",
                          photoUrl: row.photoUrl ?? "",
                          bio: row.bio ?? "",
                          responsibilities: row.responsibilities ?? "",
                          expertise: row.expertise ?? "",
                          achievements: row.achievements ?? "",
                          appointmentPeriod: row.appointmentPeriod ?? "",
                          displayOrder: Number(row.displayOrder) || 0,
                          isVisible: Boolean(Number(row.isVisible)),
                          status: row.status,
                        })
                      }
                    >
                      <Pencil className="size-3.5" /> Edit
                    </button>
                    <button
                      type="button"
                      className="admin-table-action"
                      onClick={() => toggleStatus(row, row.status === "published" ? "unpublished" : "published")}
                    >
                      {row.status === "published" ? "Unpublish" : "Publish"}
                    </button>
                  </div>
                </article>
              ))
            ) : (
              <p className="admin-empty sm:col-span-2 lg:col-span-3">No {role} records match this filter.</p>
            )}
          </div>
        ) : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Name &amp; Position</th>
                <th>Organization</th>
                <th>Portal Access</th>
                <th>Status</th>
                <th>Visible</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {pagedTeamRows.length ? (
                pagedTeamRows.map((row: any) => (
                  <tr key={row.id}>
                    <td>
                      <div className="flex items-center gap-2.5">
                        {row.photoUrl ? (
                          <PublicImage src={row.photoUrl} alt={row.fullName} objectPosition="center 20%" className="size-9 shrink-0 rounded-full border border-slate-200 object-cover" />
                        ) : (
                          <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-sky-100 text-[11px] font-extrabold text-[#0284c7]">
                            {String(row.fullName || "PT").slice(0, 2).toUpperCase()}
                          </div>
                        )}
                        <div>
                          <strong>{row.fullName}</strong>
                          <span>{[row.position, row.district, row.email].filter(Boolean).join(" · ") || row.organization}</span>
                        </div>
                      </div>
                    </td>
                    <td>
                      <strong>{row.organization}</strong>
                      <span>{row.schoolName || "Programme-wide"}</span>
                    </td>
                    <td>
                      <span className={`admin-status ${row.userId ? "admin-status-info" : "admin-status-draft"}`}>
                        {row.userId ? `${row.accountRole || "linked"} (${row.accountStatus || "active"})` : "Profile only"}
                      </span>
                    </td>
                    <td>
                      <span
                        className={`admin-status ${
                          row.status === "published" || row.status === "approved"
                            ? "admin-status-published"
                            : "admin-status-draft"
                        }`}
                      >
                        {row.status}
                      </span>
                    </td>
                    <td>
                      <span className={`admin-status ${row.isVisible ? "admin-status-info" : "admin-status-draft"}`}>
                        {row.isVisible ? "Visible" : "Hidden"}
                      </span>
                    </td>
                    <td className="admin-row-actions">
                      <div className="inline-flex flex-wrap justify-end gap-1">
                        <button
                          type="button"
                          className="admin-table-action"
                          title="Preview public card"
                          onClick={() =>
                            setPreviewItem({
                              kind: "profile",
                              title: row.fullName,
                              subtitle: [row.position, row.organization].filter(Boolean).join(" · "),
                              badge: role === "coordinator" ? "Coordinator of PTRP" : "Program Mentor",
                              status: row.status,
                              imageUrl: row.photoUrl,
                              summary: row.bio,
                              body: row.responsibilities || row.achievements,
                              email: row.email,
                              phone: row.phone,
                              location: row.district,
                              meta: [
                                { label: "School", value: row.schoolName },
                                { label: "Expertise", value: row.expertise },
                                { label: "Period", value: row.appointmentPeriod },
                              ],
                            })
                          }
                        >
                          <Eye className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          className="admin-table-action"
                          title="Manage Portal Login Access"
                          onClick={() =>
                            setLinkTarget({
                              entityType: role === "coordinator" ? "coordinators" : "mentors",
                              entityId: row.id,
                              fullName: row.fullName,
                              email: row.email,
                              userId: row.userId,
                              accountEmail: row.accountEmail,
                              accountRole: row.accountRole,
                              accountStatus: row.accountStatus,
                            })
                          }
                        >
                          <KeyRound className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          className="admin-table-action"
                          title={row.status === "published" ? "Unpublish" : "Publish"}
                          onClick={() => toggleStatus(row, row.status === "published" ? "unpublished" : "published")}
                        >
                          {row.status === "published" ? <EyeOff className="size-3.5" /> : <CheckCircle2 className="size-3.5" />}
                        </button>
                        <button
                          type="button"
                          className="admin-table-action"
                          onClick={() =>
                            setForm({
                              id: row.id,
                              fullName: row.fullName,
                              position: row.position ?? "",
                              organization: row.organization,
                              district: row.district ?? "",
                              schoolName: row.schoolName ?? "",
                              email: row.email ?? "",
                              phone: row.phone ?? "",
                              photoUrl: row.photoUrl ?? "",
                              bio: row.bio ?? "",
                              responsibilities: row.responsibilities ?? "",
                              expertise: row.expertise ?? "",
                              achievements: row.achievements ?? "",
                              appointmentPeriod: row.appointmentPeriod ?? "",
                              displayOrder: Number(row.displayOrder) || 0,
                              isVisible: Boolean(Number(row.isVisible)),
                              status: row.status,
                            })
                          }
                        >
                          <Pencil className="size-3.5" /> Edit
                        </button>
                        <button
                          type="button"
                          className="admin-table-action admin-danger"
                          onClick={() => setDeleteTarget(row)}
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="admin-empty">
                    No {role} records match this filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        )}
        {totalTeamPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-100 px-4 py-2.5 text-xs font-semibold text-slate-600">
            <span>Page {safeTeamPage} of {totalTeamPages} ({filteredRows.length} total)</span>
            <div className="flex items-center gap-1.5">
              <button type="button" disabled={safeTeamPage <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 disabled:opacity-45">
                <ChevronLeft className="size-3.5" /> Prev
              </button>
              <button type="button" disabled={safeTeamPage >= totalTeamPages} onClick={() => setPage((p) => Math.min(totalTeamPages, p + 1))} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 disabled:opacity-45">
                Next <ChevronRight className="size-3.5" />
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

export function ResidentTeachersManager({
  rows,
  loading,
  error,
  onSave,
  onSetStatus,
  onDelete,
  onRefresh,
  saving,
}: any) {
  const photoInputRef = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState({
    id: 0,
    fullName: "",
    email: "",
    phone: "",
    gender: "",
    modelSchool: "",
    position: "",
    bestPractice: "",
    bestPracticeDescription: "",
    subjects: "",
    skills: "",
    contributions: "",
    bio: "",
    photoUrl: "",
    status: "pending",
    isFeatured: false,
    isAlumni: false,
    displayOrder: 0,
  });
  const [savingLocal, setSavingLocal] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);
  const [rejectTarget, setRejectTarget] = useState<any | null>(null);

  const statuses: { value: string; label: string }[] = [
    { value: "pending", label: "Pending Review" },
    { value: "approved", label: "Approved" },
    { value: "published", label: "Published" },
    { value: "rejected", label: "Rejected" },
    { value: "unpublished", label: "Unpublished" },
  ];
  const pendingRows = rows.filter((row: any) => row.status === "pending");
  const filteredRows = rows.filter((row: any) =>
    `${row.fullName} ${row.email} ${row.modelSchool ?? ""}`.toLowerCase().includes(search.toLowerCase()),
  );

  const editTeacher = (row: any) => {
    setEditingId(row.id);
    setForm({
      id: row.id,
      fullName: row.fullName ?? "",
      email: row.email ?? "",
      phone: row.phone ?? "",
      gender: row.gender ?? "",
      modelSchool: row.modelSchool ?? "",
      position: row.position ?? "",
      bestPractice: row.bestPractice ?? "",
      bestPracticeDescription: row.bestPracticeDescription ?? "",
      subjects: row.subjects ?? "",
      skills: row.skills ?? "",
      contributions: row.contributions ?? "",
      bio: row.bio ?? "",
      photoUrl: row.photoUrl ?? "",
      status: row.status ?? "pending",
      isFeatured: Boolean(Number(row.isFeatured)),
      isAlumni: Boolean(Number(row.isAlumni)),
      displayOrder: Number(row.displayOrder) || 0,
    });
  };

  const openNewTeacher = () => {
    setEditingId(0);
    setForm({
      id: 0,
      fullName: "",
      email: "",
      phone: "",
      gender: "",
      modelSchool: "",
      position: "",
      bestPractice: "",
      bestPracticeDescription: "",
      subjects: "",
      skills: "",
      contributions: "",
      bio: "",
      photoUrl: "",
      status: "pending",
      isFeatured: false,
      isAlumni: false,
      displayOrder: 0,
    });
  };

  const submit = async () => {
    if (!form.fullName.trim() || !form.email.trim()) {
      toast.error("Full name and email are required.");
      return;
    }
    setSavingLocal(true);
    try {
      await onSave({
        ...form,
        id: form.id || undefined,
        isFeatured: form.isFeatured,
        displayOrder: form.displayOrder ? Number(form.displayOrder) : 0,
      });
      setEditingId(null);
      onRefresh();
    } catch (error: any) {
      toast.error(error.message);
    } finally {
      setSavingLocal(false);
    }
  };

  const uploadPhoto = async (file: File) => {
    if (!["image/jpeg", "image/png", "image/gif", "image/webp"].includes(file.type)) {
      toast.error("Choose a JPG, PNG, GIF, or WEBP image.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error("Profile photos are limited to 10 MB.");
      return;
    }

    setUploadingPhoto(true);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
        reader.onerror = () => reject(reader.error ?? new Error("Could not read the selected image."));
        reader.readAsDataURL(file);
      });
      const uploaded = await apiRequest<{ url: string }>("admin/media/upload", {
        method: "POST",
        body: {
          filename: file.name,
          mimeType: file.type,
          size: file.size,
          base64,
          altText: form.fullName ? `Portrait of ${form.fullName}` : "Resident teacher profile photo",
        },
      });
      setForm((current) => ({ ...current, photoUrl: uploaded.url }));
      toast.success("Profile photo uploaded. Save the profile to apply it.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Profile photo upload failed.");
    } finally {
      setUploadingPhoto(false);
      if (photoInputRef.current) photoInputRef.current.value = "";
    }
  };

  return (
    <div className="admin-content">
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete resident teacher profile?"
        description={`Permanently delete ${deleteTarget?.fullName}'s registration and associated best practices?`}
        confirmLabel="Delete Profile"
        onConfirm={() => {
          if (deleteTarget) onDelete(deleteTarget.id);
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
      <ConfirmDialog
        open={Boolean(rejectTarget)}
        title="Reject resident registration?"
        description={`Mark ${rejectTarget?.fullName}'s registration as rejected? It will not appear publicly.`}
        confirmLabel="Reject Registration"
        tone="warning"
        onConfirm={() => {
          if (rejectTarget) onSetStatus({ id: rejectTarget.id, status: "rejected" });
          setRejectTarget(null);
        }}
        onCancel={() => setRejectTarget(null)}
      />

      {error && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          <span>Resident registrations could not be loaded: {error.message}</span>
          <button type="button" className="admin-table-action" onClick={onRefresh}>
            Retry
          </button>
        </div>
      )}

      {pendingRows.length > 0 && (
        <section className="admin-panel border-amber-200 bg-amber-50/40">
          <div className="admin-panel-heading">
            <div>
              <p className="eyebrow text-amber-700">Awaiting Approval</p>
              <h3>
                {pendingRows.length} pending resident registration{pendingRows.length === 1 ? "" : "s"}
              </h3>
            </div>
          </div>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Applicant</th>
                  <th>Email</th>
                  <th>Model School</th>
                  <th>Submitted</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {pendingRows.map((row: any) => (
                  <tr key={row.id}>
                    <td>
                      <strong>{row.fullName}</strong>
                      <span>{row.position || "Resident teacher"}</span>
                    </td>
                    <td>{row.email}</td>
                    <td>{row.modelSchool || "—"}</td>
                    <td>
                      {row.submittedAt || row.createdAt
                        ? new Date(row.submittedAt || row.createdAt).toLocaleDateString()
                        : "—"}
                    </td>
                    <td className="admin-row-actions">
                      <div className="inline-flex flex-wrap justify-end gap-1.5">
                        <button type="button" className="admin-table-action" onClick={() => editTeacher(row)}>
                          Review
                        </button>
                        <button
                          type="button"
                          className="admin-table-action"
                          disabled={saving}
                          onClick={() => onSetStatus({ id: row.id, status: "published" })}
                        >
                          Approve &amp; Publish
                        </button>
                        <button
                          type="button"
                          className="admin-table-action admin-danger"
                          disabled={saving}
                          onClick={() => setRejectTarget(row)}
                        >
                          Reject
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {editingId !== null && (
        <div className="space-y-2">
          <div className="no-print flex justify-end">
            <button
              type="button"
              className="button-secondary text-xs"
              onClick={() => setEditingId(null)}
            >
              <X className="size-3.5" /> Close Editor
            </button>
          </div>
          <A4AdminFormWrapper
            formCode="PTRP-ADM-RES"
            formType="admin_resident_teacher"
            title={editingId ? `Resident Teacher Record: ${form.fullName}` : "Add Resident Teacher Record"}
            recordId={editingId || null}
            draftStorageKey="admin_resident_teacher"
            onSaveDraftPayload={form}
            onClear={openNewTeacher}
            onSubmit={submit}
            submitting={savingLocal || saving || uploadingPhoto}
            submitLabel="Save Resident Profile"
            pdfSections={() => [
              {
                title: "Personal & Placement Particulars",
                fields: [
                  { label: "Full Name", value: form.fullName },
                  { label: "Email", value: form.email },
                  { label: "Phone", value: form.phone },
                  { label: "Model School", value: form.modelSchool },
                  { label: "Position / Role", value: form.position },
                  { label: "Best Practice Area", value: form.bestPractice },
                  { label: "Status", value: form.status },
                  { label: "Display Order", value: String(form.displayOrder) },
                ],
                paragraphs: [
                  { label: "Best Practice Description", text: form.bestPracticeDescription },
                  { label: "Biography", text: form.bio },
                  { label: "Contributions", text: form.contributions },
                ],
              },
            ]}
          >
            <A4Section number={1} title="Personal & Placement Information">
              <A4FieldGrid columns={2}>
                <A4Input label="Full Name" required value={form.fullName} onChange={(v) => setForm({ ...form, fullName: v })} />
                <A4Input label="Email" required value={form.email} onChange={(v) => setForm({ ...form, email: v })} />
                <A4Input label="Phone" value={form.phone} onChange={(v) => setForm({ ...form, phone: v })} />
                <A4Input label="Model School" value={form.modelSchool} onChange={(v) => setForm({ ...form, modelSchool: v })} />
                <A4Input label="Position / Role" value={form.position} onChange={(v) => setForm({ ...form, position: v })} />
                <A4Input label="Best Practice Area" value={form.bestPractice} onChange={(v) => setForm({ ...form, bestPractice: v })} />
                <A4Select
                  label="Status"
                  value={form.status}
                  onChange={(v) => setForm({ ...form, status: v })}
                  options={statuses}
                />
                <A4Input
                  label="Display Order"
                  type="number"
                  value={String(form.displayOrder)}
                  onChange={(v) => setForm({ ...form, displayOrder: Number(v) || 0 })}
                />
                <MediaUploadField
                  label="Portrait Photo URL"
                  value={form.photoUrl}
                  onChange={(v) => setForm({ ...form, photoUrl: v })}
                  placeholder="/uploads/… or resident photo URL"
                  defaultAltText={form.fullName ? `Portrait of ${form.fullName}` : "Resident teacher profile photo"}
                />
              </A4FieldGrid>
              <div className="no-print flex flex-wrap items-center gap-4 pt-1">
                <label className="upload-drop flex-1">
                  <UploadCloud className="size-6 text-[#0284c7]" />
                  <strong>{uploadingPhoto ? "Uploading securely…" : "Upload profile portrait"}</strong>
                  <small>JPG, PNG, GIF, or WEBP · max 10 MB</small>
                  <input
                    ref={photoInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/gif,image/webp"
                    disabled={uploadingPhoto}
                    onChange={(event) => event.target.files?.[0] && uploadPhoto(event.target.files[0])}
                  />
                </label>
                {form.photoUrl && (
                  <PublicImage
                    src={residentTeacherPhotoUrl(form.photoUrl) || ""}
                    alt="Preview"
                    className="size-16 rounded-xl border border-slate-200 object-cover"
                  />
                )}
              </div>
            </A4Section>

            <A4Section number={2} title="Practice, Biography & Visibility">
              <A4FieldGrid columns={1}>
                <A4Textarea label="Best Practice Description" value={form.bestPracticeDescription} onChange={(v) => setForm({ ...form, bestPracticeDescription: v })} rows={3} />
                <A4Textarea label="Biography" value={form.bio} onChange={(v) => setForm({ ...form, bio: v })} rows={3} />
                <A4Textarea label="Contributions" value={form.contributions} onChange={(v) => setForm({ ...form, contributions: v })} rows={2} />
              </A4FieldGrid>
              <div className="flex flex-wrap gap-6 pt-1 text-xs font-medium text-slate-700">
                <label className="flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={form.isFeatured}
                    onChange={(e) => setForm({ ...form, isFeatured: e.target.checked })}
                    className="size-4 accent-[#0098d9]"
                  />
                  <span>Featured in Resident Directory</span>
                </label>
                <label className="flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={form.isAlumni}
                    onChange={(e) => setForm({ ...form, isAlumni: e.target.checked })}
                    className="size-4 accent-[#0098d9]"
                  />
                  <span>Include in PTRP Alumni Directory when published</span>
                </label>
              </div>
            </A4Section>
          </A4AdminFormWrapper>
        </div>
      )}

      <section className="admin-panel">
        <div className="admin-panel-heading">
          <div>
            <p className="eyebrow text-[#0284c7]">Resident Teachers Directory</p>
            <h3>{filteredRows.length} registered teacher(s)</h3>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2">
              <Search className="size-4 text-slate-400" />
              <input
                className="w-44 bg-transparent text-xs outline-none sm:w-56"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search teachers…"
              />
            </label>
            <button type="button" className="button-primary text-xs" onClick={openNewTeacher}>
              <Plus className="size-4" /> Add Teacher
            </button>
          </div>
        </div>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Model School</th>
                <th>Status</th>
                <th>Featured</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {filteredRows.length ? (
                filteredRows.map((row: any) => (
                  <tr key={row.id}>
                    <td>
                      <strong>{row.fullName}</strong>
                      <span>{row.position || "—"}</span>
                    </td>
                    <td>{row.email}</td>
                    <td>{row.modelSchool || "—"}</td>
                    <td>
                      <span
                        className={`admin-status ${
                          row.status === "published" || row.status === "approved"
                            ? "admin-status-published"
                            : row.status === "rejected"
                              ? "admin-status-danger"
                              : "admin-status-draft"
                        }`}
                      >
                        {row.status}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="admin-table-action"
                        onClick={() =>
                          onSetStatus({
                            id: row.id,
                            status: row.status || "published",
                            isFeatured: !Boolean(Number(row.isFeatured)),
                          })
                        }
                      >
                        {Boolean(Number(row.isFeatured)) ? "Unfeature" : "Feature"}
                      </button>
                    </td>
                    <td className="admin-row-actions">
                      <div className="inline-flex gap-1.5">
                        <button
                          type="button"
                          className="admin-table-action"
                          onClick={() => editTeacher(row)}
                          aria-label={`Edit ${row.fullName}`}
                        >
                          <Pencil className="size-3.5" /> Edit
                        </button>
                        <button
                          type="button"
                          className="admin-table-action admin-danger"
                          onClick={() => setDeleteTarget(row)}
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="admin-empty">
                    {loading
                      ? "Loading resident registrations…"
                      : error
                        ? "Unable to load resident registrations."
                        : "No resident teachers match."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export function ResidentBestPracticesManager({
  rows,
  teachers,
  onSave,
  onDelete,
  onRefresh,
  saving,
}: any) {
  const [form, setForm] = useState({
    id: 0,
    teacherId: "",
    title: "",
    category: "ICT Integration in Education",
    description: "",
    mediaUrl: "",
    mediaType: "",
  });
  const [savingLocal, setSavingLocal] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);

  const submit = async () => {
    if (!form.teacherId || !form.title.trim()) {
      toast.error("Select a resident teacher and enter a title.");
      return;
    }
    setSavingLocal(true);
    try {
      await onSave({
        ...form,
        id: form.id || undefined,
        teacherId: Number(form.teacherId) || undefined,
      });
      setEditingId(null);
      onRefresh();
    } catch (error: any) {
      toast.error(error.message);
    } finally {
      setSavingLocal(false);
    }
  };

  return (
    <div className="admin-content">
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete resident best practice?"
        description={`Remove "${deleteTarget?.title}"?`}
        confirmLabel="Delete"
        onConfirm={() => {
          if (deleteTarget) onDelete(deleteTarget.id);
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />

      {editingId !== null && (
        <div className="space-y-2">
          <div className="no-print flex justify-end">
            <button type="button" className="button-secondary text-xs" onClick={() => setEditingId(null)}>
              <X className="size-3.5" /> Close Editor
            </button>
          </div>
          <A4AdminFormWrapper
            formCode="PTRP-ADM-RBP"
            formType="admin_resident_practice"
            title={editingId ? `Edit Practice: ${form.title}` : "Add Resident Best Practice"}
            recordId={editingId || null}
            draftStorageKey="admin_resident_practice"
            onSaveDraftPayload={form}
            onClear={() =>
              setForm({ id: 0, teacherId: "", title: "", category: "ICT Integration in Education", description: "", mediaUrl: "", mediaType: "" })
            }
            onSubmit={submit}
            submitting={savingLocal || saving}
            submitLabel="Save Practice"
            pdfSections={() => [
              {
                title: "Resident Best Practice Entry",
                fields: [
                  { label: "Title", value: form.title },
                  { label: "Category", value: form.category },
                  { label: "Media Type", value: form.mediaType },
                  { label: "Media URL", value: form.mediaUrl, fullWidth: true },
                ],
                paragraphs: [{ label: "Description", text: form.description }],
              },
            ]}
          >
            <A4Section number={1} title="Practice Details & Media">
              <A4FieldGrid columns={2}>
                <A4Select
                  label="Resident Teacher"
                  required
                  value={String(form.teacherId)}
                  onChange={(v) => setForm({ ...form, teacherId: v })}
                  placeholder="Select teacher"
                  options={teachers.map((t: any) => ({ value: String(t.id), label: t.fullName }))}
                />
                <A4Input label="Title" required value={form.title} onChange={(v) => setForm({ ...form, title: v })} />
                <A4Select
                  label="Category"
                  value={form.category}
                  onChange={(v) => setForm({ ...form, category: v })}
                  options={[
                    "ICT Integration in Education",
                    "Learner-Centred Teaching",
                    "Competency-Based Education",
                    "Project-Based Learning",
                    "Inclusive Education",
                    "Assessment for Learning",
                    "Collaborative Learning",
                    "Classroom Management",
                    "Digital Learning Resources",
                    "Innovative Teaching Strategies",
                  ].map((c) => ({ value: c, label: c }))}
                />
                <A4Select
                  label="Media Type"
                  value={form.mediaType}
                  onChange={(v) => setForm({ ...form, mediaType: v })}
                  placeholder="None"
                  options={[
                    { value: "image", label: "Image" },
                    { value: "video", label: "Video" },
                    { value: "document", label: "Document" },
                  ]}
                />
                <A4Input
                  label="Media URL"
                  fullWidth
                  value={form.mediaUrl}
                  onChange={(v) => setForm({ ...form, mediaUrl: v })}
                  placeholder="Image, video, or document URL"
                />
                <A4Textarea label="Description" required value={form.description} onChange={(v) => setForm({ ...form, description: v })} rows={4} />
              </A4FieldGrid>
            </A4Section>
          </A4AdminFormWrapper>
        </div>
      )}

      <section className="admin-panel">
        <div className="admin-panel-heading">
          <div>
            <p className="eyebrow text-[#0284c7]">Educator Portfolios</p>
            <h3>{rows.length} resident best practice(s)</h3>
          </div>
          <button
            type="button"
            className="button-primary text-xs"
            onClick={() => {
              setEditingId(0);
              setForm({
                id: 0,
                teacherId: "",
                title: "",
                category: "ICT Integration in Education",
                description: "",
                mediaUrl: "",
                mediaType: "",
              });
            }}
          >
            <Plus className="size-4" /> Add Practice
          </button>
        </div>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Title</th>
                <th>Resident Teacher</th>
                <th>Category</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.length ? (
                rows.map((row: any) => (
                  <tr key={row.id}>
                    <td>
                      <strong>{row.title}</strong>
                    </td>
                    <td>{row.teacherName || "—"}</td>
                    <td>{row.category}</td>
                    <td className="admin-row-actions">
                      <div className="inline-flex gap-1.5">
                        <button
                          type="button"
                          className="admin-table-action"
                          onClick={() => {
                            setEditingId(row.id);
                            setForm({
                              id: row.id,
                              teacherId: String(row.teacherId ?? ""),
                              title: row.title ?? "",
                              category: row.category ?? "ICT Integration in Education",
                              description: row.description ?? "",
                              mediaUrl: row.mediaUrl ?? "",
                              mediaType: row.mediaType ?? "",
                            });
                          }}
                        >
                          <Pencil className="size-3.5" /> Edit
                        </button>
                        <button
                          type="button"
                          className="admin-table-action admin-danger"
                          onClick={() => setDeleteTarget(row)}
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={4} className="admin-empty">
                    No resident best practices recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
