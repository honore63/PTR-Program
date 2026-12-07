import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  CheckCircle2,
  ExternalLink,
  FileVideo,
  Link2,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/ptrp/DesignSystem";
import { MediaUploadField } from "@/components/ptrp/MediaUploadField";
import { PublicImage } from "@/components/ptrp/PublicImage";
import { A4AdminFormWrapper } from "@/components/ptrp/a4/A4AdminFormWrapper";
import { A4FieldGrid, A4Input, A4Section, A4Select } from "@/components/ptrp/a4/A4Fields";
import {
  formatArchiveDate,
  SOCIAL_ARCHIVE_CATEGORIES,
  type SocialSourcePlatform,
  type WebsiteArchiveSection,
} from "@/components/ptrp/socialHelpers";
import { hostColleges, modelSchools } from "@/data/ptrp";
import { officialChannelsStatus } from "@/data/socialArchive";
import { apiRequest } from "@/lib/api";

const platformLabels: Record<string, string> = {
  facebook: "Facebook",
  instagram: "Instagram",
  youtube: "YouTube",
  tiktok: "TikTok",
  x: "X (Twitter)",
  website: "Official Web",
};

const platformColor: Record<string, string> = {
  facebook: "#1877f2",
  instagram: "#e1306c",
  youtube: "#dc2626",
  tiktok: "#0f172a",
  x: "#0f172a",
  website: "#0284c7",
};

const DESTINATION_OPTIONS: Array<{ value: WebsiteArchiveSection; label: string }> = [
  { value: "videos", label: "Videos Page (/videos)" },
  { value: "news", label: "News & Activities (/news)" },
  { value: "gallery", label: "Gallery (/gallery)" },
  { value: "homepage", label: "Homepage Spotlight (/)" },
  { value: "impact", label: "Impact Publications (/impact)" },
  { value: "schools", label: "Model Schools (/network)" },
];

const SCHOOL_OPTIONS = [
  { value: "", label: "All / General PTRP" },
  ...hostColleges.map((c) => ({ value: c.name, label: `${c.name} (${c.district})` })),
  ...modelSchools.map((s) => ({ value: s.name, label: `${s.name} (${s.district})` })),
];

const EMPTY_IMPORT_FORM = {
  postUrl: "",
  platform: "youtube" as SocialSourcePlatform,
  platformPostId: "",
  title: "",
  message: "",
  authorName: "PTR Alumni Network",
  attribution: "",
  mediaUrl: "",
  thumbnailUrl: "",
  embedUrl: "",
  mediaType: "video" as "image" | "video" | "carousel" | "text",
  publishedAt: new Date().toISOString().slice(0, 10),
  category: SOCIAL_ARCHIVE_CATEGORIES[6] as string,
  tags: "",
  schoolName: "",
  websiteSection: "videos" as WebsiteArchiveSection,
  isFeatured: false,
};

