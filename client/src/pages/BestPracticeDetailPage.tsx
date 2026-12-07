import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useRoute } from "wouter";
import { toast } from "sonner";
import {
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  Download,
  FileText,
  Flag,
  Lightbulb,
  Loader2,
  MessageSquare,
  School,
  Send,
  Sparkles,
} from "lucide-react";
import { useAuth } from "@/_core/hooks/useAuth";
import { apiRequest, queryKeys, resolveMediaUrl, useApiQuery } from "@/lib/api";
import { HoverPreviewImage } from "@/components/ptrp/HoverPreviewImage";
import { PublicImage } from "@/components/ptrp/PublicImage";
import { residentTeacherPhotoUrl } from "@/data/ptrp";

type PracticeDetail = {
  id: number;
  teacherId: number;
  teacherName: string | null;
  teacherPhoto: string | null;
  teacherPosition: string | null;
  resolvedSchool: string | null;
  resolvedCohort: string | null;
  title: string;
  category: string;
  subject: string | null;
  educationLevel: string | null;
  description: string;
  teachingChallenge: string | null;
  strategy: string | null;
  implementationSteps: string | null;
  learningOutcomes: string | null;
  lessonsLearned: string | null;
  recommendations: string | null;
  publishedAt: string | null;
  attachments: Array<{ id: number; fileType: string; title: string; url: string; mimeType: string | null }>;
  comments: Array<{ id: number; authorName: string; body: string; createdAt: string }>;
  related: Array<{ id: number; title: string; category: string; subject: string | null; resolvedSchool: string | null; teacherName: string | null }>;
};

