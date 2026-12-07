import { useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Archive,
  CheckCircle2,
  Eye,
  FileText,
  Loader2,
  MessageSquare,
  MessageSquareWarning,
  RotateCcw,
  Search,
  Star,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import { apiRequest, queryKeys, resolveMediaUrl, useApiQuery } from "@/lib/api";
import { AdminPreviewModal, type AdminPreviewPayload } from "@/components/ptrp/AdminPreviewModal";
import { ConfirmDialog } from "@/components/ptrp/DesignSystem";

type ModerationPractice = {
  id: number;
  teacherId: number;
  teacherName: string | null;
  teacherEmail: string | null;
  resolvedSchool: string | null;
  title: string;
  category: string;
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
  isFeatured: number | boolean;
  attachmentCount?: number;
  commentCount?: number;
  attachments?: Array<{ id: number; fileType: string; title: string; url: string }>;
  updatedAt: string;
};

type PracticeComment = {
  id: number;
  practiceId: number;
  practiceTitle: string | null;
  authorName: string;
  body: string;
  status: "visible" | "reported" | "hidden" | "deleted";
  reportReason: string | null;
  createdAt: string;
};

function PracticeStatusPill({ status }: { status: string }) {
  const map: Record<string, string> = {
    draft: "bg-slate-100 text-slate-700 border-slate-200",
    pending_review: "bg-amber-50 text-amber-800 border-amber-200",
    changes_requested: "bg-orange-50 text-orange-800 border-orange-200",
    approved: "bg-sky-50 text-sky-800 border-sky-200",
    published: "bg-emerald-50 text-emerald-700 border-emerald-200",
    rejected: "bg-rose-50 text-rose-700 border-rose-200",
    archived: "bg-slate-200 text-slate-700 border-slate-300",
  };
  return (
    <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider ${map[status] ?? "bg-slate-100 text-slate-700"}`}>
      {status.replace(/_/g, " ")}
    </span>
  );
}

export function AdminBestPracticesModerationPanel() {
  const qc = useQueryClient();
  const [subTab, setSubTab] = useState<"practices" | "comments">("practices");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [viewing, setViewing] = useState<ModerationPractice | null>(null);
  const [feedbackModal, setFeedbackModal] = useState<{ id: number; title: string; action: "request_changes" | "reject" } | null>(null);
  const [feedbackText, setFeedbackText] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<ModerationPractice | null>(null);
  const [previewItem, setPreviewItem] = useState<AdminPreviewPayload | null>(null);

  const { data: practices = [], isLoading } = useApiQuery<ModerationPractice[]>(
    queryKeys.adminResidentBestPractices,
    "admin/resident-best-practices",
  );
  const { data: comments = [], isLoading: loadingComments } = useApiQuery<PracticeComment[]>(
    queryKeys.adminPracticeComments,
    "admin/best-practices/comments",
    subTab === "comments",
  );

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: queryKeys.adminResidentBestPractices });
    qc.invalidateQueries({ queryKey: queryKeys.publicBestPractices });
    qc.invalidateQueries({ queryKey: queryKeys.publicResidentBestPractices });
    qc.invalidateQueries({ queryKey: queryKeys.adminPracticeComments });
    qc.invalidateQueries({ queryKey: queryKeys.adminOverview });
  };

  const reviewMut = useMutation({
    mutationFn: ({ id, action, feedback }: { id: number; action: string; feedback?: string }) =>
      apiRequest(`admin/resident-best-practices/${id}/review`, { method: "PATCH", body: { action, feedback } }),
    onSuccess: (_, vars) => {
      invalidate();
      setFeedbackModal(null);
      setFeedbackText("");
      setViewing(null);
      toast.success(`Best practice updated (${vars.action.replace(/_/g, " ")}).`);
    },
    onError: (err: any) => toast.error(err?.message || "Failed to update best practice."),
  });

  const deleteMut = useMutation({
    mutationFn: (id: number) => apiRequest(`admin/resident-best-practices/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      invalidate();
      setDeleteTarget(null);
      toast.success("Best practice deleted.");
    },
    onError: (err: any) => toast.error(err?.message || "Delete failed."),
  });

  const deleteCommentMut = useMutation({
    mutationFn: (id: number) => apiRequest(`admin/best-practices/comments/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      invalidate();
      toast.success("Comment removed.");
    },
  });

  const restoreCommentMut = useMutation({
    mutationFn: (id: number) => apiRequest(`admin/best-practices/comments/${id}/restore`, { method: "PATCH" }),
    onSuccess: () => {
      invalidate();
      toast.success("Comment restored.");
    },
  });

  const filtered = useMemo(() => {
    return practices.filter((p) => {
      if (statusFilter !== "all" && p.status !== statusFilter) return false;
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return `${p.title} ${p.category} ${p.subject || ""} ${p.teacherName || ""} ${p.resolvedSchool || ""}`.toLowerCase().includes(q);
    });
  }, [practices, statusFilter, search]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-extrabold text-[#0b2347]">
            Best Practices Review & Library Moderation <span className="ml-2 rounded-full bg-[#0098d9]/12 px-3 py-0.5 text-xs font-bold text-[#0284c7]">{practices.length} total</span>
          </h2>
          <p className="mt-1 text-sm text-slate-600">Review resident-submitted classroom innovations before publishing to the public Best Practices Library.</p>
        </div>
        <div className="flex rounded-xl border border-slate-200 bg-white p-1">
          <button
            type="button"
            onClick={() => setSubTab("practices")}
            className={`rounded-lg px-3 py-1.5 text-xs font-bold ${subTab === "practices" ? "bg-[#0098d9] text-white" : "text-slate-600"}`}
          >
            Submissions ({practices.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab("comments")}
            className={`rounded-lg px-3 py-1.5 text-xs font-bold ${subTab === "comments" ? "bg-[#0098d9] text-white" : "text-slate-600"}`}
          >
            Discussion Comments
          </button>
        </div>
      </div>

      {subTab === "practices" ? (
        <>
          <div className="flex flex-wrap gap-3 rounded-2xl border border-slate-200 bg-white p-4">
            <div className="relative min-w-[220px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-2.5 size-4 text-slate-400" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search title, resident, school, subject..." className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-[#0098d9]" />
            </div>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700">
              <option value="all">All Statuses</option>
              <option value="pending_review">Pending Review</option>
              <option value="changes_requested">Changes Requested</option>
              <option value="published">Published</option>
              <option value="draft">Draft</option>
              <option value="rejected">Rejected</option>
              <option value="archived">Archived</option>
            </select>
          </div>

          {isLoading ? (
            <div className="flex items-center justify-center py-12 text-slate-500"><Loader2 className="mr-2 size-5 animate-spin" /> Loading best practices...</div>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-bold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Practice Title</th>
                    <th className="px-4 py-3">Author & School</th>
                    <th className="px-4 py-3">Subject / Level</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/60">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          {Boolean(p.isFeatured) && <Star className="size-4 shrink-0 fill-amber-400 text-amber-500" />}
                          <div>
                            <p className="font-bold text-[#0b2347]">{p.title}</p>
                            <p className="text-xs text-slate-500">{p.category} · {p.attachmentCount ?? 0} attachment(s)</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-800">{p.teacherName || "—"}</p>
                        <p className="text-xs text-slate-500">{p.resolvedSchool || "—"}</p>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        <p>{p.subject || "—"}</p>
                        <p className="text-slate-400">{p.educationLevel || ""}</p>
                      </td>
                      <td className="px-4 py-3"><PracticeStatusPill status={p.status} /></td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1.5">
                          <button type="button" onClick={() => setViewing(p)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-bold text-slate-700 hover:border-[#0098d9]">
                            <Eye className="size-3.5" /> Review
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewItem({
                                kind: "practice",
                                title: p.title,
                                subtitle: [p.teacherName, p.resolvedSchool].filter(Boolean).join(" · "),
                                badge: p.category,
                                status: p.status,
                                summary: p.description,
                                body: [p.teachingChallenge, p.strategy, p.learningOutcomes].filter(Boolean).join("\n\n"),
                                meta: [
                                  { label: "Subject", value: p.subject },
                                  { label: "Education Level", value: p.educationLevel },
                                  { label: "Cohort", value: p.cohort },
                                ],
                              })
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-bold text-slate-700 hover:border-[#0098d9]"
                          >
                            Preview
                          </button>
                          {p.status !== "published" && (
                            <button type="button" onClick={() => reviewMut.mutate({ id: p.id, action: "publish" })} className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700 hover:bg-emerald-100">
                              Publish
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => reviewMut.mutate({ id: p.id, action: p.isFeatured ? "unfeature" : "feature" })}
                            title={p.isFeatured ? "Remove featured" : "Feature in library"}
                            className={`rounded-lg border p-1.5 ${p.isFeatured ? "border-amber-300 bg-amber-50 text-amber-600" : "border-slate-200 text-slate-400"}`}
                          >
                            <Star className="size-3.5" />
                          </button>
                          <button type="button" onClick={() => setDeleteTarget(p)} title="Delete" className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50">
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filtered.length === 0 && (
                    <tr><td colSpan={5} className="px-4 py-10 text-center text-slate-500">No best practice submissions found.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </>
      ) : (
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
          {loadingComments ? (
            <div className="flex items-center justify-center py-10 text-slate-500"><Loader2 className="mr-2 size-5 animate-spin" /> Loading comments...</div>
          ) : comments.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">No resident discussion comments yet.</p>
          ) : (
            comments.map((c) => (
              <div key={c.id} className={`flex flex-wrap items-start justify-between gap-4 rounded-xl border p-4 ${c.status === "reported" ? "border-rose-200 bg-rose-50/50" : "border-slate-200"}`}>
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-bold text-[#0b2347]">{c.authorName}</span>
                    <span className="text-slate-400">on</span>
                    <span className="font-semibold text-[#0284c7]">{c.practiceTitle || `Practice #${c.practiceId}`}</span>
                    {c.status === "reported" && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-rose-700">
                        <MessageSquareWarning className="size-3" /> Reported: {c.reportReason}
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-slate-700">{c.body}</p>
                </div>
                <div className="flex gap-1.5">
                  {c.status === "reported" && (
                    <button type="button" onClick={() => restoreCommentMut.mutate(c.id)} className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700">
                      Approve / Keep
                    </button>
                  )}
                  <button type="button" onClick={() => deleteCommentMut.mutate(c.id)} className="rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-xs font-bold text-rose-700 hover:bg-rose-50">
                    Remove
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {viewing && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-xs">
          <div className="h-full w-full max-w-2xl overflow-y-auto bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-200 pb-4">
              <div>
                <PracticeStatusPill status={viewing.status} />
                <h3 className="font-display mt-2 text-xl font-extrabold text-[#0b2347]">{viewing.title}</h3>
                <p className="text-xs text-slate-500">By {viewing.teacherName} · {viewing.resolvedSchool || "PTRP"}</p>
              </div>
              <button type="button" onClick={() => setViewing(null)} className="rounded-lg p-1.5 text-slate-400 hover:text-slate-700"><X className="size-5" /></button>
            </div>

            <div className="mt-5 space-y-4 text-sm text-slate-700">
              <div><strong className="text-xs uppercase text-slate-400">Summary / Description</strong><p className="mt-1 whitespace-pre-line">{viewing.description}</p></div>
              {viewing.teachingChallenge && <div><strong className="text-xs uppercase text-slate-400">Teaching Challenge</strong><p className="mt-1 whitespace-pre-line">{viewing.teachingChallenge}</p></div>}
              {viewing.strategy && <div><strong className="text-xs uppercase text-slate-400">Strategy / Innovation</strong><p className="mt-1">{viewing.strategy}</p></div>}
              {viewing.implementationSteps && <div><strong className="text-xs uppercase text-slate-400">Implementation Steps</strong><p className="mt-1 whitespace-pre-line">{viewing.implementationSteps}</p></div>}
              {viewing.learningOutcomes && <div><strong className="text-xs uppercase text-slate-400">Learning Outcomes</strong><p className="mt-1 whitespace-pre-line">{viewing.learningOutcomes}</p></div>}
              {viewing.lessonsLearned && <div><strong className="text-xs uppercase text-slate-400">Lessons Learned</strong><p className="mt-1 whitespace-pre-line">{viewing.lessonsLearned}</p></div>}
              {viewing.recommendations && <div><strong className="text-xs uppercase text-slate-400">Recommendations</strong><p className="mt-1 whitespace-pre-line">{viewing.recommendations}</p></div>}
              {viewing.attachments && viewing.attachments.length > 0 && (
                <div className="rounded-xl border border-slate-200 p-3">
                  <p className="text-xs font-bold uppercase text-slate-400">Attachments</p>
                  <div className="mt-2 space-y-1.5">
                    {viewing.attachments.map((att) => (
                      <a key={att.id} href={resolveMediaUrl(att.url) ?? att.url} target="_blank" rel="noreferrer" className="flex items-center gap-2 text-xs font-bold text-[#0284c7] hover:underline">
                        <FileText className="size-3.5" /> {att.title} ({att.fileType})
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="mt-6 flex flex-wrap gap-2 border-t border-slate-200 pt-4">
              <button type="button" onClick={() => reviewMut.mutate({ id: viewing.id, action: "publish" })} className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700">
                <CheckCircle2 className="size-4" /> Approve & Publish
              </button>
              <button type="button" onClick={() => { setFeedbackText(""); setFeedbackModal({ id: viewing.id, title: viewing.title, action: "request_changes" }); }} className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-bold text-amber-800">
                <MessageSquare className="size-4" /> Request Changes
              </button>
              <button type="button" onClick={() => { setFeedbackText(""); setFeedbackModal({ id: viewing.id, title: viewing.title, action: "reject" }); }} className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-700">
                <XCircle className="size-4" /> Reject
              </button>
              {viewing.status === "archived" ? (
                <button type="button" onClick={() => reviewMut.mutate({ id: viewing.id, action: "restore" })} className="inline-flex items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-2 text-xs font-bold text-sky-700">
                  <RotateCcw className="size-4" /> Restore
                </button>
              ) : (
                <button type="button" onClick={() => reviewMut.mutate({ id: viewing.id, action: "archive" })} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-bold text-slate-600">
                  <Archive className="size-4" /> Archive
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {feedbackModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <h3 className="font-display text-lg font-extrabold text-[#0b2347]">
              {feedbackModal.action === "request_changes" ? "Request Revisions" : "Reject Submission"}
            </h3>
            <p className="mt-1 text-sm text-slate-600">{feedbackModal.title}</p>
            <textarea
              rows={4}
              value={feedbackText}
              onChange={(e) => setFeedbackText(e.target.value)}
              placeholder="Write constructive feedback for the resident teacher..."
              className="mt-4 w-full rounded-xl border border-slate-200 p-3 text-sm outline-none focus:border-[#0098d9]"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setFeedbackModal(null)} className="button-secondary text-xs">Cancel</button>
              <button
                type="button"
                disabled={reviewMut.isPending || !feedbackText.trim()}
                onClick={() => reviewMut.mutate({ id: feedbackModal.id, action: feedbackModal.action, feedback: feedbackText.trim() })}
                className="button-primary text-xs"
              >
                Send Decision
              </button>
            </div>
          </div>
        </div>
      )}

      <AdminPreviewModal item={previewItem} onClose={() => setPreviewItem(null)} />
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Best Practice"
        description={`Permanently delete "${deleteTarget?.title}"?`}
        confirmLabel="Delete"
        tone="danger"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMut.mutate(deleteTarget.id)}
      />
    </div>
  );
}
