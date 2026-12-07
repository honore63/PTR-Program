import { useMemo, useState } from "react";
import {
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Loader2,
  Search,
  Trash2,
} from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { apiRequest, queryKeys } from "@/lib/api";
import { ConfirmDialog } from "./DesignSystem";
import { A4SubmissionDocumentView } from "./a4/A4SubmissionDocumentView";
import { getA4StatusMeta } from "./a4/a4Helpers";
import type { A4FormStatus, A4SubmissionRecord } from "./a4/types";

export function AdminFormSubmissionsPanel() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [reviewStatus, setReviewStatus] = useState<A4FormStatus>("under_review");
  const [reviewNotes, setReviewNotes] = useState("");
  const [syncLinked, setSyncLinked] = useState(true);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  const listQuery = useQuery<A4SubmissionRecord[]>({
    queryKey: [...queryKeys.adminFormSubmissions, statusFilter, typeFilter, search],
    queryFn: () => {
      const params = new URLSearchParams();
      if (statusFilter !== "all") params.set("status", statusFilter);
      if (typeFilter !== "all") params.set("formType", typeFilter);
      if (search.trim()) params.set("search", search.trim());
      return apiRequest<A4SubmissionRecord[]>(`admin/form-submissions?${params.toString()}`);
    },
  });

  const detailQuery = useQuery<A4SubmissionRecord>({
    queryKey: queryKeys.adminFormSubmission(selectedId ?? 0),
    queryFn: () => apiRequest<A4SubmissionRecord>(`admin/form-submissions/${selectedId}`),
    enabled: Boolean(selectedId),
  });

  const updateStatusMutation = useMutation({
    mutationFn: (payload: { id: number; status: A4FormStatus; reviewNotes: string; syncLinked: boolean }) =>
      apiRequest<A4SubmissionRecord>(`admin/form-submissions/${payload.id}/status`, {
        method: "PATCH",
        body: {
          status: payload.status,
          reviewNotes: payload.reviewNotes,
          syncLinked: payload.syncLinked,
        },
      }),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.adminFormSubmissions });
      queryClient.invalidateQueries({ queryKey: queryKeys.adminFormSubmission(updated.id) });
      queryClient.invalidateQueries({ queryKey: queryKeys.adminOverview });
      queryClient.invalidateQueries({ queryKey: queryKeys.adminResidentTeachers });
      queryClient.invalidateQueries({ queryKey: queryKeys.adminAlumni });
      toast.success(`Submission ${updated.referenceNumber} marked as ${updated.status.replace("_", " ")}.`);
    },
    onError: (err: any) => toast.error(err?.message || "Could not update submission status."),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) =>
      apiRequest<{ success: boolean }>(`admin/form-submissions/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.adminFormSubmissions });
      queryClient.invalidateQueries({ queryKey: queryKeys.adminOverview });
      setSelectedId(null);
      setConfirmDeleteId(null);
      toast.success("Form submission deleted.");
    },
    onError: (err: any) => toast.error(err?.message || "Failed to delete submission."),
  });

  const items = listQuery.data ?? [];
  const activeDetail = detailQuery.data ?? null;

  const formTypes = useMemo(() => {
    const set = new Set<string>(["resident_registration", "alumni_membership", "contact_inquiry"]);
    items.forEach((i) => set.add(i.formType));
    return Array.from(set);
  }, [items]);

  const handleSelectRow = (row: A4SubmissionRecord) => {
    setSelectedId(row.id);
    setReviewStatus(row.status === "submitted" ? "under_review" : row.status);
    setReviewNotes(row.reviewNotes || "");
  };

  return (
    <div className="admin-content">
      <section className="admin-panel no-print">
        <div className="admin-panel-heading">
          <div>
            <p className="eyebrow text-[#0284c7]">A4 Document Registry</p>
            <h3>Submitted Forms & Drafts ({items.length})</h3>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search ref, name, email…"
                className="rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-800 outline-none focus:border-[#0284c7]"
              />
            </div>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700"
            >
              <option value="all">All Form Types</option>
              {formTypes.map((ft) => (
                <option key={ft} value={ft}>
                  {ft.replace(/_/g, " ")}
                </option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700"
            >
              <option value="all">All Statuses</option>
              <option value="submitted">Submitted</option>
              <option value="under_review">Under Review</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
              <option value="draft">Draft</option>
            </select>
          </div>
        </div>
      </section>

      <div className="grid gap-5 xl:grid-cols-[0.82fr_1.18fr]">
        {/* Submissions List */}
        <section className="admin-panel no-print">
          {listQuery.isLoading ? (
            <p className="admin-muted py-12 text-center">Loading form submissions…</p>
          ) : items.length === 0 ? (
            <div className="py-12 text-center">
              <FileText className="mx-auto mb-2 size-8 text-slate-300" />
              <p className="admin-muted">No form submissions match the current filters.</p>
            </div>
          ) : (
            <div className="grid gap-2.5 max-h-[760px] overflow-y-auto pr-1">
              {items.map((item) => {
                const meta = getA4StatusMeta(item.status);
                const selected = item.id === selectedId;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectRow(item)}
                    className={`w-full rounded-xl border p-3.5 text-left transition ${
                      selected
                        ? "border-[#0284c7] bg-sky-50/70 shadow-xs"
                        : "border-slate-200/80 bg-white hover:border-slate-300 hover:bg-slate-50/60"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-xs font-extrabold text-[#0b2347]">{item.referenceNumber}</span>
                      <span className={`rounded border px-2 py-0.5 text-[10px] font-bold ${meta.badgeClass}`}>
                        {meta.label}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm font-bold text-[#0b2347]">{item.formTitle}</p>
                    <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                      <span>{item.submitterName || item.submitterEmail || "Unnamed applicant"}</span>
                      <span>
                        {(item.attachmentCount ?? 0) > 0 ? `${item.attachmentCount} files · ` : ""}
                        {(item.submittedAt || item.updatedAt || "").slice(0, 10)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Submission A4 Inspector & Review Controls */}
        <section className="space-y-4">
          {!selectedId ? (
            <div className="admin-panel flex min-h-[380px] flex-col items-center justify-center text-center">
              <ClipboardCheck className="mb-3 size-10 text-slate-300" />
              <h4 className="font-display text-lg font-extrabold text-[#0b2347]">Select a Form Submission</h4>
              <p className="mt-1 max-w-sm text-sm text-slate-500">
                Choose a submission from the registry to inspect the full A4 document, attachments, signature, print or download PDF, and record a review decision.
              </p>
            </div>
          ) : detailQuery.isLoading ? (
            <div className="admin-panel flex min-h-[380px] items-center justify-center gap-2 text-sm text-slate-500">
              <Loader2 className="size-4 animate-spin" /> Loading A4 document…
            </div>
          ) : activeDetail ? (
            <>
              {/* Review Decision Controls */}
              <div className="admin-panel no-print space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 pb-3">
                  <div>
                    <p className="eyebrow text-[#0284c7]">Administrator Review</p>
                    <h4 className="font-display text-base font-extrabold text-[#0b2347]">
                      {activeDetail.referenceNumber} · {activeDetail.submitterName || "Applicant"}
                    </h4>
                  </div>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(activeDetail.id)}
                    className="admin-table-action text-rose-700 hover:bg-rose-50"
                  >
                    <Trash2 className="size-3.5" /> Delete
                  </button>
                </div>

                <div className="grid gap-3 sm:grid-cols-[200px_1fr]">
                  <div>
                    <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-600">
                      Decision Status
                    </label>
                    <select
                      value={reviewStatus}
                      onChange={(e) => setReviewStatus(e.target.value as A4FormStatus)}
                      className="field-input"
                    >
                      <option value="submitted">Submitted</option>
                      <option value="under_review">Under Review</option>
                      <option value="approved">Approved</option>
                      <option value="rejected">Rejected</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-600">
                      Review Notes
                    </label>
                    <input
                      type="text"
                      value={reviewNotes}
                      onChange={(e) => setReviewNotes(e.target.value)}
                      placeholder="Optional verification notes or follow-up comment…"
                      className="field-input"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  {activeDetail.linkedEntityType ? (
                    <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-600">
                      <input
                        type="checkbox"
                        checked={syncLinked}
                        onChange={(e) => setSyncLinked(e.target.checked)}
                        className="accent-[#0284c7]"
                      />
                      Sync approval/rejection status to linked `{activeDetail.linkedEntityType}` record
                    </label>
                  ) : (
                    <span className="text-xs text-slate-400">Standalone form submission</span>
                  )}
                  <button
                    type="button"
                    disabled={updateStatusMutation.isPending}
                    onClick={() =>
                      updateStatusMutation.mutate({
                        id: activeDetail.id,
                        status: reviewStatus,
                        reviewNotes,
                        syncLinked,
                      })
                    }
                    className="button-primary px-4 py-2 text-xs"
                  >
                    {updateStatusMutation.isPending ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <CheckCircle2 className="size-3.5" />
                    )}
                    <span>Save Review Decision</span>
                  </button>
                </div>
              </div>

              {/* Official A4 Read-Only Document View */}
              <A4SubmissionDocumentView record={activeDetail} />
            </>
          ) : null}
        </section>
      </div>

      <ConfirmDialog
        open={Boolean(confirmDeleteId)}
        title="Delete Form Submission?"
        description="This permanently deletes the selected submission and its attached files from the A4 registry."
        confirmLabel="Delete Submission"
        tone="danger"
        loading={deleteMutation.isPending}
        onCancel={() => setConfirmDeleteId(null)}
        onConfirm={() => {
          if (confirmDeleteId) deleteMutation.mutate(confirmDeleteId);
        }}
      />
    </div>
  );
}