export default function BestPracticeDetailPage() {
  const [, params] = useRoute("/practices/:id");
  const practiceId = Number(params?.id || 0);
  const { user } = useAuth();
  const qc = useQueryClient();
  const [commentBody, setCommentBody] = useState("");
  const [reportingId, setReportingId] = useState<number | null>(null);
  const [reportReason, setReportReason] = useState("");

  const { data: practice, isLoading, error } = useApiQuery<PracticeDetail>(
    queryKeys.publicBestPractice(practiceId),
    `public/best-practices/${practiceId}`,
    practiceId > 0,
  );

  const commentMut = useMutation({
    mutationFn: (body: string) =>
      apiRequest(`public/best-practices/${practiceId}/comments`, { method: "POST", body: { body } }),
    onSuccess: () => {
      setCommentBody("");
      qc.invalidateQueries({ queryKey: queryKeys.publicBestPractice(practiceId) });
      toast.success("Comment posted.");
    },
    onError: (err: any) => toast.error(err?.message || "Only approved residents or administrators can post comments."),
  });

  const reportMut = useMutation({
    mutationFn: ({ id, reason }: { id: number; reason: string }) =>
      apiRequest(`public/best-practices/comments/${id}/report`, { method: "POST", body: { reason } }),
    onSuccess: () => {
      setReportingId(null);
      setReportReason("");
      qc.invalidateQueries({ queryKey: queryKeys.publicBestPractice(practiceId) });
      toast.success("Comment reported to moderators.");
    },
    onError: (err: any) => toast.error(err?.message || "Could not report comment."),
  });

  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center bg-[#f5f9fc]">
        <Loader2 className="mr-2 size-6 animate-spin text-[#0098d9]" /> Loading best practice...
      </div>
    );
  }

  if (error || !practice) {
    return (
      <main className="bg-[#f5f9fc] py-20">
        <div className="mx-auto max-w-xl px-5 text-center">
          <BookOpen className="mx-auto size-10 text-slate-400" />
          <h1 className="font-display mt-4 text-2xl font-extrabold text-[#0b2347]">Best Practice Not Found</h1>
          <p className="mt-2 text-sm text-slate-600">This practice may still be under review or has been archived.</p>
          <Link href="/practices" className="button-primary mt-6 inline-flex text-xs">
            <ArrowLeft className="size-4" /> Back to Library
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="bg-[#f5f9fc] pb-20">
      {/* Institutional Banner */}
      <section className="bg-gradient-to-br from-[#06142e] via-[#0b2347] to-[#113968] py-14 text-white">
        <div className="mx-auto max-w-[1150px] px-5 md:px-8">
          <Link href="/practices" className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#7dd3fc] hover:text-white">
            <ArrowLeft className="size-3.5" /> Back to Best Practices Library
          </Link>
          <div className="mt-5 flex flex-wrap gap-2 text-xs font-bold uppercase tracking-wider">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[#7dd3fc]">
              <Sparkles className="size-3.5" /> {practice.category}
            </span>
            {practice.subject && <span className="rounded-full bg-white/10 px-3 py-1 text-white/90">{practice.subject}</span>}
            {practice.educationLevel && <span className="rounded-full bg-white/10 px-3 py-1 text-white/90">{practice.educationLevel}</span>}
          </div>
          <h1 className="font-display mt-4 text-3xl font-extrabold leading-tight sm:text-4xl">{practice.title}</h1>
          <div className="mt-6 flex flex-wrap items-center gap-4 text-sm text-slate-200">
            <div className="flex items-center gap-3">
              <div className="size-11 shrink-0 overflow-hidden rounded-full border border-white/25 bg-white/10">
                {practice.teacherPhoto ? (
                  <PublicImage src={residentTeacherPhotoUrl(practice.teacherPhoto) ?? practice.teacherPhoto} alt={practice.teacherName || "Author"} objectPosition="center 20%" className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-xs font-bold">
                    {(practice.teacherName || "PT").slice(0, 2).toUpperCase()}
                  </div>
                )}
              </div>
              <div>
                <Link href={`/resident-teacher/${practice.teacherId}`} className="font-bold text-white hover:text-[#7dd3fc]">
                  {practice.teacherName}
                </Link>
                <p className="flex items-center gap-1.5 text-xs text-slate-300">
                  <School className="size-3.5" /> {practice.resolvedSchool || "PTRP Model School"}
                  {practice.resolvedCohort ? ` · ${practice.resolvedCohort}` : ""}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto mt-10 grid max-w-[1150px] gap-8 px-5 md:px-8 lg:grid-cols-[1.5fr_0.75fr]">
        {/* Main Structured Content */}
        <div className="space-y-6">
          <div className="surface-card space-y-6 p-6 sm:p-8">
            <div>
              <h2 className="font-display text-lg font-extrabold text-[#0b2347]">Overview</h2>
              <p className="mt-2 whitespace-pre-line leading-relaxed text-[#475b70]">{practice.description}</p>
            </div>
            {practice.teachingChallenge && (
              <div className="border-t border-slate-100 pt-5">
                <h3 className="font-display text-base font-extrabold text-[#0b2347]">Teaching Challenge</h3>
                <p className="mt-2 whitespace-pre-line leading-relaxed text-[#475b70]">{practice.teachingChallenge}</p>
              </div>
            )}
            {practice.strategy && (
              <div className="border-t border-slate-100 pt-5">
                <h3 className="font-display text-base font-extrabold text-[#0b2347]">Pedagogical Strategy / Innovation</h3>
                <p className="mt-2 whitespace-pre-line leading-relaxed text-[#475b70]">{practice.strategy}</p>
              </div>
            )}
            {practice.implementationSteps && (
              <div className="border-t border-slate-100 pt-5">
                <h3 className="font-display text-base font-extrabold text-[#0b2347]">Step-by-Step Implementation</h3>
                <p className="mt-2 whitespace-pre-line leading-relaxed text-[#475b70]">{practice.implementationSteps}</p>
              </div>
            )}
            {practice.learningOutcomes && (
              <div className="border-t border-slate-100 pt-5">
                <h3 className="font-display text-base font-extrabold text-[#0b2347]">Learning Outcomes & Evidence</h3>
                <p className="mt-2 whitespace-pre-line leading-relaxed text-[#475b70]">{practice.learningOutcomes}</p>
              </div>
            )}
            {practice.lessonsLearned && (
              <div className="border-t border-slate-100 pt-5">
                <h3 className="font-display text-base font-extrabold text-[#0b2347]">Lessons Learned</h3>
                <p className="mt-2 whitespace-pre-line leading-relaxed text-[#475b70]">{practice.lessonsLearned}</p>
              </div>
            )}
            {practice.recommendations && (
              <div className="border-t border-slate-100 pt-5">
                <h3 className="font-display text-base font-extrabold text-[#0b2347]">Recommendations for Fellow Teachers</h3>
                <p className="mt-2 whitespace-pre-line leading-relaxed text-[#475b70]">{practice.recommendations}</p>
              </div>
            )}
          </div>

          {/* Attachments */}
          {practice.attachments.length > 0 && (
            <div className="surface-card p-6">
              <h3 className="font-display text-base font-extrabold text-[#0b2347]">Supporting Materials & Media</h3>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {practice.attachments.map((att) =>
                  att.fileType === "image" ? (
                    <HoverPreviewImage key={att.id} src={att.url} alt={att.title} aspectClassName="aspect-[4/3]" />
                  ) : (
                    <a
                      key={att.id}
                      href={resolveMediaUrl(att.url) ?? att.url}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-between rounded-xl border border-slate-200 p-4 text-xs font-bold text-[#0284c7] hover:border-[#0098d9] hover:bg-sky-50/40"
                    >
                      <span className="flex items-center gap-2"><FileText className="size-4" /> {att.title}</span>
                      <Download className="size-4" />
                    </a>
                  ),
                )}
              </div>
            </div>
          )}

          {/* Resident Discussions & Comments */}
          <div className="surface-card p-6">
            <h3 className="flex items-center gap-2 font-display text-lg font-extrabold text-[#0b2347]">
              <MessageSquare className="size-5 text-[#0284c7]" /> Educator Discussion ({practice.comments.length})
            </h3>
            {user ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (commentBody.trim()) commentMut.mutate(commentBody.trim());
                }}
                className="mt-4 space-y-3"
              >
                <textarea
                  rows={3}
                  value={commentBody}
                  onChange={(e) => setCommentBody(e.target.value)}
                  placeholder="Share classroom reflections, adaptations, or questions (available for approved residents & administrators)..."
                  className="w-full rounded-xl border border-slate-200 p-3 text-sm outline-none focus:border-[#0098d9]"
                />
                <button type="submit" disabled={commentMut.isPending || !commentBody.trim()} className="button-primary text-xs">
                  <Send className="size-3.5" /> {commentMut.isPending ? "Posting..." : "Post Comment"}
                </button>
              </form>
            ) : (
              <p className="mt-3 text-xs text-slate-500">
                <Link href="/portal" className="font-bold text-[#0284c7] hover:underline">Sign in as an approved resident teacher</Link> to join the discussion.
              </p>
            )}

            <div className="mt-6 space-y-3">
              {practice.comments.map((c) => (
                <div key={c.id} className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-[#0b2347]">{c.authorName}</span>
                    <div className="flex items-center gap-3">
                      <span className="text-slate-400">{String(c.createdAt).slice(0, 10)}</span>
                      {user && (
                        <button type="button" onClick={() => setReportingId(c.id)} className="inline-flex items-center gap-1 text-slate-400 hover:text-rose-600">
                          <Flag className="size-3" /> Report
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="mt-1.5 text-sm text-slate-700">{c.body}</p>
                </div>
              ))}
              {practice.comments.length === 0 && (
                <p className="text-sm text-slate-500">No comments yet. Be the first educator to share a reflection.</p>
              )}
            </div>
          </div>
        </div>

        {/* Sidebar: Author & Related Practices */}
        <aside className="space-y-6">
          <div className="surface-card p-6">
            <h3 className="font-display text-sm font-extrabold uppercase tracking-wider text-slate-400">About the Author</h3>
            <p className="font-display mt-2 text-lg font-extrabold text-[#0b2347]">{practice.teacherName}</p>
            <p className="mt-1 text-xs font-semibold text-[#0284c7]">{practice.teacherPosition || "PTRP Resident Teacher"}</p>
            <p className="mt-2 text-xs text-slate-600">{practice.resolvedSchool}</p>
            <Link href={`/resident-teacher/${practice.teacherId}`} className="mt-4 inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#0284c7] hover:underline">
              View Educator Profile <ArrowUpRight className="size-3.5" />
            </Link>
          </div>

          {practice.related.length > 0 && (
            <div className="surface-card p-6">
              <h3 className="flex items-center gap-2 font-display text-sm font-extrabold uppercase tracking-wider text-slate-400">
                <Lightbulb className="size-4 text-[#0284c7]" /> Related Practices
              </h3>
              <div className="mt-4 space-y-3">
                {practice.related.map((rel) => (
                  <Link key={rel.id} href={`/practices/${rel.id}`} className="block rounded-xl border border-slate-200 p-3 hover:border-[#0098d9]">
                    <p className="text-[11px] font-bold uppercase text-[#0284c7]">{rel.category}</p>
                    <p className="mt-1 font-display text-sm font-extrabold text-[#0b2347]">{rel.title}</p>
                    <p className="mt-1 text-xs text-slate-500">{rel.teacherName} · {rel.resolvedSchool}</p>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </aside>
      </div>

      {reportingId !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <h3 className="font-display text-lg font-extrabold text-[#0b2347]">Report Comment</h3>
            <textarea
              rows={3}
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              placeholder="Explain why this comment should be reviewed by moderators..."
              className="mt-3 w-full rounded-xl border border-slate-200 p-3 text-sm"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setReportingId(null)} className="button-secondary text-xs">Cancel</button>
              <button type="button" disabled={!reportReason.trim() || reportMut.isPending} onClick={() => reportMut.mutate({ id: reportingId, reason: reportReason.trim() })} className="button-primary text-xs">
                Submit Report
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