export function SocialManager({
  accounts,
  posts,
  syncLogs,
  onConnect,
  onDisconnect,
  onModerate,
  onPublish,
  onImport,
  onUpdatePost,
  onReorderPosts,
  onDeletePost,
  onSync,
  connecting,
  syncing,
  moderating,
  importing,
  updatingPost,
  onRefresh,
}: any) {
  // Import from URL state
  const [importForm, setImportForm] = useState(EMPTY_IMPORT_FORM);
  const [inspecting, setInspecting] = useState(false);
  const [inspectNote, setInspectNote] = useState<string | null>(null);
  const [duplicateWarning, setDuplicateWarning] = useState<string | null>(null);

  // Connect Account state
  const [connectForm, setConnectForm] = useState({
    platform: "",
    accountId: "",
    accountName: "",
    pageId: "",
    accessToken: "",
    refreshToken: "",
    tokenExpiresAt: "",
    syncSchedule: "daily",
  });
  const [showConnect, setShowConnect] = useState(false);

  // Moderation, Filters & Edit Drawer state
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [platformFilter, setPlatformFilter] = useState<string>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [moderateId, setModerateId] = useState<number | null>(null);
  const [moderateAction, setModerateAction] = useState<"approve" | "reject" | "archive" | "publish">("publish");
  const [publishSection, setPublishSection] = useState<WebsiteArchiveSection>("videos");
  const [editingPost, setEditingPost] = useState<any | null>(null);
  const [disconnectTarget, setDisconnectTarget] = useState<any | null>(null);
  const [deletePostTarget, setDeletePostTarget] = useState<any | null>(null);

  const fbConnected = accounts.some((a: any) => a.platform === "facebook" && a.status === "connected");
  const igConnected = accounts.some((a: any) => a.platform === "instagram" && a.status === "connected");
  const ytConnected = accounts.some((a: any) => a.platform === "youtube" && a.status === "connected");
  const tkConnected = accounts.some((a: any) => a.platform === "tiktok" && a.status === "connected");

  const filteredPosts = useMemo(
    () =>
      (posts ?? []).filter((row: any) => {
        const matchesStatus = statusFilter === "all" || row.websiteStatus === statusFilter;
        const matchesPlatform = platformFilter === "all" || row.platform === platformFilter;
        const matchesCat = categoryFilter === "all" || row.category === categoryFilter;
        const hay = `${row.title ?? ""} ${row.message ?? ""} ${row.authorName ?? ""} ${row.attribution ?? ""} ${row.tags ?? ""} ${row.schoolName ?? ""}`.toLowerCase();
        const matchesSearch = !searchQuery.trim() || hay.includes(searchQuery.trim().toLowerCase());
        return matchesStatus && matchesPlatform && matchesCat && matchesSearch;
      }),
    [posts, statusFilter, platformFilter, categoryFilter, searchQuery],
  );

  const handleInspectUrl = async () => {
    const raw = importForm.postUrl.trim();
    if (!raw) {
      toast.error("Paste an HTTPS YouTube, official website, or social post URL first.");
      return;
    }
    setInspecting(true);
    setInspectNote(null);
    setDuplicateWarning(null);
    try {
      const inspected = await apiRequest<any>("admin/social/inspect-url", {
        method: "POST",
        body: { url: raw },
      });
      setImportForm((cur) => ({
        ...cur,
        postUrl: inspected.postUrl || cur.postUrl,
        platform: inspected.platform || cur.platform,
        platformPostId: inspected.platformPostId || "",
        title: inspected.title || cur.title,
        message: inspected.message || cur.message,
        authorName: inspected.authorName || cur.authorName,
        attribution: inspected.attribution || cur.attribution,
        mediaUrl: inspected.mediaUrl || cur.mediaUrl,
        thumbnailUrl: inspected.thumbnailUrl || cur.thumbnailUrl,
        embedUrl: inspected.embedUrl || "",
        mediaType: inspected.mediaType || (inspected.embedUrl ? "video" : "image"),
        publishedAt: inspected.publishedAt || cur.publishedAt,
        websiteSection: inspected.websiteSection || cur.websiteSection,
      }));
      if (inspected.duplicateExists) {
        setDuplicateWarning(`Duplicate detected: this URL is already imported (Record #${inspected.duplicateId}).`);
      }
      if (inspected.notice) {
        setInspectNote(inspected.notice);
      } else if (inspected.accessible) {
        toast.success("Metadata extracted cleanly — review and publish below.");
      }
    } catch (err: any) {
      toast.error(err?.message || "Could not inspect URL automatically.");
    } finally {
      setInspecting(false);
    }
  };

  const handleImportSubmit = async (websiteStatus: "pending" | "published") => {
    if (!importForm.postUrl.trim()) {
      toast.error("Original Source URL is required.");
      return;
    }
    if (!importForm.title.trim() && !importForm.message.trim()) {
      toast.error("Enter a title or caption/description before importing.");
      return;
    }
    try {
      await onImport({
        ...importForm,
        websiteStatus,
        publishedAt: importForm.publishedAt || null,
        tags: importForm.tags || null,
        schoolName: importForm.schoolName || null,
      });
      setImportForm(EMPTY_IMPORT_FORM);
      setInspectNote(null);
      setDuplicateWarning(null);
      onRefresh();
    } catch {
      /* toast handled in mutation */
    }
  };

  const handleSaveEdit = async () => {
    if (!editingPost) return;
    try {
      await onUpdatePost({
        id: editingPost.id,
        title: editingPost.title,
        message: editingPost.message,
        thumbnailUrl: editingPost.thumbnailUrl,
        mediaUrl: editingPost.mediaUrl || editingPost.thumbnailUrl,
        embedUrl: editingPost.embedUrl,
        postUrl: editingPost.postUrl,
        publishedAt: editingPost.publishedAt ? String(editingPost.publishedAt).slice(0, 10) : null,
        category: editingPost.category,
        tags: editingPost.tags,
        attribution: editingPost.attribution,
        schoolName: editingPost.schoolName || null,
        websiteSection: editingPost.websiteSection,
        websiteStatus: editingPost.websiteStatus,
        isFeatured: Boolean(Number(editingPost.isFeatured ?? 0)),
      });
      setEditingPost(null);
      onRefresh();
    } catch {
      /* toast handled in mutation */
    }
  };

  const movePostOrder = async (index: number, delta: -1 | 1) => {
    const targetIdx = index + delta;
    if (targetIdx < 0 || targetIdx >= filteredPosts.length) return;
    const reordered = [...filteredPosts];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIdx, 0, moved);
    await onReorderPosts(reordered.map((item, idx) => ({ id: item.id, displayOrder: idx + 1 })));
    onRefresh();
  };

  const submitConnect = async () => {
    if (!connectForm.platform || !connectForm.accountId.trim() || !connectForm.accountName.trim()) {
      toast.error("Platform, account ID, and account name are required.");
      return;
    }
    try {
      await onConnect({
        platform: connectForm.platform,
        accountId: connectForm.accountId,
        accountName: connectForm.accountName,
        pageId: connectForm.pageId || undefined,
        accessToken: connectForm.accessToken,
        refreshToken: connectForm.refreshToken || undefined,
        tokenExpiresAt: connectForm.tokenExpiresAt || undefined,
        syncSchedule: connectForm.syncSchedule,
      });
      setShowConnect(false);
      setConnectForm({
        platform: "",
        accountId: "",
        accountName: "",
        pageId: "",
        accessToken: "",
        refreshToken: "",
        tokenExpiresAt: "",
        syncSchedule: "daily",
      });
      onRefresh();
    } catch (e: any) {
      toast.error(e.message || "Failed to connect account");
    }
  };

  const prefillOfficialYouTube = () => {
    setShowConnect(true);
    setConnectForm({
      platform: "youtube",
      accountId: "UClCmCc9jSmFdkmw52hXUpSg",
      accountName: "PTRP Alumni Network (@resident_teachers)",
      pageId: "",
      accessToken: "",
      refreshToken: "",
      tokenExpiresAt: "",
      syncSchedule: "daily",
    });
  };

  const doModerate = async (id: number, action: "approve" | "reject" | "archive" | "publish") => {
    try {
      if (action === "publish") {
        await onPublish({ id, section: publishSection });
      } else {
        await onModerate({ id, action });
      }
      setModerateId(null);
      onRefresh();
    } catch (error: any) {
      toast.error(error.message || "Failed to update post");
    }
  };

  return (
    <div className="admin-content">
      <ConfirmDialog
        open={Boolean(disconnectTarget)}
        title="Disconnect social account?"
        description={`Disconnect ${disconnectTarget?.accountName || "this account"} from social media sync? Imported posts already stored will remain in the archive.`}
        confirmLabel="Disconnect"
        onConfirm={() => {
          if (disconnectTarget) onDisconnect(disconnectTarget.id);
          setDisconnectTarget(null);
        }}
        onCancel={() => setDisconnectTarget(null)}
      />

      <ConfirmDialog
        open={Boolean(deletePostTarget)}
        title="Delete imported content?"
        description={`Remove "${deletePostTarget?.title || deletePostTarget?.postUrl || "this record"}" permanently from the website archive?`}
        confirmLabel="Delete Item"
        onConfirm={() => {
          if (deletePostTarget && onDeletePost) onDeletePost(deletePostTarget.id);
          setDeletePostTarget(null);
        }}
        onCancel={() => setDeletePostTarget(null)}
      />

      {/* Edit Post Drawer/Modal */}
      {editingPost && (
        <div
          className="fixed inset-0 z-[95] flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm"
          onClick={() => setEditingPost(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-4">
              <div>
                <p className="eyebrow text-[#0284c7]">Edit &amp; Preview Imported Content</p>
                <h3 className="text-lg font-extrabold text-[#0b2347]">{editingPost.title || `Post #${editingPost.id}`}</h3>
              </div>
              <button type="button" onClick={() => setEditingPost(null)} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100">
                <X className="size-5" />
              </button>
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <label className="block sm:col-span-2">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-600">Title / Headline</span>
                <input
                  value={editingPost.title ?? ""}
                  onChange={(e) => setEditingPost({ ...editingPost, title: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </label>

              <label className="block sm:col-span-2">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-600">Caption / Description</span>
                <textarea
                  rows={3}
                  value={editingPost.message ?? ""}
                  onChange={(e) => setEditingPost({ ...editingPost, message: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </label>

              <label className="block">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-600">Category</span>
                <select
                  value={editingPost.category ?? ""}
                  onChange={(e) => setEditingPost({ ...editingPost, category: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                >
                  <option value="">Select category…</option>
                  {SOCIAL_ARCHIVE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-600">Destination Website Section</span>
                <select
                  value={editingPost.websiteSection ?? "homepage"}
                  onChange={(e) => setEditingPost({ ...editingPost, websiteSection: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                >
                  {DESTINATION_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-600">Moderation Status</span>
                <select
                  value={editingPost.websiteStatus ?? "pending"}
                  onChange={(e) => setEditingPost({ ...editingPost, websiteStatus: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                >
                  <option value="pending">Pending Review</option>
                  <option value="approved">Approved</option>
                  <option value="published">Published</option>
                  <option value="rejected">Rejected</option>
                  <option value="archived">Archived</option>
                </select>
              </label>

              <label className="block">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-600">Associated School / Host TTC</span>
                <select
                  value={editingPost.schoolName ?? ""}
                  onChange={(e) => setEditingPost({ ...editingPost, schoolName: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                >
                  {SCHOOL_OPTIONS.map((s) => (
                    <option key={s.label} value={s.value}>{s.label}</option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-600">Attribution / Source Credit</span>
                <input
                  value={editingPost.attribution ?? ""}
                  onChange={(e) => setEditingPost({ ...editingPost, attribution: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </label>

              <label className="block">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-600">Publication Date</span>
                <input
                  type="date"
                  value={editingPost.publishedAt ? String(editingPost.publishedAt).slice(0, 10) : ""}
                  onChange={(e) => setEditingPost({ ...editingPost, publishedAt: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </label>

              <label className="block sm:col-span-2">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-600">Tags (comma-separated)</span>
                <input
                  value={editingPost.tags ?? ""}
                  onChange={(e) => setEditingPost({ ...editingPost, tags: e.target.value })}
                  placeholder="#PTRP, #Commissioning, #ModelSchools"
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </label>

              <div className="sm:col-span-2">
                <MediaUploadField
                  label="Thumbnail / Featured Image"
                  value={editingPost.thumbnailUrl || editingPost.mediaUrl || ""}
                  onChange={(url) => setEditingPost({ ...editingPost, thumbnailUrl: url, mediaUrl: url })}
                  defaultAltText={editingPost.title || "PTRP social thumbnail"}
                  hint="Replace thumbnail from device or Media Library"
                />
              </div>

              <label className="flex items-center gap-2 sm:col-span-2">
                <input
                  type="checkbox"
                  checked={Boolean(Number(editingPost.isFeatured ?? 0))}
                  onChange={(e) => setEditingPost({ ...editingPost, isFeatured: e.target.checked ? 1 : 0 })}
                  className="size-4 rounded border-slate-300 text-[#0284c7]"
                />
                <span className="text-xs font-bold text-[#0b2347]">Feature prominently on Homepage &amp; Archives</span>
              </label>
            </div>

            <div className="mt-6 flex justify-end gap-2.5 border-t border-slate-200 pt-4">
              <button type="button" onClick={() => setEditingPost(null)} className="button-secondary text-xs">
                Cancel
              </button>
              <button type="button" onClick={handleSaveEdit} disabled={updatingPost} className="button-primary text-xs">
                {updatingPost ? "Saving…" : "Save Changes"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 1. Manual URL Import & Live Preview Studio */}
      <section className="admin-panel">
        <div className="admin-panel-heading">
          <div>
            <p className="eyebrow text-[#0284c7]">Content Import Studio</p>
            <h3>Import Verified Content from Approved URLs</h3>
          </div>
          <span className="rounded-full bg-[#e0f2fe] px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#0284c7]">
            Duplicate Protected
          </span>
        </div>
        <p className="admin-muted mt-2">
          Paste a verified YouTube video, MINEDUC/REB/Partner news article, or social post URL. Inspect extracts metadata cleanly when allowed; login-walled platforms prompt manual verification fields with original source links preserved.
        </p>

        <div className="mt-4 flex flex-wrap gap-2.5">
          <div className="relative flex-1 min-w-[260px]">
            <Link2 className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <input
              type="url"
              value={importForm.postUrl}
              onChange={(e) => setImportForm({ ...importForm, postUrl: e.target.value })}
              placeholder="https://www.youtube.com/watch?v=… or https://www.mineduc.gov.rw/…"
              className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm outline-none focus:border-[#0098d9]"
            />
          </div>
          <button
            type="button"
            onClick={handleInspectUrl}
            disabled={inspecting}
            className="button-secondary text-xs"
          >
            {inspecting ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
            {inspecting ? "Inspecting…" : "Inspect & Preview URL"}
          </button>
        </div>

        {duplicateWarning && (
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-800">
            <AlertTriangle className="size-4 shrink-0 text-rose-600" />
            <span>{duplicateWarning}</span>
          </div>
        )}
        {inspectNote && (
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-semibold text-amber-900">
            <AlertTriangle className="size-4 shrink-0 text-amber-600" />
            <span>{inspectNote}</span>
          </div>
        )}

        <div className="mt-5 grid gap-5 lg:grid-cols-[1.2fr_0.8fr]">
          <div className="grid gap-3.5 sm:grid-cols-2">
            <label className="block sm:col-span-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Title / Headline *</span>
              <input
                value={importForm.title}
                onChange={(e) => setImportForm({ ...importForm, title: e.target.value })}
                placeholder="Verified article, video, or post headline"
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </label>

            <label className="block">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Source Platform</span>
              <select
                value={importForm.platform}
                onChange={(e) => setImportForm({ ...importForm, platform: e.target.value as SocialSourcePlatform })}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                <option value="youtube">YouTube</option>
                <option value="website">Official Website / Partner Article</option>
                <option value="facebook">Facebook</option>
                <option value="instagram">Instagram</option>
                <option value="x">X (Twitter)</option>
                <option value="tiktok">TikTok</option>
              </select>
            </label>

            <label className="block">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Publication Date</span>
              <input
                type="date"
                value={importForm.publishedAt}
                onChange={(e) => setImportForm({ ...importForm, publishedAt: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </label>

            <label className="block">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Category</span>
              <select
                value={importForm.category}
                onChange={(e) => setImportForm({ ...importForm, category: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                {SOCIAL_ARCHIVE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Destination Section</span>
              <select
                value={importForm.websiteSection}
                onChange={(e) => setImportForm({ ...importForm, websiteSection: e.target.value as WebsiteArchiveSection })}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                {DESTINATION_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Attribution / Source Credit</span>
              <input
                value={importForm.attribution}
                onChange={(e) => setImportForm({ ...importForm, attribution: e.target.value })}
                placeholder="e.g. Official YouTube: @resident_teachers"
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </label>

            <label className="block">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Tag School / Host College</span>
              <select
                value={importForm.schoolName}
                onChange={(e) => setImportForm({ ...importForm, schoolName: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                {SCHOOL_OPTIONS.map((s) => (
                  <option key={s.label} value={s.value}>{s.label}</option>
                ))}
              </select>
            </label>

            <label className="block sm:col-span-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Description / Caption</span>
              <textarea
                rows={3}
                value={importForm.message}
                onChange={(e) => setImportForm({ ...importForm, message: e.target.value })}
                placeholder="Factual description or excerpt preserved from the original source…"
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </label>

            <label className="block sm:col-span-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Hashtags / Keywords</span>
              <input
                value={importForm.tags}
                onChange={(e) => setImportForm({ ...importForm, tags: e.target.value })}
                placeholder="#PTRP, #ModelSchools, #TeacherEducation"
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </label>

            <div className="sm:col-span-2">
              <MediaUploadField
                label="Thumbnail / Photograph Reference"
                value={importForm.thumbnailUrl || importForm.mediaUrl}
                onChange={(url) => setImportForm({ ...importForm, thumbnailUrl: url, mediaUrl: url })}
                defaultAltText={importForm.title || "PTRP social thumbnail"}
                hint="Auto-populated from oEmbed/OpenGraph or replace from Media Library"
              />
            </div>

            <label className="flex items-center gap-2 sm:col-span-2">
              <input
                type="checkbox"
                checked={importForm.isFeatured}
                onChange={(e) => setImportForm({ ...importForm, isFeatured: e.target.checked })}
                className="size-4 rounded border-slate-300 text-[#0284c7]"
              />
              <span className="text-xs font-bold text-[#0b2347]">Feature in Homepage Spotlight</span>
            </label>
          </div>

          {/* Live Embed / Card Preview */}
          <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#0284c7]">Live Preview Before Import</p>
              <div className="mt-3 overflow-hidden rounded-xl border border-slate-200 bg-white">
                {importForm.embedUrl ? (
                  <div className="social-video-frame aspect-video w-full">
                    <iframe
                      src={importForm.embedUrl}
                      title={importForm.title || "Video preview"}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                      referrerPolicy="strict-origin-when-cross-origin"
                      allowFullScreen
                    />
                  </div>
                ) : importForm.thumbnailUrl || importForm.mediaUrl ? (
                  <div className="media-frame aspect-[16/10] w-full bg-[#06142e]">
                    <PublicImage
                      src={importForm.thumbnailUrl || importForm.mediaUrl}
                      alt={importForm.title || "Preview"}
                      className="h-full w-full object-cover"
                    />
                  </div>
                ) : (
                  <div className="flex aspect-[16/10] items-center justify-center bg-slate-100 text-xs font-semibold text-slate-400">
                    Thumbnail or Embed Preview
                  </div>
                )}
                <div className="p-4">
                  <div className="flex items-center justify-between text-[11px] font-bold">
                    <span style={{ color: platformColor[importForm.platform] || "#0284c7" }}>
                      {platformLabels[importForm.platform] || importForm.platform}
                    </span>
                    <span className="text-slate-400">{importForm.publishedAt || "No date"}</span>
                  </div>
                  <h4 className="mt-1.5 text-sm font-extrabold text-[#0b2347]">
                    {importForm.title || "Imported Content Title"}
                  </h4>
                  <p className="mt-1 line-clamp-3 text-xs leading-relaxed text-slate-600">
                    {importForm.message || "Description or social post excerpt will appear here."}
                  </p>
                  {importForm.attribution && (
                    <p className="mt-2 text-[11px] font-semibold text-slate-400">{importForm.attribution}</p>
                  )}
                </div>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={importing || Boolean(duplicateWarning)}
                onClick={() => handleImportSubmit("pending")}
                className="button-secondary flex-1 text-xs"
              >
                Save as Pending Draft
              </button>
              <button
                type="button"
                disabled={importing || Boolean(duplicateWarning)}
                onClick={() => handleImportSubmit("published")}
                className="button-primary flex-1 text-xs"
              >
                {importing ? "Saving…" : "Approve & Publish"}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Moderation Queue & Published Archive Management */}
      <section className="admin-panel">
        <div className="admin-panel-heading">
          <div>
            <p className="eyebrow text-[#0284c7]">Moderation &amp; Archive Queue</p>
            <h3>{filteredPosts.length} imported record(s)</h3>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold"
            >
              <option value="all">All Statuses</option>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="published">Published</option>
              <option value="rejected">Rejected</option>
              <option value="archived">Archived</option>
            </select>
            <select
              value={platformFilter}
              onChange={(e) => setPlatformFilter(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold"
            >
              <option value="all">All Platforms</option>
              {Object.entries(platformLabels).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold"
            >
              <option value="all">All Categories</option>
              {SOCIAL_ARCHIVE_CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-slate-400" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search archive…"
                className="rounded-lg border border-slate-200 bg-white py-1.5 pl-7 pr-2.5 text-xs"
              />
            </div>
          </div>
        </div>

        <div className="admin-table-wrap mt-4">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Order</th>
                <th>Preview</th>
                <th>Platform &amp; Section</th>
                <th>Category &amp; School</th>
                <th>Status &amp; Approver</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {filteredPosts.length ? (
                filteredPosts.map((row: any, idx: number) => (
                  <tr key={row.id}>
                    <td>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => movePostOrder(idx, -1)}
                          className="rounded border border-slate-200 p-1 text-slate-500 hover:bg-slate-100 disabled:opacity-35"
                          title="Move up"
                        >
                          <ArrowUp className="size-3" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === filteredPosts.length - 1}
                          onClick={() => movePostOrder(idx, 1)}
                          className="rounded border border-slate-200 p-1 text-slate-500 hover:bg-slate-100 disabled:opacity-35"
                          title="Move down"
                        >
                          <ArrowDown className="size-3" />
                        </button>
                      </div>
                    </td>
                    <td className="max-w-sm">
                      <div className="flex items-start gap-2.5">
                        {row.thumbnailUrl || row.mediaUrl ? (
                          <div className="media-frame size-12 shrink-0 rounded-lg bg-[#06142e]">
                            <PublicImage
                              src={row.thumbnailUrl || row.mediaUrl}
                              alt={row.title || ""}
                              className="h-full w-full object-cover"
                              loading="lazy"
                            />
                          </div>
                        ) : row.mediaType === "video" ? (
                          <FileVideo className="mt-1 size-5 shrink-0 text-[#0284c7]" />
                        ) : null}
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            {Boolean(Number(row.isFeatured ?? 0)) && <Star className="size-3.5 fill-amber-400 text-amber-500" />}
                            <strong className="truncate text-xs text-[#0b2347]">{row.title || row.message?.slice(0, 60) || "Untitled"}</strong>
                          </div>
                          <p className="line-clamp-2 text-[11px] text-slate-500">{row.message}</p>
                          {row.postUrl && (
                            <a
                              href={row.postUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-bold text-[#0284c7] hover:underline"
                            >
                              Original URL <ExternalLink className="size-2.5" />
                            </a>
                          )}
                        </div>
                      </div>
                    </td>
                    <td>
                      <span style={{ color: platformColor[row.platform] || "#0284c7", fontWeight: 700 }} className="text-xs">
                        {platformLabels[row.platform] || row.platform}
                      </span>
                      <span className="block text-[11px] text-slate-500">
                        Section: <strong>{row.websiteSection || "unassigned"}</strong>
                      </span>
                      <span className="block text-[10px] text-slate-400">{formatArchiveDate(row.publishedAt)}</span>
                    </td>
                    <td>
                      <span className="text-xs font-semibold text-slate-700">{row.category || "Uncategorized"}</span>
                      {row.schoolName && <span className="block text-[11px] text-[#0284c7]">{row.schoolName}</span>}
                      {row.attribution && <span className="block text-[10px] text-slate-400">{row.attribution}</span>}
                    </td>
                    <td>
                      <span
                        className={`admin-status ${
                          row.websiteStatus === "approved" || row.websiteStatus === "published"
                            ? "admin-status-published"
                            : "admin-status-draft"
                        }`}
                      >
                        {row.websiteStatus}
                      </span>
                      {row.approverName && <span className="mt-1 block text-[10px] text-slate-400">By {row.approverName}</span>}
                    </td>
                    <td className="admin-row-actions">
                      {moderateId === row.id ? (
                        <div className="admin-moderate-form justify-end">
                          <select
                            value={moderateAction}
                            onChange={(e) => setModerateAction(e.target.value as any)}
                            className="admin-mod-select"
                          >
                            <option value="approve">Approve</option>
                            <option value="publish">Publish to…</option>
                            <option value="reject">Reject</option>
                            <option value="archive">Archive</option>
                          </select>
                          {moderateAction === "publish" && (
                            <select
                              value={publishSection}
                              onChange={(e) => setPublishSection(e.target.value as WebsiteArchiveSection)}
                              className="admin-mod-select"
                            >
                              {DESTINATION_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value}>{opt.value}</option>
                              ))}
                            </select>
                          )}
                          <button
                            type="button"
                            className="admin-table-action"
                            onClick={() => doModerate(row.id, moderateAction)}
                            disabled={moderating}
                          >
                            {moderating ? "…" : "Apply"}
                          </button>
                          <button type="button" className="admin-table-action" onClick={() => setModerateId(null)}>
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex flex-wrap justify-end gap-1.5">
                          <button
                            type="button"
                            className="admin-table-action"
                            onClick={() => setEditingPost({ ...row })}
                          >
                            <Pencil className="size-3" /> Edit
                          </button>
                          <button
                            type="button"
                            className="admin-table-action"
                            onClick={() => {
                              setModerateId(row.id);
                              setModerateAction("publish");
                              setPublishSection((row.websiteSection || "videos") as WebsiteArchiveSection);
                            }}
                          >
                            <CheckCircle2 className="size-3" /> Moderate
                          </button>
                          <button
                            type="button"
                            className="admin-table-action admin-danger"
                            onClick={() => setDeletePostTarget(row)}
                          >
                            <Trash2 className="size-3" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="admin-empty">
                    No social or web archive items match the current filter. Use &ldquo;Import Verified Content&rdquo; above or connect YouTube to sync automatically.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* 3. Official Channel Integration & Automated Sync */}
      <section className="admin-panel admin-editor">
        <div className="admin-panel-heading">
          <div>
            <p className="eyebrow text-[#0284c7]">Official PTRP Channels &amp; Sync</p>
            <h3>Channel Sync Capabilities &amp; Account Connection</h3>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="button-secondary text-xs" onClick={prefillOfficialYouTube}>
              Quick-Fill Official YouTube
            </button>
            <button type="button" className="button-primary text-xs" onClick={() => setShowConnect((v) => !v)}>
              {showConnect ? "Close Form" : "Connect Account"} <Plus className="size-4" />
            </button>
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {officialChannelsStatus.map((ch) => (
            <div key={ch.key} className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <strong className="text-[#0b2347]">{ch.label} ({ch.handle})</strong>
                <a href={ch.url} target="_blank" rel="noreferrer" className="text-[#0284c7] hover:underline">
                  <ArrowUpRight className="size-3.5" />
                </a>
              </div>
              <p className="mt-1.5 text-[11px] leading-relaxed text-slate-600">{ch.statusNote}</p>
            </div>
          ))}
        </div>

        {showConnect && (
          <div className="mt-5">
            <A4AdminFormWrapper
              formCode="PTRP-ADM-SOC"
              formType="admin_social"
              title="Social Platform Integration Authorization"
              draftStorageKey="admin_social_connect"
              onSaveDraftPayload={connectForm}
              onClear={() =>
                setConnectForm({
                  platform: "",
                  accountId: "",
                  accountName: "",
                  pageId: "",
                  accessToken: "",
                  refreshToken: "",
                  tokenExpiresAt: "",
                  syncSchedule: "daily",
                })
              }
              onSubmit={submitConnect}
              submitting={connecting}
              submitLabel="Save Connection"
              pdfSections={() => [
                {
                  title: "Platform Connection Record",
                  fields: [
                    { label: "Platform", value: connectForm.platform },
                    { label: "Account / Channel ID", value: connectForm.accountId },
                    { label: "Account Name", value: connectForm.accountName },
                    { label: "Sync Schedule", value: connectForm.syncSchedule },
                  ],
                },
              ]}
            >
              <A4Section number={1} title="Platform Account & Sync Schedule Configuration">
                <A4FieldGrid columns={2}>
                  <A4Select
                    label="Platform"
                    required
                    value={connectForm.platform}
                    onChange={(v) => setConnectForm({ ...connectForm, platform: v })}
                    options={[
                      { value: "youtube", label: "YouTube (Atom RSS + API v3)" },
                      { value: "facebook", label: "Facebook (Meta Graph API)" },
                      { value: "instagram", label: "Instagram (Instagram Graph API)" },
                      { value: "tiktok", label: "TikTok (Business API)" },
                    ]}
                  />
                  <A4Input
                    label="Account / Channel ID"
                    required
                    value={connectForm.accountId}
                    onChange={(v) => setConnectForm({ ...connectForm, accountId: v })}
                    placeholder="e.g. UClCmCc9jSmFdkmw52hXUpSg"
                  />
                  <A4Input
                    label="Account Name"
                    required
                    value={connectForm.accountName}
                    onChange={(v) => setConnectForm({ ...connectForm, accountName: v })}
                    placeholder="Display name"
                  />
                  <A4Select
                    label="Automatic Sync Schedule"
                    value={connectForm.syncSchedule}
                    onChange={(v) => setConnectForm({ ...connectForm, syncSchedule: v })}
                    options={[
                      { value: "manual", label: "Manual Sync Only" },
                      { value: "hourly", label: "Hourly Sync" },
                      { value: "daily", label: "Daily Sync (Recommended)" },
                      { value: "weekly", label: "Weekly Sync" },
                    ]}
                  />
                  <A4Input
                    label="Page ID (Facebook only)"
                    value={connectForm.pageId}
                    onChange={(v) => setConnectForm({ ...connectForm, pageId: v })}
                    placeholder="Facebook Page ID"
                  />
                  <A4Input
                    label="Access Token (optional for YouTube RSS)"
                    type="password"
                    value={connectForm.accessToken}
                    onChange={(v) => setConnectForm({ ...connectForm, accessToken: v })}
                    placeholder="••••••••"
                  />
                </A4FieldGrid>
              </A4Section>
            </A4AdminFormWrapper>
          </div>
        )}
      </section>

      <section className="admin-panel">
        <div className="admin-panel-heading">
          <div>
            <p className="eyebrow text-[#0284c7]">Connected Accounts</p>
            <h3>{accounts.length} connected platform(s)</h3>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="button-primary text-xs" onClick={() => onSync()} disabled={syncing}>
              <RefreshCw className={`size-4 ${syncing ? "animate-spin" : ""}`} />
              {syncing ? "Syncing…" : "Sync All"}
            </button>
            <button type="button" className="button-secondary text-xs" onClick={onRefresh}>
              Refresh
            </button>
          </div>
        </div>
        <div className="admin-table-wrap mt-3">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Platform</th>
                <th>Account</th>
                <th>Schedule</th>
                <th>Status</th>
                <th>Last Sync</th>
                <th>Sync Note</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {accounts.length ? (
                accounts.map((row: any) => (
                  <tr key={row.id}>
                    <td>
                      <span style={{ color: platformColor[row.platform] || "#0098d9", fontWeight: 700 }}>
                        {platformLabels[row.platform] || row.platform}
                      </span>
                    </td>
                    <td>
                      <strong>{row.accountName}</strong>
                      <span className="block text-[11px] text-slate-400">{row.accountId}</span>
                    </td>
                    <td className="text-xs font-semibold capitalize text-slate-600">{row.syncSchedule || "daily"}</td>
                    <td>
                      <span className={`admin-status ${row.status === "connected" ? "admin-status-published" : "admin-status-draft"}`}>
                        {row.status}
                      </span>
                    </td>
                    <td>{row.lastSyncAt ? formatArchiveDate(row.lastSyncAt) : "Never"}</td>
                    <td className="max-w-xs text-xs text-slate-500">{row.syncError || "Ready"}</td>
                    <td className="admin-row-actions">
                      <button
                        type="button"
                        className="admin-table-action"
                        onClick={() => onSync(row.id)}
                        disabled={syncing}
                      >
                        <RefreshCw className="size-3" /> Sync
                      </button>
                      <button
                        type="button"
                        className="admin-table-action admin-danger"
                        onClick={() => setDisconnectTarget(row)}
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="admin-empty">
                    No connected social media accounts yet. Click &ldquo;Quick-Fill Official YouTube&rdquo; to connect @resident_teachers.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="admin-panel">
          <div className="admin-panel-heading">
            <div>
              <p className="eyebrow text-[#0284c7]">Sync History</p>
              <h3>{syncLogs.length} sync run(s)</h3>
            </div>
          </div>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Platform</th>
                  <th>Status</th>
                  <th>Imported</th>
                  <th>Started</th>
                </tr>
              </thead>
              <tbody>
                {syncLogs.length ? (
                  syncLogs.slice(0, 8).map((row: any) => (
                    <tr key={row.id}>
                      <td>{platformLabels[row.platform] || row.platform}</td>
                      <td>
                        <span className={`admin-status ${row.status === "success" ? "admin-status-published" : "admin-status-draft"}`}>
                          {row.status}
                        </span>
                      </td>
                      <td className="tabular-nums">{row.recordsImported}</td>
                      <td>{row.startedAt ? formatArchiveDate(row.startedAt) : "—"}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={4} className="admin-empty">
                      No sync history recorded yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="admin-panel">
          <div className="admin-panel-heading">
            <div>
              <p className="eyebrow text-[#0284c7]">Server Configuration</p>
              <h3>Platform API Status</h3>
            </div>
          </div>
          <p className="admin-muted mt-3">
            Configure OAuth credentials in server-side <code>config.php</code> or environment variables. YouTube sync works automatically via public Atom RSS even without a Data API v3 key.
          </p>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Platform</th>
                  <th>Integration Method</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {[
                  { label: "YouTube", color: "#dc2626", cred: "Atom Feed + Optional API Key", ok: ytConnected || true, statusText: ytConnected ? "Connected" : "RSS Ready" },
                  { label: "Facebook", color: "#1877f2", cred: "App ID + App Secret", ok: fbConnected, statusText: fbConnected ? "Connected" : "OAuth / URL Import" },
                  { label: "Instagram", color: "#e1306c", cred: "App ID + App Secret", ok: igConnected, statusText: igConnected ? "Connected" : "OAuth / URL Import" },
                  { label: "TikTok", color: "#0f172a", cred: "Business API / URL Import", ok: tkConnected, statusText: tkConnected ? "Connected" : "URL Import" },
                ].map((p) => (
                  <tr key={p.label}>
                    <td>
                      <span style={{ color: p.color, fontWeight: 700 }}>{p.label}</span>
                    </td>
                    <td>{p.cred}</td>
                    <td>
                      <span className={`admin-status ${p.ok ? "admin-status-published" : "admin-status-draft"}`}>
                        {p.statusText}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
