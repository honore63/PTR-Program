import { useMemo, useState } from "react";
import { CalendarRange, Eye, HeartHandshake, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { apiRequest, queryKeys, useApiQuery } from "@/lib/api";
import { AdminPreviewModal, type AdminPreviewPayload } from "./AdminPreviewModal";
import { ConfirmDialog } from "./DesignSystem";
import { A4AdminFormWrapper } from "./a4/A4AdminFormWrapper";
import { A4FieldGrid, A4Input, A4Section, A4Select, A4Textarea } from "./a4/A4Fields";

/* -------------------------------------------------------------------------- */
/* Cohorts Management                                                         */
/* -------------------------------------------------------------------------- */
export function CohortsManager() {
  const queryClient = useQueryClient();
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);
  const [previewItem, setPreviewItem] = useState<AdminPreviewPayload | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    id: 0,
    name: "",
    yearRange: "",
    hostTtcs: "TTC Save & TTC de la Salle Byumba",
    description: "",
    startDate: "",
    endDate: "",
    status: "active",
  });

  const cohortsQuery = useApiQuery<any[]>(queryKeys.adminCohorts, "admin/cohorts");
  const rows = cohortsQuery.data ?? [];

  const resetForm = () =>
    setForm({
      id: 0,
      name: "",
      yearRange: "",
      hostTtcs: "TTC Save & TTC de la Salle Byumba",
      description: "",
      startDate: "",
      endDate: "",
      status: "active",
    });

  const refreshAll = async () => {
    await queryClient.invalidateQueries({ queryKey: queryKeys.adminCohorts });
    await queryClient.invalidateQueries({ queryKey: queryKeys.publicCohorts });
    await queryClient.invalidateQueries({ queryKey: queryKeys.adminDashboardCharts });
  };

  const submit = async () => {
    if (!form.name.trim()) {
      toast.error("Cohort name is required.");
      return;
    }
    setSaving(true);
    try {
      await apiRequest("admin/cohorts", {
        method: "POST",
        body: { ...form, id: form.id || undefined },
      });
      toast.success(form.id ? "Cohort updated." : "Cohort created.");
      resetForm();
      await refreshAll();
    } catch (err: any) {
      toast.error(err?.message || "Failed to save cohort.");
    } finally {
      setSaving(false);
    }
  };

  const deleteMutation = useMutation({
    mutationFn: (id: number) => apiRequest(`admin/cohorts/${id}`, { method: "DELETE" }),
    onSuccess: async () => {
      setDeleteTarget(null);
      await refreshAll();
      toast.success("Cohort removed.");
    },
    onError: (err: any) => toast.error(err?.message || "Could not delete cohort."),
  });

  return (
    <div className="admin-content">
      <AdminPreviewModal item={previewItem} onClose={() => setPreviewItem(null)} />
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Cohort?"
        description={`Remove "${deleteTarget?.name}" from the Cohorts registry? Linked resident profiles retain their stored cohort label.`}
        confirmLabel="Delete Cohort"
        tone="danger"
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
        onCancel={() => setDeleteTarget(null)}
      />

      <A4AdminFormWrapper
        formCode="PTRP-ADM-COH"
        formType="admin_cohort"
        title={form.id ? `Edit Cohort: ${form.name}` : "Create Residency Cohort Intake"}
        recordId={form.id || null}
        draftStorageKey="admin_cohort"
        onSaveDraftPayload={form}
        onClear={resetForm}
        onSubmit={submit}
        submitting={saving}
        submitLabel={form.id ? "Update Cohort" : "Save Cohort"}
        pdfSections={() => [
          {
            title: "Residency Cohort Particulars",
            fields: [
              { label: "Cohort Name", value: form.name },
              { label: "Academic Year Range", value: form.yearRange },
              { label: "Host TTCs", value: form.hostTtcs },
              { label: "Start Date", value: form.startDate },
              { label: "End Date", value: form.endDate },
              { label: "Status", value: form.status },
            ],
            paragraphs: [{ label: "Programme Notes", text: form.description }],
          },
        ]}
      >
        <A4Section number={1} title="Cohort Definition & Residency Timeline">
          <A4FieldGrid columns={2}>
            <A4Input
              label="Cohort Name"
              required
              value={form.name}
              onChange={(v) => setForm({ ...form, name: v })}
              placeholder="e.g. Cohort 2 (2025–2026)"
            />
            <A4Input
              label="Year Range"
              value={form.yearRange}
              onChange={(v) => setForm({ ...form, yearRange: v })}
              placeholder="e.g. 2025 – 2026"
            />
            <A4Input
              label="Host Teacher Training Colleges"
              value={form.hostTtcs}
              onChange={(v) => setForm({ ...form, hostTtcs: v })}
              placeholder="TTC Save & TTC de la Salle Byumba"
            />
            <A4Select
              label="Cohort Status"
              value={form.status}
              onChange={(v) => setForm({ ...form, status: v })}
              options={[
                { value: "planned", label: "Planned" },
                { value: "active", label: "Active" },
                { value: "completed", label: "Completed" },
                { value: "archived", label: "Archived" },
              ]}
            />
            <A4Input
              label="Start Date"
              type="date"
              value={form.startDate}
              onChange={(v) => setForm({ ...form, startDate: v })}
            />
            <A4Input
              label="Completion Date"
              type="date"
              value={form.endDate}
              onChange={(v) => setForm({ ...form, endDate: v })}
            />
            <A4Textarea
              label="Cohort Summary & Objectives"
              value={form.description}
              onChange={(v) => setForm({ ...form, description: v })}
              rows={3}
            />
          </A4FieldGrid>
        </A4Section>
      </A4AdminFormWrapper>

      <section className="admin-panel p-5">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <p className="eyebrow text-[#0284c7]">Residency Intakes</p>
            <h3 className="font-display text-base font-extrabold text-[#0b2347]">{rows.length} Cohort(s)</h3>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {rows.map((c: any) => (
            <article key={c.id} className="rounded-2xl border border-slate-200/80 bg-white/85 p-4 shadow-xs">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="inline-flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-wider text-[#0284c7]">
                    <CalendarRange className="size-3.5" /> {c.yearRange || "PTRP Intake"}
                  </span>
                  <h4 className="mt-1 font-display text-base font-extrabold text-[#0b2347]">{c.name}</h4>
                  <p className="text-xs font-semibold text-slate-600">{c.hostTtcs || "Host TTCs pending"}</p>
                </div>
                <span className={`admin-status ${c.status === "active" ? "admin-status-published" : "admin-status-draft"}`}>
                  {c.status}
                </span>
              </div>
              {c.description && <p className="mt-2 text-xs leading-relaxed text-slate-600">{c.description}</p>}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs">
                <span className="font-bold text-[#0b2347]">{c.residentCount ?? 0} assigned resident(s)</span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setPreviewItem({
                        kind: "cohort",
                        title: c.name,
                        subtitle: c.hostTtcs,
                        badge: c.yearRange || "PTRP Cohort",
                        status: c.status,
                        summary: c.description,
                        meta: [
                          { label: "Start Date", value: c.startDate },
                          { label: "End Date", value: c.endDate },
                          { label: "Assigned Residents", value: c.residentCount ?? 0 },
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
                      setForm({
                        id: c.id,
                        name: c.name,
                        yearRange: c.yearRange ?? "",
                        hostTtcs: c.hostTtcs ?? "",
                        description: c.description ?? "",
                        startDate: c.startDate ?? "",
                        endDate: c.endDate ?? "",
                        status: c.status || "active",
                      })
                    }
                    className="admin-table-action"
                  >
                    <Pencil className="size-3" /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(c)}
                    className="admin-table-action admin-danger"
                  >
                    <Trash2 className="size-3" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Mentorship Assignments Manager                                             */
/* -------------------------------------------------------------------------- */
export function MentorshipsManager({
  mentors = [],
  residents = [],
  cohorts = [],
  schools = [],
}: {
  mentors?: any[];
  residents?: any[];
  cohorts?: any[];
  schools?: any[];
}) {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    id: 0,
    mentorId: "",
    residentTeacherId: "",
    schoolName: "",
    cohort: "Cohort 1 (2023–2024)",
    focusArea: "",
    activitiesNotes: "",
    achievements: "",
    status: "active",
  });

  const mentorshipsQuery = useApiQuery<any[]>(queryKeys.adminMentorships, "admin/mentorships");
  const rows = mentorshipsQuery.data ?? [];

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r: any) =>
      `${r.mentorName} ${r.residentName} ${r.schoolName ?? ""} ${r.focusArea ?? ""}`.toLowerCase().includes(q),
    );
  }, [rows, search]);

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: queryKeys.adminMentorships });
    await queryClient.invalidateQueries({ queryKey: queryKeys.adminDashboardCharts });
  };

  const reset = () =>
    setForm({
      id: 0,
      mentorId: "",
      residentTeacherId: "",
      schoolName: "",
      cohort: "Cohort 1 (2023–2024)",
      focusArea: "",
      activitiesNotes: "",
      achievements: "",
      status: "active",
    });

  const submit = async () => {
    if (!form.mentorId || !form.residentTeacherId) {
      toast.error("Select both a mentor and a resident teacher.");
      return;
    }
    setSaving(true);
    try {
      await apiRequest("admin/mentorships", {
        method: "POST",
        body: {
          ...form,
          id: form.id || undefined,
          mentorId: Number(form.mentorId),
          residentTeacherId: Number(form.residentTeacherId),
        },
      });
      toast.success(form.id ? "Mentorship pairing updated." : "Mentorship assignment created.");
      reset();
      await refresh();
    } catch (err: any) {
      toast.error(err?.message || "Failed to save mentorship assignment.");
    } finally {
      setSaving(false);
    }
  };

  const deleteMutation = useMutation({
    mutationFn: (id: number) => apiRequest(`admin/mentorships/${id}`, { method: "DELETE" }),
    onSuccess: async () => {
      setDeleteTarget(null);
      await refresh();
      toast.success("Mentorship assignment removed.");
    },
    onError: (err: any) => toast.error(err?.message || "Could not remove assignment."),
  });

  return (
    <div className="admin-content">
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Remove mentorship pairing?"
        description={`Unassign "${deleteTarget?.mentorName}" from "${deleteTarget?.residentName}"?`}
        confirmLabel="Remove Pairing"
        tone="danger"
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
        onCancel={() => setDeleteTarget(null)}
      />

      <A4AdminFormWrapper
        formCode="PTRP-ADM-MNT-REL"
        formType="admin_mentorship"
        title={form.id ? "Edit Mentorship Assignment" : "Pair Mentor with Resident Teacher"}
        recordId={form.id || null}
        draftStorageKey="admin_mentorship"
        onSaveDraftPayload={form}
        onClear={reset}
        onSubmit={submit}
        submitting={saving}
        submitLabel={form.id ? "Update Assignment" : "Assign Mentorship"}
        pdfSections={() => [
          {
            title: "Mentorship Pairing Particulars",
            fields: [
              { label: "Mentor ID", value: form.mentorId },
              { label: "Resident Teacher ID", value: form.residentTeacherId },
              { label: "School Name", value: form.schoolName },
              { label: "Cohort", value: form.cohort },
              { label: "Focus Area", value: form.focusArea },
              { label: "Status", value: form.status },
            ],
            paragraphs: [
              { label: "Activities & Observation Notes", text: form.activitiesNotes },
              { label: "Recorded Achievements", text: form.achievements },
            ],
          },
        ]}
      >
        <A4Section number={1} title="Mentor–Resident Classroom Coaching Pairing">
          <A4FieldGrid columns={2}>
            <A4Select
              label="Assigned Mentor"
              required
              value={form.mentorId}
              onChange={(v) => setForm({ ...form, mentorId: v })}
              options={[
                { value: "", label: "Select Mentor…" },
                ...mentors.map((m: any) => ({ value: String(m.id), label: `${m.fullName} (${m.organization})` })),
              ]}
            />
            <A4Select
              label="Assigned Resident Teacher"
              required
              value={form.residentTeacherId}
              onChange={(v) => {
                const chosen = residents.find((r: any) => String(r.id) === v);
                setForm({
                  ...form,
                  residentTeacherId: v,
                  schoolName: chosen?.modelSchool || form.schoolName,
                  cohort: chosen?.cohort || form.cohort,
                });
              }}
              options={[
                { value: "", label: "Select Resident Teacher…" },
                ...residents.map((r: any) => ({
                  value: String(r.id),
                  label: `${r.fullName}${r.modelSchool ? ` · ${r.modelSchool}` : ""}`,
                })),
              ]}
            />
            <A4Select
              label="Model School"
              value={form.schoolName}
              onChange={(v) => setForm({ ...form, schoolName: v })}
              options={[
                { value: "", label: "Select School or type custom…" },
                ...schools.map((s: any) => ({ value: s.name, label: `${s.name} (${s.district})` })),
              ]}
            />
            <A4Select
              label="Cohort"
              value={form.cohort}
              onChange={(v) => setForm({ ...form, cohort: v })}
              options={[
                { value: "Cohort 1 (2023–2024)", label: "Cohort 1 (2023–2024)" },
                ...cohorts.map((c: any) => ({ value: c.name, label: c.name })),
              ]}
            />
            <A4Input
              label="Pedagogical Focus Area"
              value={form.focusArea}
              onChange={(v) => setForm({ ...form, focusArea: v })}
              placeholder="e.g. Early Grade Literacy & Classroom Management"
            />
            <A4Select
              label="Assignment Status"
              value={form.status}
              onChange={(v) => setForm({ ...form, status: v })}
              options={[
                { value: "active", label: "Active" },
                { value: "completed", label: "Completed" },
                { value: "paused", label: "Paused" },
              ]}
            />
            <A4Textarea
              label="Mentorship Activities & Observation Notes"
              value={form.activitiesNotes}
              onChange={(v) => setForm({ ...form, activitiesNotes: v })}
              rows={2}
            />
            <A4Textarea
              label="Observed Milestones & Achievements"
              value={form.achievements}
              onChange={(v) => setForm({ ...form, achievements: v })}
              rows={2}
            />
          </A4FieldGrid>
        </A4Section>
      </A4AdminFormWrapper>

      <section className="admin-panel p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="eyebrow text-teal-600">Coaching Relationships</p>
            <h3 className="font-display text-base font-extrabold text-[#0b2347]">
              {filtered.length} Mentorship Pairing(s)
            </h3>
          </div>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search mentor, resident, school…"
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs"
          />
        </div>

        {mentorshipsQuery.isLoading ? (
          <div className="flex items-center gap-2 py-6 text-xs text-slate-500">
            <Loader2 className="size-4 animate-spin" /> Loading mentorship assignments…
          </div>
        ) : filtered.length === 0 ? (
          <p className="admin-empty">
            <HeartHandshake className="mr-1.5 inline size-4 text-teal-600" />
            No mentorship pairings assigned yet. Use the form above to link a mentor and resident teacher.
          </p>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Mentor</th>
                  <th>Resident Teacher</th>
                  <th>School &amp; Cohort</th>
                  <th>Focus Area</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {filtered.map((row: any) => (
                  <tr key={row.id}>
                    <td>
                      <strong>{row.mentorName}</strong>
                      <span>{row.mentorOrg}</span>
                    </td>
                    <td>
                      <strong>{row.residentName}</strong>
                      <span>{row.residentSchool || "—"}</span>
                    </td>
                    <td>
                      <strong>{row.schoolName || row.residentSchool || "—"}</strong>
                      <span>{row.cohort || "—"}</span>
                    </td>
                    <td className="text-xs text-slate-600">{row.focusArea || "General Residency Coaching"}</td>
                    <td>
                      <span
                        className={`admin-status ${
                          row.status === "active" ? "admin-status-published" : "admin-status-draft"
                        }`}
                      >
                        {row.status}
                      </span>
                    </td>
                    <td className="admin-row-actions">
                      <button
                        type="button"
                        onClick={() =>
                          setForm({
                            id: row.id,
                            mentorId: String(row.mentorId),
                            residentTeacherId: String(row.residentTeacherId),
                            schoolName: row.schoolName ?? "",
                            cohort: row.cohort ?? "Cohort 1 (2023–2024)",
                            focusArea: row.focusArea ?? "",
                            activitiesNotes: row.activitiesNotes ?? "",
                            achievements: row.achievements ?? "",
                            status: row.status || "active",
                          })
                        }
                        className="admin-table-action"
                      >
                        <Pencil className="size-3" /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(row)}
                        className="admin-table-action admin-danger"
                      >
                        <Trash2 className="size-3" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
