import { useAuth } from "@/_core/hooks/useAuth";
import { apiRequest, queryKeys, resolveMediaUrl, useApiQuery } from "@/lib/api";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  AlertCircle,
  Archive,
  ArrowDown,
  ArrowUp,
  BarChart3,
  Bell,
  BookOpen,
  Briefcase,
  Building2,
  CalendarRange,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileText,
  GraduationCap,
  GripVertical,
  HeartHandshake,
  ImagePlus,
  KeyRound,
  LayoutDashboard,
  LayoutGrid,
  List,
  Loader2,
  LogOut,
  Mail,
  MailOpen,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Plus,
  RefreshCw,
  School,
  Search,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trash2,
  UploadCloud,
  UserCog,
  UserRound,
  UsersRound,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { SocialManager } from "./SocialManager";
import { CmsPageRenderer, parseCmsPageLayout, type CmsPageSection } from "@/components/ptrp/CmsPageRenderer";
import { PublicImage } from "@/components/ptrp/PublicImage";
import { BrandMark } from "@/components/ptrp/BrandMark";
import { ConfirmDialog } from "@/components/ptrp/DesignSystem";
import { defaultPageBannerConfig } from "@/components/ptrp/PageHero";
import { WebsiteAppearanceManager } from "@/components/ptrp/WebsiteAppearanceManager";
import { AdminFormSubmissionsPanel } from "@/components/ptrp/AdminFormSubmissionsPanel";
import { ImpactManager, PartnersManager, ResourcesManager } from "@/components/ptrp/AdminCmsModules";
import { AdminResidentApplicationsPanel } from "@/components/ptrp/AdminResidentApplicationsPanel";
import { AdminEmailCenterPanel } from "@/components/ptrp/AdminEmailCenterPanel";
import { AdminBestPracticesModerationPanel } from "@/components/ptrp/AdminBestPracticesModerationPanel";
import { resolveAdminBackground } from "@/components/ptrp/adminBackgrounds";
import { HoverPreviewImage } from "@/components/ptrp/HoverPreviewImage";
import { AdminDashboardCharts } from "@/components/ptrp/AdminDashboardCharts";
import { AuditLogsPanel, StakeholdersManager } from "@/components/ptrp/AdminPeopleHub";
import { CohortsManager, MentorshipsManager } from "@/components/ptrp/AdminProgramModules";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AlumniManager,
  AnalyticsPanel,
  GalleryManager,
  NavigationManager,
  NewsManager,
  NotificationsPanel,
  PracticesManager,
  ResidentBestPracticesManager,
  ResidentTeachersManager,
  SchoolsManager,
  TeachersManager,
  TeamManager,
  WebsiteSettingsManager,
} from "@/components/ptrp/AdminDirectoryPanels";
import { A4AdminFormWrapper } from "@/components/ptrp/a4/A4AdminFormWrapper";
import { A4FieldGrid, A4Input, A4Section, A4Select, A4Textarea } from "@/components/ptrp/a4/A4Fields";
import { downloadA4FormPdf } from "@/components/ptrp/a4/a4PdfGenerator";

type AdminHubTab =
  | "overview"
  | "teachers-hub"
  | "leadership-hub"
  | "schools-hub"
  | "practices-hub"
  | "website-hub"
  | "media-hub"
  | "admin-hub";

type AdminTab =
  | "overview"
  | "form-submissions"
  | "contact-messages"
  | "email-center"
  | "notifications"
  | "analytics"
  | "content"
  | "banners"
  | "appearance"
  | "uploads"
  | "navigation"
  | "schools"
  | "cohorts"
  | "mentorships"
  | "teachers"
  | "alumni"
  | "news"
  | "gallery"
  | "practices"
  | "impact"
  | "partners"
  | "resources"
  | "social"
  | "coordinators"
  | "mentors"
  | "stakeholders"
  | "resident-teachers"
  | "resident-best-practices"
  | "settings"
  | "users"
  | "audit-logs";

const SUBTAB_TO_HUB: Record<AdminTab, AdminHubTab> = {
  overview: "overview",
  "resident-teachers": "teachers-hub",
  alumni: "teachers-hub",
  teachers: "teachers-hub",
  coordinators: "leadership-hub",
  mentors: "leadership-hub",
  stakeholders: "leadership-hub",
  mentorships: "leadership-hub",
  schools: "schools-hub",
  cohorts: "schools-hub",
  "resident-best-practices": "practices-hub",
  practices: "practices-hub",
  impact: "practices-hub",
  content: "website-hub",
  news: "website-hub",
  resources: "website-hub",
  partners: "website-hub",
  banners: "website-hub",
  navigation: "website-hub",
  uploads: "media-hub",
  gallery: "media-hub",
  social: "media-hub",
  "contact-messages": "admin-hub",
  "email-center": "admin-hub",
  notifications: "admin-hub",
  users: "admin-hub",
  analytics: "admin-hub",
  appearance: "admin-hub",
  settings: "admin-hub",
  "audit-logs": "admin-hub",
  "form-submissions": "admin-hub",
};

const HUB_DEFAULT_SUBTAB: Record<AdminHubTab, AdminTab> = {
  overview: "overview",
  "teachers-hub": "resident-teachers",
  "leadership-hub": "coordinators",
  "schools-hub": "schools",
  "practices-hub": "resident-best-practices",
  "website-hub": "content",
  "media-hub": "uploads",
  "admin-hub": "contact-messages",
};

const HUB_SUBTABS: Record<AdminHubTab, Array<{ id: AdminTab; label: string }>> = {
  overview: [],
  "teachers-hub": [
    { id: "resident-teachers", label: "Residents & Registrations" },
    { id: "alumni", label: "Alumni Directory" },
    { id: "teachers", label: "Legacy Applications" },
  ],
  "leadership-hub": [
    { id: "coordinators", label: "Coordinators" },
    { id: "mentors", label: "Mentors" },
    { id: "stakeholders", label: "Stakeholders & Roles" },
    { id: "mentorships", label: "Mentorship Pairings" },
  ],
  "schools-hub": [
    { id: "schools", label: "Model Schools" },
    { id: "cohorts", label: "Residency Cohorts" },
  ],
  "practices-hub": [
    { id: "resident-best-practices", label: "Best Practices Review" },
    { id: "practices", label: "Published Guides" },
    { id: "impact", label: "Impact & Outcomes" },
  ],
  "website-hub": [
    { id: "content", label: "Pages & Sections" },
    { id: "news", label: "News & Announcements" },
    { id: "resources", label: "Teaching Resources" },
    { id: "partners", label: "Partners" },
    { id: "banners", label: "Homepage & Banners" },
    { id: "navigation", label: "Navigation Menus" },
  ],
  "media-hub": [
    { id: "uploads", label: "Media Library (Batch >5)" },
    { id: "gallery", label: "Photo Gallery" },
    { id: "social", label: "Videos & Social Feeds" },
  ],
  "admin-hub": [
    { id: "contact-messages", label: "Contact Messages" },
    { id: "email-center", label: "Email & Communications" },
    { id: "notifications", label: "Notifications" },
    { id: "users", label: "Users & Permissions" },
    { id: "analytics", label: "Reports & Analytics" },
    { id: "appearance", label: "Appearance & Backgrounds" },
    { id: "settings", label: "General Settings" },
    { id: "audit-logs", label: "Audit Logs" },
    { id: "form-submissions", label: "A4 Form Archive" },
  ],
};

type UserRole = "user" | "coordinator" | "mentor" | "editor" | "admin" | "super_admin";

const starterPages = [
  { slug: "home", title: "PTR Alumni Network home", summary: "Hero, program snapshot, and homepage narrative", body: "Keep this record for the public homepage." },
  { slug: "about", title: "About PTR Alumni Network", summary: "Program background, mission, values, and approach", body: "Add the verified program background here." },
  { slug: "network", title: "Our Network", summary: "Resident teachers and model schools", body: "Add approved network details here." },
  { slug: "impact", title: "Impact and evidence", summary: "Verified indicators and demonstrated outcomes", body: "Only publish verified indicators, reporting dates, sources, and evidence-aware outcome language here." },
];

const cmsPageCatalog = [
  { slug: "home", label: "Homepage", title: "Celebrating Excellence in Teacher Education" },
  { slug: "about", label: "About", title: "About the Program" },
  { slug: "network", label: "Model schools", title: "Our 17 model schools" },
  { slug: "impact", label: "Impact", title: "From Residents to Education Leaders" },
  { slug: "news", label: "News", title: "What We Are Doing" },
  { slug: "gallery", label: "Gallery", title: "Our Journey in Pictures and Videos" },
  { slug: "alumni", label: "Alumni", title: "Meet Our Alumni" },
  { slug: "resources", label: "Resources", title: "Learn, Teach, Share" },
  { slug: "partners", label: "Partners", title: "Together, We Make Teachers Matter" },
  { slug: "contact", label: "Contact", title: "Join the PTR Alumni Network" },
  { slug: "team", label: "Program team", title: "PTRP Program Coordinators & Mentors" },
  { slug: "residents", label: "Resident teachers", title: "Resident Teachers" },
  { slug: "register-resident", label: "Resident registration", title: "Register as a Resident Teacher" },
];

const bannerCatalog = [
  { slug: "home", label: "Homepage", imageUrl: defaultPageBannerConfig.home.src },
  { slug: "about", label: "About", imageUrl: defaultPageBannerConfig.about.src },
  { slug: "network", label: "Model schools", imageUrl: defaultPageBannerConfig.network.src },
  { slug: "impact", label: "Impact", imageUrl: defaultPageBannerConfig.impact.src },
  { slug: "news", label: "News", imageUrl: defaultPageBannerConfig.news.src },
  { slug: "gallery", label: "Gallery", imageUrl: defaultPageBannerConfig.gallery.src },
  { slug: "alumni", label: "Alumni", imageUrl: defaultPageBannerConfig.alumni.src },
  { slug: "resources", label: "Resources", imageUrl: defaultPageBannerConfig.resources.src },
  { slug: "partners", label: "Partners", imageUrl: defaultPageBannerConfig.partners.src },
  { slug: "contact", label: "Contact", imageUrl: defaultPageBannerConfig.contact.src },
  { slug: "team", label: "Program team", imageUrl: defaultPageBannerConfig.team?.src ?? "gallery/gallery-05.jpg" },
  { slug: "residents", label: "Resident teachers", imageUrl: defaultPageBannerConfig.residents?.src ?? "gallery/gallery-08.jpg" },
  { slug: "register-resident", label: "Resident registration", imageUrl: defaultPageBannerConfig["register-resident"]?.src ?? "gallery/gallery-03.jpg" },
];

const emptyCmsLayout = JSON.stringify({
  eyebrow: "PTR Alumni Network",
  heroImage: "",
  heroImageAlt: "",
  sections: [{ type: "text", title: "Welcome", body: "Add approved page content here." }],
}, null, 2);

const TAB_TITLES: Record<AdminTab, { title: string; subtitle: string; group: string }> = {
  overview: { title: "Dashboard Overview", subtitle: "Real-time programme KPIs, school/district analytics charts, and recent operations.", group: "Workspace" },
  "resident-teachers": { title: "Residents & Applications", subtitle: "Review public applications, approve profiles, edit cohorts, and manage residents.", group: "People" },
  coordinators: { title: "Program Coordinators", subtitle: "Manage PTRP TTC coordinators, preview cards, and control portal access.", group: "People" },
  mentors: { title: "Program Mentors", subtitle: "Manage school mentors, specializations, visibility, and portal accounts.", group: "People" },
  stakeholders: { title: "Leadership & Stakeholders", subtitle: "Manage custom stakeholder categories, school heads, facilitators, and partners.", group: "People" },
  alumni: { title: "Alumni Directory", subtitle: "Standalone alumni records synced alongside graduated residents.", group: "People" },
  teachers: { title: "Teacher Applications", subtitle: "Review standalone educator applications.", group: "People" },
  schools: { title: "Model Schools", subtitle: "Manage TTC-partner model schools and interactive map pins.", group: "Program" },
  cohorts: { title: "Residency Cohorts", subtitle: "Organize annual PTRP cohorts, TTC host campuses, dates, and intakes.", group: "Program" },
  "resident-best-practices": { title: "Best Practices Review", subtitle: "Moderate, approve, and publish classroom educator innovations.", group: "Program" },
  practices: { title: "Published Practices", subtitle: "Publish approved teaching guides and practice summaries.", group: "Program" },
  mentorships: { title: "Mentorship Assignments", subtitle: "Pair mentors with resident teachers across demonstration model schools.", group: "Program" },
  content: { title: "Pages & Sections", subtitle: "Visual section builder and publication overrides for public routes.", group: "Website" },
  banners: { title: "Homepage & Page Banners", subtitle: "Manage hero photography, focal framing, alt text, and live preview overlays.", group: "Website" },
  news: { title: "News & Announcements", subtitle: "Draft, preview, and publish official network articles and announcements.", group: "Website" },
  gallery: { title: "Photo & Album Gallery", subtitle: "Curate approved albums, captions, and visual stories.", group: "Website" },
  social: { title: "Videos & Social Feeds", subtitle: "Manage embedded videos, social channels, and synced posts.", group: "Website" },
  resources: { title: "Teaching Resources", subtitle: "Upload and organize downloadable guides, templates, and handbooks.", group: "Website" },
  partners: { title: "Programme Partners", subtitle: "Manage partner institutions, logos, roles, and links.", group: "Website" },
  impact: { title: "Impact & Achievements", subtitle: "Manage verified programme milestones, statistics, and outcomes.", group: "Website" },
  navigation: { title: "Navigation Menus", subtitle: "Organize top-level links and nested menu items.", group: "Website" },
  "contact-messages": { title: "Contact Messages", subtitle: "Protected visitor and institutional correspondence with honest delivery telemetry.", group: "Administration" },
  "email-center": { title: "Email & Communications", subtitle: "Add recipient email addresses and send messages from primaryteachingteacher100@gmail.com.", group: "Administration" },
  notifications: { title: "System Notifications", subtitle: "Registration alerts, form submissions, and publishing logs.", group: "Administration" },
  uploads: { title: "Media Library", subtitle: "Multi-file batch uploads (>5 files), folders, focal points, and asset moderation.", group: "Administration" },
  analytics: { title: "Reports & Analytics", subtitle: "Recorded route engagement and traffic trends across public pages.", group: "Administration" },
  appearance: { title: "Appearance & Backgrounds", subtitle: "Configure multi-slide public hero carousels and admin glassmorphism page backgrounds.", group: "Administration" },
  users: { title: "User Roles & Permissions", subtitle: "Manage portal accounts, coordinator/mentor/editor/admin roles, and security resets.", group: "Administration" },
  settings: { title: "General Settings", subtitle: "Configure brand identity, public contact info, and SEO metadata.", group: "Administration" },
  "audit-logs": { title: "Audit Logs", subtitle: "Inspect searchable administrative actions and CMS changes across modules.", group: "Administration" },
  "form-submissions": { title: "A4 Form Archive", subtitle: "Review official submitted A4 forms, attachments, signatures, and export verified PDFs.", group: "Administration" },
};

/* -------------------------------------------------------------------------- */
/* Login Screen                                                               */
/* -------------------------------------------------------------------------- */

function AdminLoginForm() {
  const { login } = useAuth();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!identifier.trim()) {
      setError("Please enter your email address or username.");
      return;
    }
    if (!password) {
      setError("Please enter your password.");
      return;
    }
    setLoading(true);
    try {
      const u = await login({ identifier: identifier.trim(), password });
      if (u.role === "super_admin") toast.success("Super administrator access confirmed.");
      else if (u.role === "admin") toast.success("Welcome back. Opening the Admin Dashboard.");
      else if (u.role === "editor") toast.success("Content editor session verified.");
      else setError("Your account does not have editor or administrator privileges.");
    } catch (err: any) {
      setError(err?.message || "We could not sign you in. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="admin-access relative isolate overflow-hidden">
      <div className="pointer-events-none fixed inset-0 -z-10" aria-hidden="true">
        <PublicImage
          src="/admin-bg/dashboard.svg"
          alt="PTR Alumni Network educators"
          className="h-full w-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-[linear-gradient(135deg,rgba(4,14,33,0.72)_0%,rgba(9,29,62,0.58)_55%,rgba(11,40,77,0.54)_100%)] backdrop-blur-[2px]" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_80%_20%,rgba(0,152,217,0.22),transparent_45%)]" />
      </div>

      <div className="glass-panel w-full max-w-[440px] border border-cyan-400/25 bg-[#0b162a]/90 p-7 text-white shadow-2xl backdrop-blur-xl sm:p-9">
        <div className="flex flex-col items-center text-center">
          <BrandMark compact light asLink={false} />
          <h1 className="font-display mt-5 text-2xl font-extrabold text-white">PTRP Admin Workspace</h1>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
            Authorized access for PTR Alumni Network editors and administrators.
          </p>
        </div>

        {error && (
          <div role="alert" className="mt-5 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-800">
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-rose-600" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate aria-busy={loading} className="mt-6 space-y-4">
          <div>
            <label htmlFor="admin-login-identifier" className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600">
              Email or Username
            </label>
            <input
              id="admin-login-identifier"
              type="text"
              inputMode="email"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="you@example.com or username"
              autoComplete="username"
              disabled={loading}
              className="field-input"
            />
          </div>

          <div>
            <label htmlFor="admin-login-password" className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600">
              Password
            </label>
            <div className="relative">
              <input
                id="admin-login-password"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                autoComplete="current-password"
                disabled={loading}
                className="field-input pr-20"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-bold text-[#0284c7] hover:bg-sky-50"
              >
                {showPassword ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>
          </div>

          <button type="submit" disabled={loading} className="button-primary w-full py-3 text-xs">
            {loading ? <><Loader2 className="size-4 animate-spin" /> Signing In…</> : <><ShieldCheck className="size-4" /> Sign In to Workspace</>}
          </button>
        </form>

        <div className="mt-5 flex items-center justify-between border-t border-slate-200/80 pt-4 text-xs">
          <a href={import.meta.env.BASE_URL} className="font-bold text-[#0284c7] hover:underline">
            ← Return to public site
          </a>
          <span className="text-slate-400">Signed HttpOnly Cookie</span>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Main Admin Dashboard Component                                             */
/* -------------------------------------------------------------------------- */

export default function AdminDashboard() {
  const { user, loading: authLoading, logout } = useAuth();
  const [hub, setHub] = useState<AdminHubTab>("overview");
  const [tab, setTab] = useState<AdminTab>("overview");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [navSearch, setNavSearch] = useState("");
  const [notifPopoverOpen, setNotifPopoverOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [quickCreateOpen, setQuickCreateOpen] = useState(false);
  const [registerResidentSignal, setRegisterResidentSignal] = useState(0);
  const [emailPrefill, setEmailPrefill] = useState<{ to: string; subject: string } | null>(null);
  const [editing, setEditing] = useState<number | null>(null);
  const [contentForm, setContentForm] = useState({ slug: "", title: "", summary: "", body: "", status: "draft" as "draft" | "published" });
  const [deleteContentTarget, setDeleteContentTarget] = useState<any | null>(null);
  const [uploadAlt, setUploadAlt] = useState("");
  const [uploadFolder, setUploadFolder] = useState("general");
  const [uploadAssignedPage, setUploadAssignedPage] = useState("");
  const [batchProgress, setBatchProgress] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const isAdmin = user?.role === "admin" || user?.role === "super_admin";
  const isSuperAdmin = user?.role === "super_admin";
  const isEditor = user?.role === "editor";
  const canManageContent = isAdmin || isEditor;
  const queryClient = useQueryClient();

  useEffect(() => {
    setHub(isAdmin ? "overview" : "website-hub");
    setTab(isAdmin ? "overview" : "content");
  }, [isAdmin]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setQuickCreateOpen(false);
        setNotifPopoverOpen(false);
        setProfileMenuOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const overview = useApiQuery<any>(queryKeys.adminOverview, "admin/overview", isAdmin);
  const recentUpdates = useApiQuery<any[]>(queryKeys.adminRecentUpdates, "admin/recent-updates", isAdmin);
  const content = useApiQuery<any[]>(queryKeys.adminContent, "admin/content", canManageContent);
  const pageBanners = useApiQuery<any[]>(queryKeys.adminPageBanners, "admin/banners", canManageContent);
  const media = useApiQuery<any[]>(queryKeys.adminMedia, "admin/media", canManageContent);
  const notifications = useApiQuery<any[]>(queryKeys.adminNotifications, "admin/notifications", isAdmin);
  const contactMessages = useApiQuery<any[]>(queryKeys.adminContactMessages, "admin/contact-messages", isAdmin);
  const analytics = useApiQuery<any>(queryKeys.adminAnalytics, "admin/analytics", isAdmin);

  const invalidate = (key: readonly unknown[]) => queryClient.invalidateQueries({ queryKey: key });

  const markNotificationRead = useMutation({
    mutationFn: (id: number) => apiRequest(`admin/notifications/${id}/read`, { method: "PATCH" }),
    onSuccess: async () => { await invalidate(queryKeys.adminNotifications); },
    onError: (error: Error) => toast.error(error.message),
  });
  const markAllNotificationsRead = useMutation({
    mutationFn: () => apiRequest("admin/notifications/read-all", { method: "POST" }),
    onSuccess: async () => { await invalidate(queryKeys.adminNotifications); },
    onError: (error: Error) => toast.error(error.message),
  });
  const markContactMessageRead = useMutation({
    mutationFn: (id: number) => apiRequest(`admin/contact-messages/${id}/read`, { method: "PATCH" }),
    onSuccess: async () => { await invalidate(queryKeys.adminContactMessages); },
    onError: (error: Error) => toast.error(error.message),
  });
  const retryContactMessage = useMutation({
    mutationFn: (id: number) => apiRequest<{ deliveryStatus: string; message: string }>(`admin/contact-messages/${id}/retry`, { method: "POST" }),
    onSuccess: async (result) => { (result.deliveryStatus === "sent" ? toast.success : toast.error)(result.message); await invalidate(queryKeys.adminContactMessages); },
    onError: (error: Error) => toast.error(error.message),
  });
  const deleteContactMessage = useMutation({
    mutationFn: (id: number) => apiRequest(`admin/contact-messages/${id}`, { method: "DELETE" }),
    onSuccess: async () => { toast.success("Contact message deleted"); await invalidate(queryKeys.adminContactMessages); },
    onError: (error: Error) => toast.error(error.message),
  });

  const users = useApiQuery<any[]>(queryKeys.adminUsers, "admin/users", isAdmin);
  const schools = useApiQuery<any[]>(queryKeys.adminSchools, "admin/schools", isAdmin);
  const teachers = useApiQuery<any[]>(queryKeys.adminTeachers, "admin/teachers", isAdmin);
  const alumni = useApiQuery<any[]>(queryKeys.adminAlumni, "admin/alumni", isAdmin);
  const news = useApiQuery<any[]>(queryKeys.adminNews, "admin/news", isAdmin);
  const gallery = useApiQuery<any[]>(queryKeys.adminGallery, "admin/gallery", isAdmin);
  const practices = useApiQuery<any[]>(queryKeys.adminPractices, "admin/best-practices", isAdmin);
  const socialAccounts = useApiQuery<any[]>(queryKeys.adminSocialAccounts, "admin/social/accounts", isAdmin);
  const socialPosts = useApiQuery<any[]>(queryKeys.adminSocialPosts, "admin/social/posts?status=all", isAdmin);
  const socialSyncLogs = useApiQuery<any[]>(queryKeys.adminSocialSyncLogs, "admin/social/sync-logs", isAdmin);
  const coordinators = useApiQuery<any[]>(queryKeys.adminCoordinators, "admin/coordinators", isAdmin);
  const mentors = useApiQuery<any[]>(queryKeys.adminMentors, "admin/mentors", isAdmin);
  const cohorts = useApiQuery<any[]>(queryKeys.adminCohorts, "admin/cohorts", isAdmin);
  const residentTeachers = useQuery({
    queryKey: queryKeys.adminResidentTeachers,
    queryFn: () => apiRequest<any[]>("admin/resident-teachers"),
    enabled: isAdmin,
    refetchInterval: 30_000,
  });
  const residentBestPractices = useApiQuery<any[]>(queryKeys.adminResidentBestPractices, "admin/resident-best-practices", isAdmin);
  const navigation = useApiQuery<any[]>(queryKeys.adminNavigation, "admin/navigation", canManageContent);
  const settings = useApiQuery<any[]>(queryKeys.adminSettings, "admin/settings", isAdmin);
  const userStats = useApiQuery<any>(queryKeys.adminUserStats, "admin/users/stats", isAdmin);
  const activityLogs = useApiQuery<any[]>(queryKeys.adminActivityLogs, "admin/activity-logs", isAdmin);

  const saveContent = useMutation({
    mutationFn: (input: typeof contentForm) => apiRequest("admin/content", { method: "POST", body: input }),
    onSuccess: async (_data, input) => {
      toast.success("Page content saved");
      setEditing(null);
      setContentForm({ slug: "", title: "", summary: "", body: "", status: "draft" });
      await invalidate(queryKeys.adminContent);
      await invalidate(queryKeys.adminOverview);
      await invalidate(queryKeys.publicContent(input.slug));
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const deleteContent = useMutation({
    mutationFn: (row: { id: number; slug: string }) => apiRequest(`admin/content/${row.id}`, { method: "DELETE" }),
    onSuccess: async (_data, row) => {
      toast.success("Page override deleted");
      await invalidate(queryKeys.adminContent);
      await invalidate(queryKeys.adminOverview);
      await invalidate(queryKeys.publicContent(row.slug));
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const saveBanner = useMutation({
    mutationFn: (input: Record<string, unknown>) => apiRequest("admin/banners", { method: "POST", body: input }),
    onSuccess: async (_data, input) => {
      const slug = String(input.slug);
      toast.success("Page banner saved");
      await invalidate(queryKeys.adminPageBanners);
      await invalidate(queryKeys.publicPageBanner(slug));
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const deleteBanner = useMutation({
    mutationFn: (slug: string) => apiRequest(`admin/banners/${slug}`, { method: "DELETE" }),
    onSuccess: async (_data, slug) => {
      toast.success("Page banner reset to its PTRP default");
      await invalidate(queryKeys.adminPageBanners);
      await invalidate(queryKeys.publicPageBanner(slug));
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const saveNavigation = useMutation({
    mutationFn: (input: Record<string, unknown>) => apiRequest("admin/navigation", { method: "POST", body: input }),
    onSuccess: async () => { toast.success("Navigation item saved"); await invalidate(queryKeys.adminNavigation); await invalidate(queryKeys.publicNavigation); },
    onError: (error: Error) => toast.error(error.message),
  });

  const saveSetting = useMutation({
    mutationFn: (input: { settingKey: string; settingValue: string }) => apiRequest("admin/settings", { method: "POST", body: input }),
    onSuccess: async () => { toast.success("Website setting saved"); await invalidate(queryKeys.adminSettings); await invalidate(queryKeys.publicSettings); },
    onError: (error: Error) => toast.error(error.message),
  });

  const uploadMedia = useMutation({
    mutationFn: (input: {
      filename: string;
      mimeType: string;
      size: number;
      base64: string;
      altText: string | null;
      folder?: string;
      title?: string | null;
      assignedPage?: string | null;
    }) => apiRequest("admin/media/upload", { method: "POST", body: input }),
    onSuccess: async () => {
      await invalidate(queryKeys.adminMedia);
      await invalidate(queryKeys.adminOverview);
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const updateMedia = useMutation({
    mutationFn: (input: {
      id: number;
      altText?: string | null;
      status?: "pending" | "approved" | "archived";
      folder?: string;
      title?: string | null;
      caption?: string | null;
      assignedPage?: string | null;
      focalPoint?: string | null;
    }) => {
      const { id, ...body } = input;
      return apiRequest(`admin/media/${id}`, { method: "PUT", body });
    },
    onSuccess: async () => { toast.success("Media updated"); await invalidate(queryKeys.adminMedia); },
    onError: (error: Error) => toast.error(error.message),
  });

  const deleteMedia = useMutation({
    mutationFn: (id: number) => apiRequest(`admin/media/${id}`, { method: "DELETE" }),
    onSuccess: async () => {
      toast.success("Media asset deleted");
      await invalidate(queryKeys.adminMedia);
      await invalidate(queryKeys.adminOverview);
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const setRole = useMutation({ mutationFn: (input: { id: number; role: UserRole }) => apiRequest(`admin/users/${input.id}/role`, { method: "PATCH", body: { role: input.role } }), onSuccess: async () => { toast.success("Role updated"); await invalidate(queryKeys.adminUsers); await invalidate(queryKeys.adminUserStats); }, onError: (error: Error) => toast.error(error.message) });
  const setUserStatus = useMutation({ mutationFn: (input: { id: number; account_status: "active" | "inactive" }) => apiRequest(`admin/users/${input.id}/status`, { method: "PATCH", body: { account_status: input.account_status } }), onSuccess: async () => { toast.success("Account status updated"); await invalidate(queryKeys.adminUsers); await invalidate(queryKeys.adminUserStats); }, onError: (error: Error) => toast.error(error.message) });
  const updateUser = useMutation({ mutationFn: (input: { id: number; name?: string; email?: string; role?: UserRole; account_type?: "public" | "resident_teacher" | "admin"; account_status?: "active" | "inactive" }) => apiRequest(`admin/users/${input.id}`, { method: "PATCH", body: input }), onSuccess: async () => { toast.success("Account updated"); await invalidate(queryKeys.adminUsers); await invalidate(queryKeys.adminUserStats); }, onError: (error: Error) => toast.error(error.message) });
  const createUser = useMutation({ mutationFn: (input: { name: string; email: string; password: string; role: UserRole; account_type: "public" | "resident_teacher" | "admin"; account_status: "active" | "inactive" }) => apiRequest("admin/users", { method: "POST", body: input }), onSuccess: async () => { toast.success("User created successfully"); await invalidate(queryKeys.adminUsers); await invalidate(queryKeys.adminUserStats); }, onError: (error: Error) => toast.error(error.message || "Failed to create user") });
  const deleteUser = useMutation({ mutationFn: (id: number) => apiRequest(`admin/users/${id}`, { method: "DELETE" }), onSuccess: async () => { toast.success("Account deleted"); await invalidate(queryKeys.adminUsers); await invalidate(queryKeys.adminUserStats); await invalidate(queryKeys.adminActivityLogs); }, onError: (error: Error) => toast.error(error.message) });

  const connectAccount = useMutation({ mutationFn: (input: any) => apiRequest("admin/social/accounts", { method: "POST", body: input }), onSuccess: async () => { toast.success("Social account connected"); await invalidate(queryKeys.adminSocialAccounts); await invalidate(queryKeys.adminOverview); }, onError: (error: Error) => toast.error(error.message) });
  const disconnectAccount = useMutation({ mutationFn: (id: number) => apiRequest(`admin/social/accounts/${id}`, { method: "DELETE" }), onSuccess: async () => { toast.success("Social account disconnected"); await invalidate(queryKeys.adminSocialAccounts); await invalidate(queryKeys.adminOverview); }, onError: (error: Error) => toast.error(error.message) });
  const moderatePost = useMutation({ mutationFn: (input: { id: number; action: "approve" | "reject" | "archive" }) => apiRequest(`admin/social/posts/${input.id}/${input.action}`, { method: "POST" }), onSuccess: async () => { toast.success("Post updated"); await invalidate(queryKeys.adminSocialPosts); await invalidate(queryKeys.socialPosts); await invalidate(queryKeys.adminOverview); }, onError: (error: Error) => toast.error(error.message) });
  const publishPost = useMutation({ mutationFn: (input: { id: number; section: "gallery" | "news" | "videos" | "homepage" | "impact" | "schools" }) => apiRequest(`admin/social/posts/${input.id}/publish`, { method: "POST", body: { section: input.section } }), onSuccess: async () => { toast.success("Post published to website"); await invalidate(queryKeys.adminSocialPosts); await invalidate(queryKeys.socialPosts); await invalidate(queryKeys.adminOverview); }, onError: (error: Error) => toast.error(error.message) });
  const importSocialPost = useMutation({ mutationFn: (input: any) => apiRequest("admin/social/import", { method: "POST", body: input }), onSuccess: async () => { toast.success("Content imported to archive"); await invalidate(queryKeys.adminSocialPosts); await invalidate(queryKeys.socialPosts); await invalidate(queryKeys.adminOverview); }, onError: (error: Error) => toast.error(error.message) });
  const updateSocialPost = useMutation({ mutationFn: (input: any) => apiRequest(`admin/social/posts/${input.id}`, { method: "PUT", body: input }), onSuccess: async () => { toast.success("Archive item updated"); await invalidate(queryKeys.adminSocialPosts); await invalidate(queryKeys.socialPosts); }, onError: (error: Error) => toast.error(error.message) });
  const reorderSocialPosts = useMutation({ mutationFn: (items: Array<{ id: number; displayOrder: number }>) => apiRequest("admin/social/posts/reorder", { method: "POST", body: { items } }), onSuccess: async () => { toast.success("Display order saved"); await invalidate(queryKeys.adminSocialPosts); await invalidate(queryKeys.socialPosts); }, onError: (error: Error) => toast.error(error.message) });
  const deleteSocialPost = useMutation({ mutationFn: (id: number) => apiRequest(`admin/social/posts/${id}`, { method: "DELETE" }), onSuccess: async () => { toast.success("Imported post deleted"); await invalidate(queryKeys.adminSocialPosts); await invalidate(queryKeys.socialPosts); await invalidate(queryKeys.adminOverview); }, onError: (error: Error) => toast.error(error.message) });
  const syncAccounts = useMutation({
    mutationFn: (accountId?: number) => apiRequest("admin/social/sync", { method: "POST", body: accountId ? { accountId } : {} }),
    onSuccess: async (result: any) => {
      const imported = result.results?.reduce((sum: number, r: any) => sum + (r.imported || 0), 0) || 0;
      toast.success(`Sync complete — ${imported} new post(s) imported`);
      await invalidate(queryKeys.adminSocialPosts);
      await invalidate(queryKeys.socialPosts);
      await invalidate(queryKeys.adminSocialSyncLogs);
      await invalidate(queryKeys.adminSocialAccounts);
      await invalidate(queryKeys.adminOverview);
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const makeDelete = (path: string, key: readonly unknown[], publicKey?: readonly unknown[]) =>
    useMutation({
      mutationFn: (id: number) => apiRequest(`${path}/${id}`, { method: "DELETE" }),
      onSuccess: async () => {
        toast.success("Deleted");
        await invalidate(key);
        if (publicKey) await invalidate(publicKey);
        await invalidate(queryKeys.adminOverview);
      },
      onError: (error: Error) => toast.error(error.message),
    });

  const deleteSchool = makeDelete("admin/schools", queryKeys.adminSchools, queryKeys.publicSchools);
  const deleteTeacher = makeDelete("admin/teachers", queryKeys.adminTeachers);
  const deleteAlumni = makeDelete("admin/alumni", queryKeys.adminAlumni, queryKeys.publicAlumni);
  const deleteNews = makeDelete("admin/news", queryKeys.adminNews, queryKeys.publicNews);
  const deleteGallery = makeDelete("admin/gallery", queryKeys.adminGallery, queryKeys.publicGallery);
  const deletePractice = makeDelete("admin/best-practices", queryKeys.adminPractices, queryKeys.publicPractices);
  const deleteCoordinator = makeDelete("admin/coordinators", queryKeys.adminCoordinators);
  const deleteMentor = makeDelete("admin/mentors", queryKeys.adminMentors);
  const deleteResidentTeacher = makeDelete("admin/resident-teachers", queryKeys.adminResidentTeachers);
  const deleteResidentBestPractice = makeDelete("admin/resident-best-practices", queryKeys.adminResidentBestPractices);
  const deleteNavigation = makeDelete("admin/navigation", queryKeys.adminNavigation);
  const deleteSetting = useMutation({
    mutationFn: (settingKey: string) => apiRequest(`admin/settings/${encodeURIComponent(settingKey)}`, { method: "DELETE" }),
    onSuccess: async () => { toast.success("Website setting deleted"); await invalidate(queryKeys.adminSettings); await invalidate(queryKeys.publicSettings); },
    onError: (error: Error) => toast.error(error.message),
  });

  const setResidentTeacherStatus = useMutation({
    mutationFn: (input: { id: number; status: string; isFeatured?: boolean; displayOrder?: number }) =>
      apiRequest(`admin/resident-teachers/${input.id}/status`, { method: "PATCH", body: { status: input.status, isFeatured: input.isFeatured, displayOrder: input.displayOrder } }),
    onSuccess: async () => { toast.success("Teacher status updated"); await invalidate(queryKeys.adminResidentTeachers); await invalidate(queryKeys.adminResidentBestPractices); await invalidate(queryKeys.adminOverview); },
    onError: (error: Error) => toast.error(error.message),
  });
  const saveResidentTeacher = useMutation({ mutationFn: (input: any) => apiRequest("admin/resident-teachers", { method: "POST", body: input }), onSuccess: async () => { toast.success("Resident teacher saved"); await invalidate(queryKeys.adminResidentTeachers); await invalidate(queryKeys.adminOverview); }, onError: (error: Error) => toast.error(error.message) });
  const saveResidentBestPractice = useMutation({ mutationFn: (input: any) => apiRequest("admin/resident-best-practices", { method: "POST", body: input }), onSuccess: async () => { toast.success("Best practice saved"); await invalidate(queryKeys.adminResidentBestPractices); await invalidate(queryKeys.adminResidentTeachers); }, onError: (error: Error) => toast.error(error.message) });

  const contentRows = useMemo(() => content.data ?? [], [content.data]);
  const pageBannerRows = useMemo(() => pageBanners.data ?? [], [pageBanners.data]);
  const mediaRows = useMemo(() => media.data ?? [], [media.data]);
  const userRows = useMemo(() => users.data ?? [], [users.data]);
  const schoolRows = useMemo(() => schools.data ?? [], [schools.data]);
  const teacherRows = useMemo(() => teachers.data ?? [], [teachers.data]);
  const alumniRows = useMemo(() => alumni.data ?? [], [alumni.data]);
  const newsRows = useMemo(() => news.data ?? [], [news.data]);
  const galleryRows = useMemo(() => gallery.data ?? [], [gallery.data]);
  const practiceRows = useMemo(() => practices.data ?? [], [practices.data]);
  const socialAccountRows = useMemo(() => socialAccounts.data ?? [], [socialAccounts.data]);
  const socialPostRows = useMemo(() => socialPosts.data ?? [], [socialPosts.data]);
  const socialSyncLogRows = useMemo(() => socialSyncLogs.data ?? [], [socialSyncLogs.data]);
  const coordinatorRows = useMemo(() => coordinators.data ?? [], [coordinators.data]);
  const mentorRows = useMemo(() => mentors.data ?? [], [mentors.data]);
  const cohortRows = useMemo(() => cohorts.data ?? [], [cohorts.data]);
  const residentTeacherRows = useMemo(() => residentTeachers.data ?? [], [residentTeachers.data]);
  const pendingResidentTeacherCount = residentTeacherRows.filter((row: any) => row.status === "pending").length;
  const unreadMessagesCount = (contactMessages.data ?? []).filter((m: any) => !m.readAt).length;
  const unreadNotifsCount = (notifications.data ?? []).filter((n: any) => !n.readAt).length;
  const pendingSubmissionsCount = Number(overview.data?.pendingFormSubmissions ?? 0);
  const residentBestPracticeRows = useMemo(() => residentBestPractices.data ?? [], [residentBestPractices.data]);
  const navigationRows = useMemo(() => navigation.data ?? [], [navigation.data]);
  const settingRows = useMemo(() => settings.data ?? [], [settings.data]);
  const activeBackground = useMemo(() => resolveAdminBackground(hub, settingRows), [hub, settingRows]);

  if (authLoading) {
    return (
      <div className="admin-loading">
        <Loader2 className="size-6 animate-spin text-[#38bdf8]" />
        <span className="text-sm font-semibold">Checking administrator access…</span>
      </div>
    );
  }
  if (!user) return <AdminLoginForm />;
  if (!canManageContent) {
    return (
      <div className="admin-access">
        <div className="glass-panel max-w-[440px] p-8 text-center text-[#0b2347]">
          <ShieldCheck className="mx-auto mb-3 size-11 text-amber-500" />
          <h1 className="font-display text-xl font-extrabold">Administrator Access Required</h1>
          <p className="mt-2 text-sm text-slate-600">
            Your account (<strong>{user.email}</strong>) does not hold content editor or administrator privileges.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <button type="button" className="button-secondary text-xs" onClick={() => logout()}>Sign out</button>
            <button type="button" className="button-primary text-xs" onClick={() => (window.location.href = "/")}>Return to site</button>
          </div>
        </div>
      </div>
    );
  }

  const openEditor = (row?: typeof contentRows[number] | typeof cmsPageCatalog[number]) => {
    if (row && "id" in row) {
      setEditing(row.id);
      setContentForm({ slug: row.slug, title: row.title, summary: row.summary ?? "", body: row.body, status: row.status });
    } else if (row) {
      setEditing(0);
      setContentForm({ slug: row.slug, title: row.title, summary: "", body: emptyCmsLayout, status: "draft" });
    } else {
      setEditing(0);
      setContentForm({ slug: "", title: "", summary: "", body: emptyCmsLayout, status: "draft" });
    }
    navigateTo("content");
  };

  const uploadFiles = async (files: FileList | File[]) => {
    const list = Array.from(files);
    if (list.length === 0) return;
    let uploadedCount = 0;
    for (let i = 0; i < list.length; i++) {
      const file = list[i];
      if (file.size > 10 * 1024 * 1024) {
        toast.error(`Skipped "${file.name}" (exceeds 10 MB limit)`);
        continue;
      }
      setBatchProgress(`Uploading ${i + 1} of ${list.length}: ${file.name}`);
      try {
        const base64 = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });
        await uploadMedia.mutateAsync({
          filename: file.name,
          mimeType: file.type || "application/octet-stream",
          size: file.size,
          base64,
          altText: uploadAlt || file.name.replace(/\.[^.]+$/, ""),
          folder: uploadFolder || "general",
          title: file.name.replace(/\.[^.]+$/, ""),
          assignedPage: uploadAssignedPage || null,
        });
        uploadedCount++;
      } catch {
        // Error surfaced by mutation
      }
    }
    setBatchProgress(null);
    setUploadAlt("");
    if (fileRef.current) fileRef.current.value = "";
    if (uploadedCount > 0) {
      toast.success(`Uploaded ${uploadedCount} asset${uploadedCount === 1 ? "" : "s"} to Media Library`);
    }
  };

  const tabAccess: Record<AdminTab, boolean> = {
    overview: isAdmin,
    "form-submissions": isAdmin,
    "contact-messages": isAdmin,
    "email-center": isAdmin,
    notifications: isAdmin,
    analytics: isAdmin,
    content: canManageContent,
    banners: canManageContent,
    appearance: canManageContent,
    uploads: canManageContent,
    navigation: canManageContent,
    schools: isAdmin,
    cohorts: isAdmin,
    mentorships: isAdmin,
    teachers: isAdmin,
    alumni: isAdmin,
    news: isAdmin,
    gallery: isAdmin,
    practices: isAdmin,
    impact: canManageContent,
    partners: canManageContent,
    resources: canManageContent,
    social: isAdmin,
    coordinators: isAdmin,
    mentors: isAdmin,
    stakeholders: isAdmin,
    "resident-teachers": isAdmin,
    "resident-best-practices": canManageContent,
    settings: isAdmin,
    users: isAdmin,
    "audit-logs": isAdmin,
  };

  const navigateTo = (target: AdminHubTab | AdminTab | string) => {
    if (target in HUB_DEFAULT_SUBTAB) {
      const nextHub = target as AdminHubTab;
      const candidateSubTabs = HUB_SUBTABS[nextHub].filter((s) => tabAccess[s.id]);
      const nextSub =
        nextHub === "overview"
          ? "overview"
          : candidateSubTabs[0]?.id ?? HUB_DEFAULT_SUBTAB[nextHub];
      setHub(nextHub);
      setTab(nextSub);
      return;
    }
    const sub = target as AdminTab;
    const ownerHub = SUBTAB_TO_HUB[sub] ?? "overview";
    setHub(ownerHub);
    setTab(sub);
  };

  // Strictly 8 clean, non-duplicated top-level sidebar items
  const sidebarItems: Array<{
    id: AdminHubTab;
    label: string;
    icon: any;
    badge?: number;
    visible: boolean;
  }> = [
    { id: "overview", label: "Dashboard", icon: LayoutDashboard, visible: isAdmin },
    {
      id: "teachers-hub",
      label: "Teachers & Residents",
      icon: UsersRound,
      badge: pendingResidentTeacherCount,
      visible: isAdmin,
    },
    { id: "leadership-hub", label: "Leadership & Mentors", icon: Building2, visible: isAdmin },
    { id: "schools-hub", label: "Schools & Cohorts", icon: School, visible: isAdmin },
    { id: "practices-hub", label: "Best Practices & Impact", icon: Briefcase, visible: canManageContent },
    { id: "website-hub", label: "Website & News", icon: FileText, visible: canManageContent },
    { id: "media-hub", label: "Media, Gallery & Social", icon: UploadCloud, visible: canManageContent },
    {
      id: "admin-hub",
      label: "Messages, Users & Settings",
      icon: UserCog,
      badge: unreadMessagesCount + unreadNotifsCount + pendingSubmissionsCount,
      visible: canManageContent,
    },
  ];

  const allSearchableModules = (Object.keys(TAB_TITLES) as AdminTab[])
    .filter((id) => tabAccess[id])
    .map((id) => ({
      id,
      label: TAB_TITLES[id].title,
      group: TAB_TITLES[id].group,
    }));

  const quickMatchTabs = allSearchableModules.filter(
    (item) => !navSearch.trim() || `${item.label} ${item.group}`.toLowerCase().includes(navSearch.trim().toLowerCase()),
  );

  const activeHubSubTabs = HUB_SUBTABS[hub].filter((item) => tabAccess[item.id]);
  const activeMeta = TAB_TITLES[tab];

  return (
    <main className={`admin-app ${sidebarCollapsed ? "admin-sidebar-collapsed" : ""}`}>
      <ConfirmDialog
        open={Boolean(deleteContentTarget)}
        title="Delete page override?"
        description={`Delete the custom override for "/${deleteContentTarget?.slug}"? The bundled PTRP page will display again.`}
        confirmLabel="Delete Override"
        onConfirm={() => {
          if (deleteContentTarget) deleteContent.mutate({ id: deleteContentTarget.id, slug: deleteContentTarget.slug });
          setDeleteContentTarget(null);
        }}
        onCancel={() => setDeleteContentTarget(null)}
      />

      {mobileMenuOpen && (
        <div
          className="no-print fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Collapsible Role-Aware Sidebar */}
      <aside className={`admin-sidebar no-print ${mobileMenuOpen ? "admin-sidebar-open" : ""}`}>
        <div className="admin-brand justify-between">
          {!sidebarCollapsed ? (
            <BrandMark light asLink={false} />
          ) : (
            <div className="admin-brand-mark" title="PTR Alumni Network">
              <GraduationCap className="size-5" />
            </div>
          )}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="admin-icon-button lg:hidden"
            aria-label="Close navigation drawer"
          >
            <X className="size-4" />
          </button>
        </div>

        {!sidebarCollapsed && (
          <div className="mx-1 mt-3 space-y-2">
            <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.06] px-3 py-2 text-[11px] font-bold text-[#7dd3fc]">
              <ShieldCheck className="size-4 shrink-0" />
              <span className="truncate">
                {isSuperAdmin ? "Super Administrator" : isAdmin ? "Administrator" : "Content Editor"}
              </span>
            </div>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 size-3.5 text-slate-400" />
              <input
                value={navSearch}
                onChange={(e) => setNavSearch(e.target.value)}
                placeholder="Quick jump module…"
                className="w-full rounded-xl border border-white/10 bg-white/[0.06] py-1.5 pl-8 pr-2.5 text-xs text-white placeholder:text-slate-400 focus:border-sky-400/60 focus:outline-none"
              />
            </div>
          </div>
        )}

        <nav className="admin-nav mt-4" aria-label="Primary Admin Navigation">
          {sidebarItems
            .filter((item) => item.visible)
            .map((item) => (
              <button
                key={item.id}
                type="button"
                title={item.label}
                className={hub === item.id ? "admin-nav-active" : ""}
                onClick={() => {
                  navigateTo(item.id);
                  setMobileMenuOpen(false);
                }}
              >
                <item.icon className="size-4 shrink-0" />
                {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                {!sidebarCollapsed && (item.badge ?? 0) > 0 && (
                  <span className="ml-auto rounded-full bg-amber-400 px-1.5 py-0.5 text-[10px] font-extrabold text-[#0b2347]">
                    {item.badge}
                  </span>
                )}
              </button>
            ))}
        </nav>

        <div className="admin-sidebar-bottom">
          {!sidebarCollapsed && (
            <div className="mb-1.5 rounded-2xl border border-indigo-400/20 bg-[#162040]/85 px-3 py-2.5 shadow-inner">
              <p className="truncate text-xs font-extrabold text-white">{user.name || "Administrator"}</p>
              <p className="mt-0.5 truncate text-[11px] text-slate-300/80">{user.email}</p>
            </div>
          )}
          <button
            type="button"
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/12 bg-white/[0.06] px-3 py-2 text-xs font-bold text-slate-200 transition hover:border-rose-400/35 hover:bg-rose-500/15 hover:text-rose-200"
            onClick={() => logout()}
          >
            <LogOut className="size-3.5 shrink-0" />
            {!sidebarCollapsed && <span>Sign Out</span>}
          </button>
          <a href={import.meta.env.BASE_URL} className="admin-back-link justify-center">
            <ArrowUp className="size-3.5 rotate-45 shrink-0" />
            {!sidebarCollapsed && <span>View Public Site</span>}
          </a>
        </div>
      </aside>

      {/* Main Content Workspace */}
      <section className="admin-main">
        {/* Per-Page Glassmorphism Photo Backdrop */}
        <div className="admin-bg-layer no-print" aria-hidden="true">
          <PublicImage
            src={activeBackground.activeImage}
            alt={activeBackground.label}
            className="admin-bg-image"
          />
        </div>
        <div
          className="admin-bg-scrim no-print"
          aria-hidden="true"
          style={{ background: activeBackground.overlayGradient }}
        />

        {/* Translucent Enterprise Top Bar */}
        <header className="admin-topbar no-print">
          <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="admin-icon-button shrink-0 lg:hidden"
              aria-label="Toggle navigation drawer"
            >
              <Menu className="size-4" />
            </button>
            <button
              type="button"
              onClick={() => setSidebarCollapsed((v) => !v)}
              className="admin-icon-button hidden shrink-0 lg:inline-flex"
              aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              {sidebarCollapsed ? <PanelLeftOpen className="size-4" /> : <PanelLeftClose className="size-4" />}
            </button>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="font-display truncate text-xs font-extrabold text-white sm:text-sm">{activeMeta.title}</span>
                <span className="hidden shrink-0 rounded-full border border-amber-400/35 bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-extrabold text-amber-300 sm:inline-flex">
                  {isSuperAdmin ? "Super Admin" : isAdmin ? "Administrator" : "Editor"}
                </span>
              </div>
              <p className="hidden truncate text-[11px] text-slate-400 sm:block">{activeMeta.subtitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {/* Quick-Jump Search */}
            <div className="relative hidden md:block">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={navSearch}
                onChange={(e) => setNavSearch(e.target.value)}
                placeholder="Search workspace…"
                className="w-44 rounded-xl border border-white/15 bg-white/[0.06] py-1.5 pl-8 pr-3 text-xs text-white placeholder:text-slate-400 outline-none focus:w-56 focus:border-sky-400/60 transition-all"
              />
              {navSearch.trim() && (
                <div className="absolute right-0 top-full z-50 mt-2 w-64 rounded-2xl border border-white/15 bg-[#0b172c]/95 p-1.5 shadow-2xl backdrop-blur-xl">
                  {quickMatchTabs.length ? (
                    quickMatchTabs.slice(0, 8).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          navigateTo(item.id);
                          setNavSearch("");
                        }}
                        className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-slate-100 hover:bg-sky-500/15"
                      >
                        <span>{item.label}</span>
                        <span className="text-[10px] text-slate-400">{item.group}</span>
                      </button>
                    ))
                  ) : (
                    <p className="p-2 text-xs text-slate-400">No matching modules.</p>
                  )}
                </div>
              )}
            </div>

            {/* Quick Create Menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setQuickCreateOpen((v) => !v);
                  setNotifPopoverOpen(false);
                  setProfileMenuOpen(false);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/35 bg-cyan-500/15 px-3 py-1.5 text-xs font-bold text-cyan-200 shadow-xs transition hover:bg-cyan-500/25"
              >
                <Plus className="size-3.5" />
                <span className="hidden sm:inline">Quick Create</span>
              </button>
              {quickCreateOpen && (
                <div className="absolute right-0 top-full z-50 mt-2 w-56 rounded-2xl border border-white/15 bg-[#0b172c]/95 p-1.5 shadow-2xl backdrop-blur-xl">
                  <p className="px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                    Create or Upload
                  </p>
                  {[
                    { id: "resident-teachers" as AdminTab, label: "Register Resident", show: isAdmin },
                    { id: "coordinators" as AdminTab, label: "Add Coordinator", show: isAdmin },
                    { id: "mentors" as AdminTab, label: "Add Mentor", show: isAdmin },
                    { id: "schools" as AdminTab, label: "Add Model School", show: isAdmin },
                    { id: "news" as AdminTab, label: "Draft News Article", show: isAdmin },
                    { id: "uploads" as AdminTab, label: "Upload Media Batch", show: canManageContent },
                  ]
                    .filter((item) => item.show)
                    .map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          navigateTo(item.id);
                          if (item.id === "resident-teachers") {
                            setRegisterResidentSignal((n) => n + 1);
                          }
                          setQuickCreateOpen(false);
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-slate-100 hover:bg-sky-500/15"
                      >
                        <Plus className="size-3.5 text-cyan-300" />
                        <span>{item.label}</span>
                      </button>
                    ))}
                </div>
              )}
            </div>

            {/* Notification Bell Popover */}
            {isAdmin && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setNotifPopoverOpen((v) => !v)}
                  className="admin-icon-button relative"
                  aria-label="Notifications"
                >
                  <Bell className="size-4" />
                  {unreadNotifsCount > 0 && (
                    <span className="absolute -right-1 -top-1 flex size-4 items-center justify-center rounded-full bg-rose-500 text-[9px] font-extrabold text-white">
                      {unreadNotifsCount > 9 ? "9+" : unreadNotifsCount}
                    </span>
                  )}
                </button>
                {notifPopoverOpen && (
                  <div className="absolute right-0 top-full z-50 mt-2 w-[min(20rem,calc(100vw-1.5rem))] rounded-2xl border border-white/15 bg-[#0b172c]/95 p-3 text-slate-100 shadow-2xl backdrop-blur-xl">
                    <div className="flex items-center justify-between border-b border-white/10 pb-2">
                      <span className="text-xs font-extrabold text-white">Recent Alerts</span>
                      <button
                        type="button"
                        onClick={() => {
                          navigateTo("notifications");
                          setNotifPopoverOpen(false);
                        }}
                        className="text-[11px] font-bold text-[#38bdf8] hover:underline"
                      >
                        Open all
                      </button>
                    </div>
                    <div className="mt-2 max-h-60 space-y-2 overflow-y-auto">
                      {(notifications.data ?? []).slice(0, 5).map((n: any) => (
                        <div key={n.id} className="rounded-lg border border-white/10 bg-white/[0.04] p-2 text-xs">
                          <p className="font-bold text-white">{n.title}</p>
                          <p className="mt-0.5 line-clamp-2 text-slate-300">{n.message}</p>
                        </div>
                      ))}
                      {(notifications.data ?? []).length === 0 && (
                        <p className="py-4 text-center text-xs text-slate-400">No notifications yet.</p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Interactive User Profile Menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileMenuOpen((v) => !v);
                  setNotifPopoverOpen(false);
                }}
                aria-expanded={profileMenuOpen}
                aria-haspopup="menu"
                className="inline-flex size-9 items-center justify-center rounded-xl border border-white/15 bg-white/[0.08] text-xs font-extrabold text-white shadow-2xs transition hover:border-sky-400/50"
                title={user.name || user.email || "Profile"}
              >
                {(user.name || user.email || "U").trim().slice(0, 2).toUpperCase()}
              </button>

              {profileMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 top-full z-50 mt-2 w-[min(16rem,calc(100vw-1.5rem))] rounded-2xl border border-white/15 bg-[#0b172c]/95 p-2 text-slate-100 shadow-2xl backdrop-blur-xl"
                >
                  <div className="border-b border-white/10 px-3 py-2.5">
                    <p className="truncate text-xs font-extrabold text-white">{user.name || "Authorized User"}</p>
                    <p className="truncate text-[11px] text-slate-400">{user.email}</p>
                  </div>
                  <div className="mt-1 space-y-0.5 text-xs font-semibold">
                    <a
                      href={import.meta.env.BASE_URL}
                      role="menuitem"
                      className="flex items-center justify-between rounded-lg px-3 py-2 text-slate-200 hover:bg-white/[0.08] hover:text-[#38bdf8]"
                    >
                      <span>View Public Website</span>
                      <ChevronRight className="size-3.5 text-slate-400" />
                    </a>
                    <a
                      href={`${import.meta.env.BASE_URL.replace(/\/?$/, "/")}portal`}
                      role="menuitem"
                      className="flex items-center justify-between rounded-lg px-3 py-2 text-slate-200 hover:bg-white/[0.08] hover:text-[#38bdf8]"
                    >
                      <span>Member Portal &amp; Security</span>
                      <ChevronRight className="size-3.5 text-slate-400" />
                    </a>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        logout();
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-rose-300 hover:bg-rose-500/15"
                    >
                      <LogOut className="size-3.5" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page Section Header */}
        <div className="admin-header no-print">
          <div>
            <span className="inline-flex items-center rounded-full border border-cyan-400/35 bg-cyan-500/12 px-3 py-0.5 text-[11px] font-bold text-cyan-300">
              PTR Alumni Network · {activeMeta.group}
            </span>
            <h1>{activeMeta.title}</h1>
            <p>{activeMeta.subtitle}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {canManageContent && tab !== "appearance" && (
              <button
                type="button"
                onClick={() => navigateTo("appearance")}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.08] px-3.5 py-2 text-xs font-bold text-slate-100 backdrop-blur-md transition hover:border-cyan-400/50 hover:bg-white/[0.14]"
              >
                <Sparkles className="size-3.5 text-cyan-300" /> Page Background
              </button>
            )}
            <a
              href={import.meta.env.BASE_URL}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.08] px-3.5 py-2 text-xs font-bold text-slate-200 backdrop-blur-md transition hover:border-cyan-400/50 hover:text-white"
            >
              Public Site <ArrowUp className="size-3.5 rotate-45" />
            </a>
          </div>
        </div>

        {/* Workspace Glass Sub-Tabs Bar (horizontal swipe on phones, wrapped on desktop) */}
        {activeHubSubTabs.length > 1 && (
          <div className="no-print mx-[10px] mt-3 flex flex-nowrap gap-1.5 overflow-x-auto rounded-2xl border border-white/10 bg-[#0b1628]/75 p-1.5 shadow-lg backdrop-blur-xl [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:mx-[clamp(8px,1.4vw,18px)] sm:flex-wrap">
            {activeHubSubTabs.map((sub) => (
              <button
                key={sub.id}
                type="button"
                onClick={() => setTab(sub.id)}
                className={`shrink-0 whitespace-nowrap rounded-xl px-3.5 py-1.5 text-xs font-bold transition ${
                  tab === sub.id
                    ? "border border-cyan-400/40 bg-cyan-500/20 text-white shadow-sm"
                    : "text-slate-300 hover:bg-white/[0.06] hover:text-white"
                }`}
              >
                {sub.label}
              </button>
            ))}
          </div>
        )}

        {/* Route Active Panel */}
        {tab === "overview" && (
          <AdminDashboardCharts
            onNavigate={navigateTo}
            onRegisterResident={() => {
              navigateTo("resident-teachers");
              setRegisterResidentSignal((n) => n + 1);
            }}
            userName={user?.name ?? undefined}
          />
        )}
        {tab === "form-submissions" && tabAccess["form-submissions"] && <AdminFormSubmissionsPanel />}
        {tab === "content" && (
          <ContentManager
            rows={contentRows}
            editing={editing}
            form={contentForm}
            setForm={setContentForm}
            onSave={() => saveContent.mutate(contentForm)}
            saving={saveContent.isPending}
            onOpenEditor={openEditor}
            onCancel={() => setEditing(null)}
            onDelete={(row: any) => setDeleteContentTarget(row)}
            deleting={deleteContent.isPending}
            pageCatalog={cmsPageCatalog}
          />
        )}
        {tab === "banners" && (
          <BannerManager
            rows={pageBannerRows}
            mediaRows={mediaRows}
            onSave={saveBanner.mutate}
            saving={saveBanner.isPending}
            onDelete={deleteBanner.mutate}
            deleting={deleteBanner.isPending}
          />
        )}
        {tab === "appearance" && tabAccess.appearance && <WebsiteAppearanceManager />}
        {tab === "uploads" && (
          <UploadManager
            rows={mediaRows}
            altText={uploadAlt}
            setAltText={setUploadAlt}
            folder={uploadFolder}
            setFolder={setUploadFolder}
            assignedPage={uploadAssignedPage}
            setAssignedPage={setUploadAssignedPage}
            batchProgress={batchProgress}
            fileRef={fileRef}
            onFiles={uploadFiles}
            uploading={uploadMedia.isPending || Boolean(batchProgress)}
            onUpdateMedia={(input: any) => updateMedia.mutate(input)}
            onDeleteMedia={(id: number) => deleteMedia.mutate(id)}
            canDelete={isAdmin}
          />
        )}
        {tab === "users" && (
          <UsersManager
            rows={userRows}
            stats={userStats.data}
            logs={activityLogs.data ?? []}
            canManageSuperAdmins={isSuperAdmin}
            onRole={(id: number, role: UserRole) => setRole.mutate({ id, role })}
            onSetStatus={(id: number, account_status: "active" | "inactive") => setUserStatus.mutate({ id, account_status })}
            onUpdate={(id: number, data: any) => updateUser.mutate({ id, ...data })}
            onCreate={(data: any) => createUser.mutate(data)}
            onDelete={(id: number) => deleteUser.mutate(id)}
            changing={setRole.isPending || setUserStatus.isPending || updateUser.isPending || createUser.isPending}
            onRefresh={() => {
              invalidate(queryKeys.adminUsers);
              invalidate(queryKeys.adminUserStats);
              invalidate(queryKeys.adminActivityLogs);
            }}
          />
        )}
        {tab === "schools" && (
          <SchoolsManager
            rows={schoolRows}
            onDelete={(id: number) => deleteSchool.mutate(id)}
            onRefresh={() => {
              invalidate(queryKeys.adminSchools);
              invalidate(queryKeys.publicSchools);
              invalidate(queryKeys.adminOverview);
            }}
          />
        )}
        {tab === "teachers" && <TeachersManager rows={teacherRows} schools={schoolRows} onDelete={(id: number) => deleteTeacher.mutate(id)} onRefresh={() => { invalidate(queryKeys.adminTeachers); invalidate(queryKeys.adminOverview); }} />}
        {tab === "alumni" && (
          <AlumniManager
            rows={alumniRows}
            schools={schoolRows}
            onDelete={(id: number) => deleteAlumni.mutate(id)}
            onRefresh={() => {
              invalidate(queryKeys.adminAlumni);
              invalidate(queryKeys.publicAlumni);
              invalidate(queryKeys.adminOverview);
            }}
          />
        )}
        {tab === "news" && (
          <NewsManager
            rows={newsRows}
            onDelete={(id: number) => deleteNews.mutate(id)}
            onRefresh={() => {
              invalidate(queryKeys.adminNews);
              invalidate(queryKeys.publicNews);
              invalidate(queryKeys.adminOverview);
            }}
          />
        )}
        {tab === "gallery" && (
          <GalleryManager
            rows={galleryRows}
            onDelete={(id: number) => deleteGallery.mutate(id)}
            onRefresh={() => {
              invalidate(queryKeys.adminGallery);
              invalidate(queryKeys.publicGallery);
              invalidate(queryKeys.adminOverview);
            }}
          />
        )}
        {tab === "practices" && (
          <PracticesManager
            rows={practiceRows}
            onDelete={(id: number) => deletePractice.mutate(id)}
            onRefresh={() => {
              invalidate(queryKeys.adminPractices);
              invalidate(queryKeys.publicPractices);
              invalidate(queryKeys.adminOverview);
            }}
          />
        )}
        {tab === "social" && (
          <SocialManager
            accounts={socialAccountRows}
            posts={socialPostRows}
            syncLogs={socialSyncLogRows}
            onConnect={connectAccount.mutateAsync}
            onDisconnect={disconnectAccount.mutate}
            onModerate={moderatePost.mutateAsync}
            onPublish={publishPost.mutateAsync}
            onImport={importSocialPost.mutateAsync}
            onUpdatePost={updateSocialPost.mutateAsync}
            onReorderPosts={reorderSocialPosts.mutateAsync}
            onDeletePost={deleteSocialPost.mutate}
            onSync={syncAccounts.mutate}
            connecting={connectAccount.isPending}
            syncing={syncAccounts.isPending}
            moderating={moderatePost.isPending}
            publishing={publishPost.isPending}
            importing={importSocialPost.isPending}
            updatingPost={updateSocialPost.isPending}
            onRefresh={() => {
              invalidate(queryKeys.adminSocialAccounts);
              invalidate(queryKeys.adminSocialPosts);
              invalidate(queryKeys.adminSocialSyncLogs);
              invalidate(queryKeys.socialPosts);
            }}
          />
        )}
        {tab === "impact" && <ImpactManager />}
        {tab === "partners" && <PartnersManager />}
        {tab === "resources" && <ResourcesManager />}
        {tab === "coordinators" && <TeamManager rows={coordinatorRows} role="coordinator" onDelete={(id: number) => deleteCoordinator.mutate(id)} onRefresh={() => invalidate(queryKeys.adminCoordinators)} />}
        {tab === "mentors" && <TeamManager rows={mentorRows} role="mentor" onDelete={(id: number) => deleteMentor.mutate(id)} onRefresh={() => invalidate(queryKeys.adminMentors)} />}
        {tab === "stakeholders" && <StakeholdersManager />}
        {tab === "cohorts" && <CohortsManager />}
        {tab === "mentorships" && (
          <MentorshipsManager
            mentors={mentorRows}
            residents={residentTeacherRows}
            cohorts={cohortRows}
            schools={schoolRows}
          />
        )}
        {tab === "audit-logs" && <AuditLogsPanel />}
        {tab === "resident-teachers" && (
          <AdminResidentApplicationsPanel openRegisterSignal={registerResidentSignal} />
        )}
        {tab === "resident-best-practices" && <AdminBestPracticesModerationPanel />}
        {tab === "navigation" && <NavigationManager rows={navigationRows} onSave={saveNavigation.mutate} onDelete={(id: number) => deleteNavigation.mutate(id)} saving={saveNavigation.isPending} />}
        {tab === "settings" && <WebsiteSettingsManager rows={settingRows} onSave={saveSetting.mutate} onDelete={(key: string) => deleteSetting.mutate(key)} saving={saveSetting.isPending} />}
        {tab === "notifications" && tabAccess.notifications && (
          <NotificationsPanel
            notifications={notifications.data ?? []}
            onRead={(id: number) => markNotificationRead.mutate(id)}
            onReadAll={() => markAllNotificationsRead.mutate()}
            marking={markAllNotificationsRead.isPending}
            markingRead={markNotificationRead.isPending}
          />
        )}
        {tab === "contact-messages" && tabAccess["contact-messages"] && (
          <ContactMessagesPanel
            messages={contactMessages.data ?? []}
            loading={contactMessages.isLoading}
            error={contactMessages.error}
            onRead={(id: number) => markContactMessageRead.mutate(id)}
            onRetry={(id: number) => retryContactMessage.mutate(id)}
            onDelete={(id: number) => deleteContactMessage.mutate(id)}
            onReplyViaEmail={(to: string, subject: string) => {
              setEmailPrefill({ to, subject });
              navigateTo("email-center");
            }}
            markingRead={markContactMessageRead.isPending}
            retrying={retryContactMessage.isPending}
            deleting={deleteContactMessage.isPending}
          />
        )}
        {tab === "email-center" && tabAccess["email-center"] && (
          <AdminEmailCenterPanel
            prefill={emailPrefill}
            onClearPrefill={() => setEmailPrefill(null)}
          />
        )}
        {tab === "analytics" && tabAccess.analytics && <AnalyticsPanel analytics={analytics.data} />}
      </section>

      {/* Mobile Bottom Glass Dock for 1-Thumb Phone Navigation */}
      <nav className="admin-mobile-dock no-print lg:hidden" aria-label="Quick Mobile Admin Navigation">
        <button
          type="button"
          className={hub === "overview" ? "is-active" : ""}
          onClick={() => {
            navigateTo("overview");
            setMobileMenuOpen(false);
          }}
        >
          <LayoutDashboard className="size-4" />
          <span>Home</span>
        </button>
        <button
          type="button"
          className={hub === "teachers-hub" ? "is-active" : ""}
          onClick={() => {
            navigateTo(isAdmin ? "resident-teachers" : "content");
            setMobileMenuOpen(false);
          }}
        >
          <GraduationCap className="size-4" />
          <span>Residents</span>
        </button>
        <button
          type="button"
          className={hub === "leadership-hub" ? "is-active" : ""}
          onClick={() => {
            navigateTo(isAdmin ? "coordinators" : "content");
            setMobileMenuOpen(false);
          }}
        >
          <UsersRound className="size-4" />
          <span>Team</span>
        </button>
        <button
          type="button"
          className={tab === "email-center" || tab === "contact-messages" ? "is-active" : ""}
          onClick={() => {
            navigateTo(isAdmin ? "email-center" : "content");
            setMobileMenuOpen(false);
          }}
        >
          <Mail className="size-4" />
          <span>Email</span>
        </button>
        <button
          type="button"
          className={mobileMenuOpen ? "is-active" : ""}
          onClick={() => setMobileMenuOpen((v) => !v)}
        >
          <Menu className="size-4" />
          <span>Menu</span>
        </button>
      </nav>
    </main>
  );
}

/* -------------------------------------------------------------------------- */
/* Overview Panel                                                             */
/* -------------------------------------------------------------------------- */

function OverviewPanel({ stats, recentUpdates, messages, unreadMessagesCount, mediaRows, onNavigate, onSeedHome }: any) {
  const pendingMedia = stats?.pendingMediaCount ?? mediaRows.filter((m: any) => m.status === "pending").length;
  const unreadMsgs = stats?.unreadMessageCount ?? unreadMessagesCount ?? 0;
  const cards = [
    { id: "content", label: "Content Records", value: stats?.contentCount ?? 0, desc: `${stats?.publishedCount ?? 0} published · ${stats?.draftCount ?? 0} drafts` },
    { id: "form-submissions", label: "A4 Form Submissions", value: stats?.formSubmissionCount ?? 0, desc: `${stats?.pendingFormSubmissions ?? 0} awaiting review` },
    { id: "contact-messages", label: "Unread Messages", value: unreadMsgs, desc: "Protected admin inbox" },
    { id: "uploads", label: "Media Library", value: stats?.mediaCount ?? mediaRows.length, desc: `${pendingMedia} pending approval` },
    { id: "resident-teachers", label: "Resident Teachers", value: stats?.residentTeacherCount ?? 0, desc: `${stats?.pendingResidentTeachers ?? 0} pending approval` },
    { id: "schools", label: "Model Schools", value: stats?.schoolCount ?? 0, desc: "TTC-partner model schools" },
    { id: "alumni", label: "Alumni Network", value: stats?.alumniCount ?? 0, desc: `${stats?.pendingAlumni ?? 0} pending verification` },
    { id: "users", label: "Users & Admins", value: stats?.userCount ?? 0, desc: `${stats?.adminCount ?? 0} admin accounts` },
  ];

  return (
    <div className="admin-content">
      {/* Split Welcome Banner + Unobstructed Featured Photograph */}
      <div className="rounded-2xl bg-[linear-gradient(112deg,#06142e_0%,#0b2347_58%,#0e3866_100%)] p-6 text-white shadow-xl sm:p-8">
        <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr] lg:items-center">
          <div>
            <span className="glass-pill">Live PTRP Operations</span>
            <h2 className="font-display mt-3 text-2xl font-extrabold text-white sm:text-3xl">
              PTR Alumni Network Command Center
            </h2>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-slate-200">
              Review resident teacher submissions, inspect A4 form filings with attachments, configure page photography, and curate verified network data.
            </p>
            <div className="mt-5 flex flex-wrap gap-2.5">
              <button type="button" onClick={() => onNavigate("form-submissions")} className="button-primary text-xs">
                Review A4 Submissions ({stats?.pendingFormSubmissions ?? 0})
              </button>
              <button type="button" onClick={() => onNavigate("appearance")} className="button-ghost-light text-xs">
                Appearance &amp; Slides
              </button>
              <button type="button" onClick={() => onNavigate("banners")} className="button-ghost-light text-xs">
                Page Banners Studio
              </button>
            </div>
          </div>
          <div className="media-frame aspect-[16/9] overflow-hidden rounded-xl border border-white/15 bg-[#040e21]">
            <PublicImage
              src="storage/ptrp-pilot-launch.jpg"
              fallbackSrc={["gallery/gallery-01.jpg"]}
              alt="PTRP Official Pilot Launch"
              className="h-full w-full object-cover"
              objectPosition="center 35%"
            />
          </div>
        </div>
      </div>

      {/* Live KPI Grid */}
      <div className="admin-stats">
        {cards.map((card) => (
          <button key={card.label} type="button" className="admin-stat-card" onClick={() => onNavigate(card.id)}>
            <div className="admin-stat-top">
              <span>{card.label}</span>
              <ShieldCheck className="size-4 text-[#0284c7]" />
            </div>
            <strong>{card.value}</strong>
            <small>{card.desc}</small>
          </button>
        ))}
      </div>

      {/* Live Platform Metrics Chart */}
      <section className="admin-panel">
        <div className="admin-panel-heading">
          <div>
            <p className="eyebrow text-[#0284c7]">Live Platform Telemetry</p>
            <h3>Content &amp; Activity Overview</h3>
          </div>
          <span className="admin-status admin-status-published">
            {stats?.publishedCount ?? 0} Published Records
          </span>
        </div>
        <div className="mt-4 h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={[
                { name: "Schools", count: stats?.schoolCount ?? 0 },
                { name: "Residents", count: stats?.residentTeacherCount ?? 0 },
                { name: "Alumni", count: stats?.alumniCount ?? 0 },
                { name: "News", count: stats?.newsCount ?? 0 },
                { name: "Gallery", count: stats?.galleryCount ?? 0 },
                { name: "Practices", count: stats?.practiceCount ?? 0 },
                { name: "Media", count: stats?.mediaCount ?? mediaRows.length },
                { name: "A4 Forms", count: stats?.formSubmissionCount ?? 0 },
              ]}
              margin={{ top: 8, right: 16, left: -12, bottom: 4 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="name" tick={{ fill: "#475569", fontSize: 12, fontWeight: 600 }} axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} tick={{ fill: "#64748b", fontSize: 12 }} axisLine={false} tickLine={false} />
              <Tooltip
                cursor={{ fill: "rgba(2, 132, 199, 0.08)" }}
                contentStyle={{
                  borderRadius: "12px",
                  border: "1px solid #cbd5e1",
                  boxShadow: "0 10px 25px rgba(15, 23, 42, 0.08)",
                  fontSize: "12px",
                }}
              />
              <Bar dataKey="count" name="Records" fill="#0284c7" radius={[8, 8, 0, 0]} maxBarSize={48} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Recent Updates */}
        <section className="admin-panel">
          <div className="admin-panel-heading">
            <div>
              <p className="eyebrow text-[#0284c7]">Content Health</p>
              <h3>Recent Platform Updates</h3>
            </div>
            <span className="admin-status admin-status-draft">Attention: {stats?.attentionCount ?? 0}</span>
          </div>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Type</th>
                  <th>Updated</th>
                </tr>
              </thead>
              <tbody>
                {recentUpdates.length ? (
                  recentUpdates.map((row: any) => (
                    <tr key={`${row.contentType}-${row.id}`}>
                      <td><strong>{row.title}</strong></td>
                      <td>{row.contentType}</td>
                      <td>{row.updatedAt ? new Date(row.updatedAt).toLocaleDateString() : "—"}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={3} className="admin-empty">No recent updates recorded.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Recent Visitor Messages + Quick Page Starters */}
        <section className="admin-panel space-y-5">
          <div className="admin-panel-heading">
            <div>
              <p className="eyebrow text-[#0284c7]">Quick Workflows</p>
              <h3>Editorial & Inbox Shortcuts</h3>
            </div>
            <button type="button" onClick={() => onNavigate("contact-messages")} className="admin-table-action">
              Open Inbox
            </button>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            {starterPages.map((item) => (
              <div key={item.slug} className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="admin-status admin-status-published">/{item.slug}</span>
                  <button type="button" className="admin-table-action" onClick={() => onSeedHome(item)}>
                    Edit
                  </button>
                </div>
                <p className="mt-2 text-xs font-bold text-[#0b2347]">{item.title}</p>
              </div>
            ))}
          </div>

          {messages?.length > 0 && (
            <div className="space-y-2 border-t border-slate-100 pt-3">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">Latest Messages</p>
              {messages.map((m: any) => (
                <div key={m.id} className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 text-xs">
                  <span className="truncate font-semibold text-[#0b2347]">{m.subject}</span>
                  <span className="shrink-0 text-slate-500">{m.senderName}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Media Library Overview */}
      <section className="admin-panel">
        <div className="admin-panel-heading">
          <div>
            <p className="eyebrow text-[#0284c7]">Media Overview</p>
            <h3>Recent Uploads &amp; Approval Queue</h3>
          </div>
          <button type="button" onClick={() => onNavigate("uploads")} className="admin-table-action">
            Open Media Library ({mediaRows.length})
          </button>
        </div>
        {mediaRows.length === 0 ? (
          <p className="admin-muted py-6 text-center">No uploaded media files in storage yet.</p>
        ) : (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {mediaRows.slice(0, 4).map((m: any) => (
              <div key={m.id} className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                {m.mimeType?.startsWith("image/") ? (
                  <PublicImage src={m.url} alt={m.altText || m.filename} className="h-28 w-full object-cover" />
                ) : (
                  <div className="flex h-28 items-center justify-center bg-slate-100 text-[#0284c7]">
                    <FileText className="size-7" />
                  </div>
                )}
                <div className="p-2.5 text-xs">
                  <p className="truncate font-bold text-[#0b2347]">{m.filename}</p>
                  <p className="mt-0.5 text-[11px] text-slate-500">{Math.round((m.size || 0) / 1024)} KB · {m.status}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Split-Pane Contact Messages Panel                                          */
/* -------------------------------------------------------------------------- */

function ContactMessagesPanel({ messages, loading, error, onRead, onRetry, onDelete, onReplyViaEmail, markingRead, retrying, deleting }: any) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [confirmDeleteTarget, setConfirmDeleteTarget] = useState<any | null>(null);

  const filteredMessages = useMemo(
    () =>
      messages.filter((message: any) => {
        const matchesSearch = `${message.senderName} ${message.senderEmail} ${message.subject} ${message.message}`
          .toLowerCase()
          .includes(search.toLowerCase());
        const matchesFilter =
          filter === "all" ||
          (filter === "unread" ? !message.readAt : filter === "read" ? Boolean(message.readAt) : message.deliveryStatus === filter);
        return matchesSearch && matchesFilter;
      }),
    [messages, search, filter],
  );

  const selected = filteredMessages.find((m: any) => m.id === selectedId) ?? filteredMessages[0] ?? null;

  const exportMessagePdf = async (msg: any) => {
    try {
      await downloadA4FormPdf({
        formCode: "PTRP-MSG",
        title: "Official Visitor Correspondence Record",
        subtitle: "PTR Alumni Network Protected Inbox",
        referenceNumber: `MSG-${msg.id}`,
        status: "submitted",
        issuedDate: (msg.createdAt || new Date().toISOString()).slice(0, 10),
        applicantName: msg.senderName,
        applicantEmail: msg.senderEmail,
        sections: [
          {
            title: "Sender & Delivery Telemetry",
            fields: [
              { label: "Sender Name", value: msg.senderName },
              { label: "Sender Email", value: msg.senderEmail },
              { label: "Subject", value: msg.subject, fullWidth: true },
              { label: "Email Delivery Status", value: msg.deliveryStatus },
              { label: "Received At", value: msg.createdAt ? new Date(msg.createdAt).toLocaleString() : "—" },
            ],
            paragraphs: [{ label: "Message Content", text: msg.message }],
          },
        ],
      });
      toast.success(`Downloaded MSG-${msg.id}.pdf`);
    } catch (err: any) {
      toast.error(err?.message || "Failed to generate PDF.");
    }
  };

  return (
    <div className="admin-content">
      <ConfirmDialog
        open={Boolean(confirmDeleteTarget)}
        title="Delete contact message?"
        description={`Permanently delete message "${confirmDeleteTarget?.subject}" from ${confirmDeleteTarget?.senderName}?`}
        confirmLabel="Delete Message"
        onConfirm={() => {
          if (confirmDeleteTarget) onDelete(confirmDeleteTarget.id);
          setConfirmDeleteTarget(null);
        }}
        onCancel={() => setConfirmDeleteTarget(null)}
      />

      <section className="admin-panel">
        <div className="admin-panel-heading">
          <div>
            <p className="eyebrow text-[#0284c7]">Protected Visitor Inbox</p>
            <h3>{messages.length} Message(s) · {messages.filter((m: any) => !m.readAt).length} Unread</h3>
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              aria-label="Search contact messages"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search sender, email, subject…"
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs outline-none focus:border-[#0284c7]"
            />
            <select
              aria-label="Filter contact messages"
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold"
            >
              <option value="all">All messages</option>
              <option value="unread">Unread</option>
              <option value="read">Read</option>
              <option value="sent">Email delivered</option>
              <option value="failed">Email failed</option>
              <option value="pending">Pending</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-8 text-[#38bdf8]" aria-label="Loading">
            <Loader2 className="size-5 animate-spin" />
          </div>
        ) : error ? (
          <p role="alert" className="py-6 text-sm text-rose-700">
            {error instanceof Error ? error.message : "Could not load messages."}
          </p>
        ) : filteredMessages.length === 0 ? (
          <p className="admin-muted py-10 text-center">No contact messages match your filter.</p>
        ) : (
          <div className="mt-4 grid gap-4 lg:grid-cols-[0.82fr_1.18fr]">
            {/* Master Message List */}
            <div className="max-h-[540px] space-y-2 overflow-y-auto pr-1">
              {filteredMessages.map((msg: any) => {
                const isSelected = selected?.id === msg.id;
                return (
                  <button
                    key={msg.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(msg.id);
                      if (!msg.readAt) onRead(msg.id);
                    }}
                    className={`w-full rounded-xl border p-3.5 text-left transition ${
                      isSelected
                        ? "border-[#0284c7] bg-sky-50/70"
                        : msg.readAt
                          ? "border-slate-200 bg-white hover:border-slate-300"
                          : "border-sky-200 bg-sky-50/30 hover:border-sky-300"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0b2347]">
                        {msg.readAt ? <MailOpen className="size-3.5 text-slate-400" /> : <Mail className="size-3.5 text-[#0284c7]" />}
                        {msg.senderName}
                      </span>
                      <span className={`admin-status ${msg.deliveryStatus === "sent" ? "admin-status-published" : msg.deliveryStatus === "failed" ? "admin-status-danger" : "admin-status-draft"}`}>
                        {msg.deliveryStatus}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-xs font-bold text-slate-800">{msg.subject}</p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {msg.createdAt ? new Date(msg.createdAt).toLocaleString() : ""}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Detail Correspondence Pane */}
            {selected && (
              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                  <div>
                    <h4 className="font-display text-lg font-extrabold text-[#0b2347]">{selected.subject}</h4>
                    <p className="mt-1 text-xs font-semibold text-slate-600">
                      From: {selected.senderName} (
                      <a href={`mailto:${selected.senderEmail}`} className="text-[#0284c7] hover:underline">
                        {selected.senderEmail}
                      </a>
                      )
                    </p>
                    <p className="mt-1 text-[11px] text-slate-400">
                      Received {selected.createdAt ? new Date(selected.createdAt).toLocaleString() : "—"} · Email Relay:{" "}
                      <strong>{selected.deliveryStatus}</strong>
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {onReplyViaEmail && selected.senderEmail && (
                      <button
                        type="button"
                        className="button-primary inline-flex items-center gap-1.5 text-xs"
                        onClick={() => onReplyViaEmail(selected.senderEmail, selected.subject)}
                      >
                        <Mail className="size-3.5" /> Reply via Email
                      </button>
                    )}
                    <button type="button" className="admin-table-action" onClick={() => exportMessagePdf(selected)}>
                      <Download className="size-3.5" /> A4 PDF
                    </button>
                    {!selected.readAt && (
                      <button type="button" className="admin-table-action" disabled={markingRead} onClick={() => onRead(selected.id)}>
                        Mark Read
                      </button>
                    )}
                    {selected.deliveryStatus === "failed" && (
                      <button type="button" className="admin-table-action" disabled={retrying} onClick={() => onRetry(selected.id)}>
                        <RefreshCw className="size-3.5" /> Retry SMTP
                      </button>
                    )}
                    <button
                      type="button"
                      className="admin-table-action admin-danger"
                      disabled={deleting}
                      onClick={() => setConfirmDeleteTarget(selected)}
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                </div>
                <div className="mt-4 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">{selected.message}</div>
                {selected.deliveryError && (
                  <p className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                    {selected.deliveryError}
                  </p>
                )}
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Content Manager (with A4 Form Wrapper & Live Preview)                      */
/* -------------------------------------------------------------------------- */

function ContentManager({ rows, editing, form, setForm, onSave, saving, onOpenEditor, onCancel, onDelete, deleting, pageCatalog }: any) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [showPreview, setShowPreview] = useState(false);
  const pageSize = 10;

  const filteredRows = rows.filter((row: any) => {
    const matchesSearch = `${row.slug} ${row.title} ${row.summary ?? ""}`.toLowerCase().includes(search.trim().toLowerCase());
    return matchesSearch && (statusFilter === "all" || row.status === statusFilter);
  });
  const pageCount = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const pageRows = filteredRows.slice((page - 1) * pageSize, page * pageSize);
  const layout = parseCmsPageLayout(form.body);
  const canSave = /^[a-zA-Z0-9_-]{1,120}$/.test(form.slug) && form.title.trim() && form.summary.trim() && !!layout;
  const updateLayout = (nextLayout: NonNullable<typeof layout>) =>
    setForm((current: any) => ({ ...current, body: JSON.stringify(nextLayout, null, 2) }));
  const updateSection = (index: number, patch: Partial<CmsPageSection>) => {
    if (!layout) return;
    updateLayout({ ...layout, sections: layout.sections.map((section, sectionIndex) => (sectionIndex === index ? { ...section, ...patch } : section)) });
  };
  const moveSection = (index: number, destination: number) => {
    if (!layout || destination < 0 || destination >= layout.sections.length) return;
    const sections = [...layout.sections];
    const [section] = sections.splice(index, 1);
    sections.splice(destination, 0, section);
    updateLayout({ ...layout, sections });
  };
  const addSection = (type: CmsPageSection["type"]) => {
    if (!layout) return;
    const templates: Record<CmsPageSection["type"], CmsPageSection> = {
      text: { type, title: "New section", body: "" },
      image: { type, title: "Photo", body: "", imageUrl: "", imageAlt: "" },
      cards: { type, title: "Featured items", items: [{ title: "New item", body: "" }] },
      callout: { type, title: "Get involved", body: "", buttonLabel: "Learn more", buttonHref: "/contact" },
    };
    updateLayout({ ...layout, sections: [...layout.sections, templates[type]] });
  };
  const updateCard = (sectionIndex: number, cardIndex: number, patch: Partial<NonNullable<CmsPageSection["items"]>[number]>) => {
    if (!layout) return;
    const section = layout.sections[sectionIndex];
    if (section.type !== "cards") return;
    updateSection(sectionIndex, { items: section.items?.map((item, index) => (index === cardIndex ? { ...item, ...patch } : item)) });
  };

  return (
    <div className="admin-content">
      {editing !== null && (
        <div className="space-y-3">
          <div className="no-print flex items-center justify-between gap-3">
            <button type="button" className="button-secondary text-xs" onClick={() => setShowPreview((v) => !v)} disabled={!layout}>
              {showPreview ? "Hide Public Render Preview" : "Preview Live Page Render"}
            </button>
            <button type="button" className="button-secondary text-xs" onClick={onCancel}>
              <X className="size-3.5" /> Close Page Editor
            </button>
          </div>

          <A4AdminFormWrapper
            formCode="PTRP-ADM-CMS"
            formType="admin_content"
            title={editing ? `Edit Page Content: /${form.slug}` : "New Public Page Content Specification"}
            recordId={editing || null}
            draftStorageKey="admin_content"
            onSaveDraftPayload={form}
            onClear={() => setForm({ slug: "", title: "", summary: "", body: emptyCmsLayout, status: "draft" })}
            onSubmit={() => {
              if (!canSave) {
                toast.error("Valid slug, title, description, and JSON sections are required.");
                return;
              }
              onSave();
            }}
            submitting={saving}
            submitLabel={form.status === "published" ? "Publish Page" : "Save Draft"}
            pdfSections={() => [
              {
                title: "Page Identity & Hero Metadata",
                fields: [
                  { label: "URL Slug", value: `/${form.slug}` },
                  { label: "Page Title", value: form.title },
                  { label: "Status", value: form.status },
                  { label: "Hero Eyebrow", value: layout?.eyebrow ?? "" },
                ],
                paragraphs: [{ label: "Page Summary", text: form.summary }],
              },
              {
                title: "Configured Layout Sections",
                table: {
                  columns: ["Type", "Section Title", "Summary"],
                  rows: (layout?.sections ?? []).map((s) => [s.type, s.title ?? "—", (s.body ?? "").slice(0, 140) || "—"]),
                },
              },
            ]}
          >
            <A4Section number={1} title="Page Identity & Hero Configuration">
              <A4FieldGrid columns={2}>
                <A4Input
                  label="Page Slug"
                  required
                  disabled={Boolean(editing)}
                  value={form.slug}
                  onChange={(v) => setForm({ ...form, slug: v.toLowerCase().replace(/[^a-z0-9_-]/g, "-") })}
                  placeholder="about"
                />
                <A4Input label="Page Title" required value={form.title} onChange={(v) => setForm({ ...form, title: v })} />
                <A4Textarea label="Page Description" required value={form.summary} onChange={(v) => setForm({ ...form, summary: v })} rows={2} />
                <A4Input
                  label="Hero Eyebrow"
                  value={layout?.eyebrow ?? ""}
                  onChange={(v) => layout && updateLayout({ ...layout, eyebrow: v })}
                  maxLength={120}
                />
                <A4Input
                  label="Hero Image URL"
                  value={layout?.heroImage ?? ""}
                  onChange={(v) => layout && updateLayout({ ...layout, heroImage: v })}
                  maxLength={2000}
                />
                <A4Input
                  label="Hero Image Alt Text"
                  value={layout?.heroImageAlt ?? ""}
                  onChange={(v) => layout && updateLayout({ ...layout, heroImageAlt: v })}
                  maxLength={255}
                />
                <A4Select
                  label="Publication Status"
                  value={form.status}
                  onChange={(v) => setForm({ ...form, status: v as "draft" | "published" })}
                  options={[
                    { value: "draft", label: "Draft" },
                    { value: "published", label: "Published" },
                  ]}
                />
              </A4FieldGrid>
            </A4Section>

            <A4Section number={2} title="Visual Section Builder">
              <div className="no-print flex flex-wrap items-center justify-between gap-2">
                <p className={`text-xs font-semibold ${layout ? "text-emerald-700" : "text-rose-600"}`}>
                  {layout ? `${layout.sections.length} valid section(s)` : "Invalid JSON layout."}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {(["text", "image", "cards", "callout"] as const).map((type) => (
                    <button
                      key={type}
                      type="button"
                      className="admin-table-action"
                      disabled={!layout || layout.sections.length >= 100}
                      onClick={() => addSection(type)}
                    >
                      <Plus className="size-3.5" /> {type}
                    </button>
                  ))}
                </div>
              </div>

              {layout && layout.sections.length > 0 && (
                <div className="grid gap-3">
                  {layout.sections.map((section, index) => (
                    <article
                      key={`${section.type}-${index}`}
                      draggable
                      onDragStart={(event) => event.dataTransfer.setData("text/plain", String(index))}
                      onDragOver={(event) => event.preventDefault()}
                      onDrop={(event) => {
                        event.preventDefault();
                        const source = Number(event.dataTransfer.getData("text/plain"));
                        if (Number.isInteger(source)) moveSection(source, index);
                      }}
                      className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5"
                    >
                      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 text-xs font-bold capitalize text-[#0b2347]">
                          <GripVertical className="no-print size-3.5 text-slate-400" />
                          {section.type} section {index + 1}
                        </div>
                        <div className="no-print flex flex-wrap gap-1">
                          <button type="button" className="admin-table-action" disabled={index === 0} onClick={() => moveSection(index, index - 1)}>
                            <ArrowUp className="size-3" />
                          </button>
                          <button type="button" className="admin-table-action" disabled={index === layout.sections.length - 1} onClick={() => moveSection(index, index + 1)}>
                            <ArrowDown className="size-3" />
                          </button>
                          <button
                            type="button"
                            className="admin-table-action"
                            onClick={() =>
                              updateLayout({
                                ...layout,
                                sections: [
                                  ...layout.sections.slice(0, index + 1),
                                  { ...section, items: section.items?.map((item) => ({ ...item })) },
                                  ...layout.sections.slice(index + 1),
                                ],
                              })
                            }
                          >
                            <Copy className="size-3" />
                          </button>
                          <button
                            type="button"
                            className="admin-table-action admin-danger"
                            onClick={() => updateLayout({ ...layout, sections: layout.sections.filter((_, sIdx) => sIdx !== index) })}
                          >
                            <Trash2 className="size-3" />
                          </button>
                        </div>
                      </div>
                      <A4FieldGrid columns={2}>
                        <A4Input label="Section Heading" fullWidth value={section.title ?? ""} onChange={(v) => updateSection(index, { title: v })} />
                        {(section.type === "text" || section.type === "callout" || section.type === "image") && (
                          <A4Textarea
                            label={section.type === "image" ? "Caption" : "Body Text"}
                            value={section.body ?? ""}
                            onChange={(v) => updateSection(index, { body: v })}
                            rows={2}
                          />
                        )}
                        {section.type === "image" && (
                          <>
                            <A4Input label="Image URL" value={section.imageUrl ?? ""} onChange={(v) => updateSection(index, { imageUrl: v })} />
                            <A4Input label="Image Alt" value={section.imageAlt ?? ""} onChange={(v) => updateSection(index, { imageAlt: v })} />
                          </>
                        )}
                        {section.type === "callout" && (
                          <>
                            <A4Input label="Button Label" value={section.buttonLabel ?? ""} onChange={(v) => updateSection(index, { buttonLabel: v })} />
                            <A4Input label="Button Destination" value={section.buttonHref ?? ""} onChange={(v) => updateSection(index, { buttonHref: v })} />
                          </>
                        )}
                      </A4FieldGrid>
                      {section.type === "cards" && (
                        <div className="mt-2.5 space-y-2">
                          {section.items?.map((item, cardIndex) => (
                            <div key={cardIndex} className="grid gap-2 rounded border border-slate-200 bg-white p-2.5 sm:grid-cols-2">
                              <A4Input label="Card Title" value={item.title} onChange={(v) => updateCard(index, cardIndex, { title: v })} />
                              <A4Input label="Description" value={item.body ?? ""} onChange={(v) => updateCard(index, cardIndex, { body: v })} />
                              <A4Input label="Image URL" value={item.imageUrl ?? ""} onChange={(v) => updateCard(index, cardIndex, { imageUrl: v })} />
                              <A4Input label="Link Destination" value={item.href ?? ""} onChange={(v) => updateCard(index, cardIndex, { href: v })} />
                              <button
                                type="button"
                                className="no-print admin-table-action admin-danger sm:col-span-2 sm:justify-self-start"
                                onClick={() => updateSection(index, { items: section.items?.filter((_, idx) => idx !== cardIndex) })}
                              >
                                <Trash2 className="size-3" /> Remove Card
                              </button>
                            </div>
                          ))}
                          <button
                            type="button"
                            className="no-print admin-table-action"
                            disabled={(section.items?.length ?? 0) >= 30}
                            onClick={() => updateSection(index, { items: [...(section.items ?? []), { title: "New item", body: "" }] })}
                          >
                            <Plus className="size-3" /> Add Card
                          </button>
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </A4Section>
          </A4AdminFormWrapper>

          {showPreview && layout && (
            <div className="no-print overflow-hidden rounded-xl border border-slate-200 bg-white">
              <CmsPageRenderer title={form.title} summary={form.summary} layout={layout} />
            </div>
          )}
        </div>
      )}

      <section className="admin-panel no-print">
        <div className="admin-panel-heading">
          <div>
            <p className="eyebrow text-[#0284c7]">Website Pages</p>
            <h3>{filteredRows.length} matching page record(s)</h3>
          </div>
          <button type="button" className="button-primary text-xs" onClick={() => onOpenEditor()}>
            <Plus className="size-4" /> Add Page
          </button>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto]">
          <input
            className="rounded-lg border border-slate-200 px-3 py-2 text-xs outline-none focus:border-[#0284c7]"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            placeholder="Search pages by slug, title, or description…"
          />
          <select
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold"
            value={statusFilter}
            onChange={(event) => {
              setStatusFilter(event.target.value);
              setPage(1);
            }}
          >
            <option value="all">All statuses</option>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
          </select>
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {pageCatalog
            .filter((item: any) => !rows.some((row: any) => row.slug === item.slug))
            .map((item: any) => (
              <button key={item.slug} type="button" className="admin-table-action rounded-full px-3 py-1" onClick={() => onOpenEditor(item)}>
                + Create {item.label}
              </button>
            ))}
        </div>

        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Slug</th>
                <th>Title</th>
                <th>Status</th>
                <th>Updated</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {pageRows.length ? (
                pageRows.map((row: any) => (
                  <tr key={row.id}>
                    <td><strong>{row.slug}</strong><span>/{row.slug}</span></td>
                    <td>{row.title}</td>
                    <td><span className={`admin-status ${row.status === "published" ? "admin-status-published" : "admin-status-draft"}`}>{row.status}</span></td>
                    <td>{row.updatedAt ? new Date(row.updatedAt).toLocaleDateString() : "—"}</td>
                    <td className="admin-row-actions">
                      <button type="button" className="admin-table-action" onClick={() => onOpenEditor(row)}><Pencil className="size-3.5" /> Edit</button>
                      <button type="button" className="admin-table-action admin-danger" disabled={deleting} onClick={() => onDelete(row)}><Trash2 className="size-3.5" /></button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr><td colSpan={5} className="admin-empty">No page overrides match. Bundled public pages remain active.</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="mt-4 flex items-center justify-between text-xs text-slate-500">
          <span>Page {Math.min(page, pageCount)} of {pageCount}</span>
          <div className="flex gap-2">
            <button type="button" className="admin-table-action" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>Previous</button>
            <button type="button" className="admin-table-action" disabled={page >= pageCount} onClick={() => setPage((p) => Math.min(pageCount, p + 1))}>Next</button>
          </div>
        </div>
      </section>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Page Banners Live Studio (reusing defaultPageBannerConfig + Media Picker)  */
/* -------------------------------------------------------------------------- */

function BannerManager({
  rows,
  mediaRows,
  onSave,
  onDelete,
  saving,
  deleting,
}: {
  rows: any[];
  mediaRows: any[];
  onSave: (input: Record<string, unknown>) => void;
  onDelete: (slug: string) => void;
  saving: boolean;
  deleting: boolean;
}) {
  const [selectedSlug, setSelectedSlug] = useState(bannerCatalog[0].slug);
  const selectedPage = bannerCatalog.find((page) => page.slug === selectedSlug) ?? bannerCatalog[0];
  const existing = rows.find((row) => row.slug === selectedSlug);
  const defaultMeta = defaultPageBannerConfig[selectedSlug];

  const [form, setForm] = useState({
    eyebrow: "",
    title: "",
    description: "",
    imageUrl: selectedPage.imageUrl,
    imageAlt: defaultMeta?.alt ?? "",
    imagePosition: defaultMeta?.position ?? "center",
    isVisible: true,
  });
  const [uploading, setUploading] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  useEffect(() => {
    setForm({
      eyebrow: existing?.eyebrow ?? "",
      title: existing?.title ?? "",
      description: existing?.description ?? "",
      imageUrl: existing ? existing.imageUrl : selectedPage.imageUrl,
      imageAlt: existing?.imageAlt ?? defaultMeta?.alt ?? "",
      imagePosition: existing?.imagePosition ?? "center",
      isVisible: existing ? Boolean(Number(existing.isVisible)) : true,
    });
  }, [existing, selectedPage, defaultMeta]);

  const uploadBanner = async (file: File) => {
    if (!file.type.startsWith("image/") || file.type === "image/svg+xml") {
      toast.error("Choose a PNG, JPEG, GIF, or WebP banner image.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error("Banner images are limited to 10 MB.");
      return;
    }
    setUploading(true);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
        reader.onerror = () => reject(reader.error ?? new Error("Could not read image."));
        reader.readAsDataURL(file);
      });
      const uploaded = await apiRequest<{ url: string }>("admin/media/upload", {
        method: "POST",
        body: { filename: file.name, mimeType: file.type, size: file.size, base64, altText: form.imageAlt || `${selectedPage.label} PTRP banner` },
      });
      setForm((current) => ({ ...current, imageUrl: uploaded.url, isVisible: true }));
      toast.success("Banner image uploaded. Click Save Banner to apply.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Banner image upload failed.");
    } finally {
      setUploading(false);
    }
  };

  const submit = () => {
    if (form.imageUrl.trim() && !form.imageAlt.trim()) {
      toast.error("Add descriptive alt text for the banner image.");
      return;
    }
    onSave({ slug: selectedSlug, ...form });
  };

  const approvedImages = mediaRows.filter((m: any) => m.mimeType?.startsWith("image/") && m.status !== "archived");

  return (
    <div className="admin-content">
      <ConfirmDialog
        open={confirmResetOpen}
        title="Reset page banner to PTRP default?"
        description={`Remove the custom banner override for "${selectedPage.label}" and restore the bundled PTRP photography?`}
        confirmLabel="Reset Banner"
        tone="warning"
        loading={deleting}
        onCancel={() => setConfirmResetOpen(false)}
        onConfirm={() => {
          onDelete(selectedSlug);
          setConfirmResetOpen(false);
        }}
      />

      {/* Live Glassmorphic PageHero Studio Preview */}
      <section className="admin-panel no-print">
        <div className="admin-panel-heading">
          <div>
            <p className="eyebrow text-[#0284c7]">Live Hero Preview Studio</p>
            <h3>{selectedPage.label} · Public Page Hero</h3>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-[#0b2347]"
              value={selectedSlug}
              onChange={(event) => setSelectedSlug(event.target.value)}
            >
              {bannerCatalog.map((page) => (
                <option key={page.slug} value={page.slug}>
                  {page.label} ({page.slug})
                </option>
              ))}
            </select>
            {existing && (
              <button type="button" className="admin-table-action admin-danger" onClick={() => setConfirmResetOpen(true)}>
                Reset Default
              </button>
            )}
          </div>
        </div>

        <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="relative flex min-h-56 items-center overflow-hidden bg-[#111827] px-6 pb-14 pt-8 text-white sm:px-10">
            {form.isVisible && (
              <PublicImage
                src={form.imageUrl || selectedPage.imageUrl}
                fallbackSrc={[selectedPage.imageUrl, "gallery/gallery-01.jpg"]}
                alt={form.imageAlt || ""}
                className="absolute inset-0 h-full w-full object-cover"
                objectPosition={form.imagePosition}
              />
            )}
            <div
              className="absolute inset-0"
              style={{ background: "linear-gradient(90deg, rgba(15,23,42,0.58) 0%, rgba(15,23,42,0.22) 55%, rgba(15,23,42,0.12) 100%)" }}
            />
            <div className="relative z-10 max-w-2xl">
              <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#7dd3fc]">
                PTR Alumni Network · {form.eyebrow || selectedPage.label}
              </p>
              <h4 className="font-display mt-1.5 text-2xl font-extrabold [text-shadow:0_2px_14px_rgba(0,0,0,0.55)] sm:text-3xl">
                {form.title || selectedPage.label}
              </h4>
              <p className="mt-2 text-xs leading-relaxed text-white/95 [text-shadow:0_1px_10px_rgba(0,0,0,0.6)]">
                {form.description || "Default page introductory description remains active when custom text is blank."}
              </p>
            </div>
          </div>
          <div className="relative z-10 -mt-8 grid gap-3 px-6 pb-5 sm:grid-cols-3 sm:px-10">
            {[0, 1, 2].map((i) => (
              <div key={i} className="rounded border border-slate-200 bg-white p-3 shadow-sm">
                <div className="h-2.5 w-6 rounded-sm bg-[#0098d9]" />
                <div className="mt-2 h-2.5 w-24 rounded bg-slate-200" />
                <div className="mt-1.5 h-2 w-full rounded bg-slate-100" />
              </div>
            ))}
          </div>
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {bannerCatalog.map((page) => {
            const configured = rows.some((row) => row.slug === page.slug);
            return (
              <button
                key={page.slug}
                type="button"
                onClick={() => setSelectedSlug(page.slug)}
                className={`admin-table-action rounded-full px-3 py-1 ${
                  selectedSlug === page.slug ? "border-[#0284c7] bg-sky-50 text-[#0284c7]" : ""
                }`}
              >
                {page.label}
                {configured ? " · custom" : ""}
              </button>
            );
          })}
        </div>
      </section>

      <A4AdminFormWrapper
        formCode="PTRP-ADM-BNR"
        formType="admin_banner"
        title={`Page Banner Specification: ${selectedPage.label}`}
        recordId={selectedSlug}
        draftStorageKey={`admin_banner_${selectedSlug}`}
        onSaveDraftPayload={form}
        onClear={() =>
          setForm({
            eyebrow: "",
            title: "",
            description: "",
            imageUrl: selectedPage.imageUrl,
            imageAlt: defaultMeta?.alt ?? "",
            imagePosition: "center",
            isVisible: true,
          })
        }
        onSubmit={submit}
        submitting={saving || uploading}
        submitLabel="Save Banner"
        pdfSections={() => [
          {
            title: "Page Banner Media & Copy",
            fields: [
              { label: "Route Slug", value: `/${selectedSlug}` },
              { label: "Page Label", value: selectedPage.label },
              { label: "Eyebrow Override", value: form.eyebrow },
              { label: "Focal Position", value: form.imagePosition },
              { label: "Image Visible", value: form.isVisible ? "Yes" : "No" },
              { label: "Image URL", value: form.imageUrl, fullWidth: true },
              { label: "Image Alt Text", value: form.imageAlt, fullWidth: true },
            ],
            paragraphs: [
              { label: "Title Override", text: form.title },
              { label: "Description Override", text: form.description },
            ],
          },
        ]}
      >
        <A4Section number={1} title="Banner Copy & Photography Controls">
          <A4FieldGrid columns={2}>
            <A4Input label="Eyebrow Override" value={form.eyebrow} onChange={(v) => setForm({ ...form, eyebrow: v })} placeholder="Leave blank for default" />
            <A4Select
              label="Image Focal Position"
              value={form.imagePosition}
              onChange={(v) => setForm({ ...form, imagePosition: v })}
              options={[
                { value: "center", label: "Center" },
                { value: "center 35%", label: "Center (upper focus)" },
                { value: "center 65%", label: "Center (lower focus)" },
                { value: "left center", label: "Left focus" },
                { value: "right center", label: "Right focus" },
              ]}
            />
            <A4Input label="Banner Title Override" fullWidth value={form.title} onChange={(v) => setForm({ ...form, title: v })} placeholder="Leave blank for default" />
            <A4Textarea label="Banner Description Override" value={form.description} onChange={(v) => setForm({ ...form, description: v })} rows={2} placeholder="Leave blank for default" />
            <A4Input label="Image URL" fullWidth value={form.imageUrl} onChange={(v) => setForm({ ...form, imageUrl: v })} />
            <A4Input label="Descriptive Alt Text" required value={form.imageAlt} onChange={(v) => setForm({ ...form, imageAlt: v })} placeholder="Describe photograph for accessibility" />
          </A4FieldGrid>

          <div className="no-print flex flex-wrap items-center gap-3 pt-1">
            <label className="upload-drop flex-1 py-4">
              <UploadCloud className="size-5 text-[#0284c7]" />
              <strong>{uploading ? "Uploading image…" : "Upload New Landscape Banner"}</strong>
              <small>PNG, JPEG, GIF or WebP · Up to 10 MB</small>
              <input type="file" accept="image/jpeg,image/png,image/gif,image/webp" disabled={uploading} onChange={(e) => e.target.files?.[0] && uploadBanner(e.target.files[0])} />
            </label>
            <button type="button" onClick={() => setPickerOpen((v) => !v)} className="button-secondary text-xs">
              Pick from Media Library ({approvedImages.length})
            </button>
          </div>

          {pickerOpen && approvedImages.length > 0 && (
            <div className="no-print grid max-h-56 grid-cols-3 gap-2 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 p-2 sm:grid-cols-5">
              {approvedImages.map((img: any) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => {
                    setForm((cur) => ({ ...cur, imageUrl: img.url, imageAlt: img.altText || cur.imageAlt, isVisible: true }));
                    setPickerOpen(false);
                  }}
                  className="overflow-hidden rounded border border-slate-200 bg-white hover:border-[#0284c7]"
                >
                  <PublicImage src={img.url} alt={img.altText || img.filename} className="h-16 w-full object-cover" />
                </button>
              ))}
            </div>
          )}

          <label className="flex items-center gap-2.5 text-xs font-medium text-slate-700">
            <input type="checkbox" checked={form.isVisible} onChange={(e) => setForm({ ...form, isVisible: e.target.checked })} className="size-4 accent-[#0284c7]" />
            <span>Display background photography on this page hero</span>
          </label>
        </A4Section>
      </A4AdminFormWrapper>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Media Library Manager (Grid / List View + Alt Text & Approval Controls)    */
/* -------------------------------------------------------------------------- */

function UploadManager({
  rows,
  altText,
  setAltText,
  folder,
  setFolder,
  assignedPage,
  setAssignedPage,
  batchProgress,
  fileRef,
  onFiles,
  uploading,
  onUpdateMedia,
  onDeleteMedia,
  canDelete,
}: any) {
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [statusFilter, setStatusFilter] = useState<"all" | "approved" | "pending" | "archived">("all");
  const [folderFilter, setFolderFilter] = useState("all");
  const [editingMediaId, setEditingMediaId] = useState<number | null>(null);
  const [editDraft, setEditDraft] = useState({
    altText: "",
    folder: "general",
    title: "",
    caption: "",
    assignedPage: "",
    focalPoint: "center center",
  });
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);

  const folders = ["general", "residents", "schools", "events", "best_practices", "banners", "stakeholders"];

  const filtered = rows.filter(
    (r: any) =>
      (statusFilter === "all" || r.status === statusFilter) &&
      (folderFilter === "all" || (r.folder || "general") === folderFilter),
  );

  return (
    <div className="admin-content">
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete media asset permanently?"
        description={`Remove "${deleteTarget?.filename}" from the Media Library and server storage? Existing pages referencing its URL will lose this asset.`}
        confirmLabel="Delete Asset"
        onConfirm={() => {
          if (deleteTarget && onDeleteMedia) onDeleteMedia(deleteTarget.id);
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
      <section className="admin-panel upload-panel">
        <div>
          <p className="eyebrow text-[#0284c7]">Batch Media Uploader (&gt;5 Images Supported)</p>
          <h3>Upload Multi-File Assets to Managed Storage</h3>
          <p className="admin-muted mt-1">
            Select multiple images at once (5, 10+ files queued sequentially) or videos/PDF/Word/PowerPoint files up to 10 MB each.
          </p>
        </div>
        <div className="upload-controls space-y-3">
          <div className="grid gap-3 sm:grid-cols-3">
            <label>
              Default Folder / Category
              <select
                value={folder}
                onChange={(e) => setFolder(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold"
              >
                {folders.map((f) => (
                  <option key={f} value={f}>
                    {f.replace("_", " ")}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Assigned Website Page (optional)
              <input
                value={assignedPage}
                onChange={(e) => setAssignedPage(e.target.value)}
                placeholder="e.g. home, team, gallery"
              />
            </label>
            <label>
              Accessibility Alt Text
              <input
                value={altText}
                onChange={(e) => setAltText(e.target.value)}
                placeholder="Describe uploaded assets"
              />
            </label>
          </div>

          <label className="upload-drop">
            <UploadCloud className="size-7 text-[#0284c7]" />
            <strong>{batchProgress || (uploading ? "Uploading batch securely…" : "Choose or Drop Multiple Files (5+ Images)")}</strong>
            <small>MIME type and byte size validated before storage · Hover any card to view uncropped photo</small>
            <input
              ref={fileRef}
              type="file"
              multiple
              accept="image/*,video/mp4,video/webm,application/pdf,.doc,.docx,.ppt,.pptx,.txt"
              disabled={uploading}
              onChange={(e) => e.target.files?.length && onFiles(e.target.files)}
            />
          </label>
        </div>
      </section>

      <section className="admin-panel">
        <div className="admin-panel-heading">
          <div>
            <p className="eyebrow text-[#0284c7]">Media Library</p>
            <h3>{filtered.length} asset(s)</h3>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={folderFilter}
              onChange={(e) => setFolderFilter(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold"
            >
              <option value="all">All Folders</option>
              {folders.map((f) => (
                <option key={f} value={f}>
                  {f.replace("_", " ")}
                </option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold"
            >
              <option value="all">All Statuses</option>
              <option value="approved">Approved</option>
              <option value="pending">Pending</option>
              <option value="archived">Archived</option>
            </select>
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5">
              <button type="button" onClick={() => setViewMode("grid")} className={`rounded p-1.5 ${viewMode === "grid" ? "bg-white text-[#0284c7] shadow-xs" : "text-slate-500"}`} aria-label="Grid view">
                <LayoutGrid className="size-3.5" />
              </button>
              <button type="button" onClick={() => setViewMode("list")} className={`rounded p-1.5 ${viewMode === "list" ? "bg-white text-[#0284c7] shadow-xs" : "text-slate-500"}`} aria-label="List view">
                <List className="size-3.5" />
              </button>
            </div>
          </div>
        </div>

        {filtered.length === 0 ? (
          <p className="admin-empty">No media assets match this filter.</p>
        ) : viewMode === "grid" ? (
          <div className="admin-media-grid">
            {filtered.map((row: any) => (
              <article className="admin-media-card overflow-visible" key={row.id}>
                {row.mimeType?.startsWith("image/") ? (
                  <div className="p-2 pb-0">
                    <HoverPreviewImage
                      src={row.url}
                      alt={row.altText || row.title || row.filename}
                      aspectClassName="aspect-[16/10]"
                      objectPosition={row.focalPoint || "center center"}
                      className="h-full w-full object-cover"
                    />
                  </div>
                ) : (
                  <div className="admin-media-file">
                    <FileText className="size-7" />
                    <span>{row.mimeType?.split("/").pop()}</span>
                  </div>
                )}
                <div className="admin-media-meta">
                  <div className="flex items-center justify-between gap-1">
                    <strong title={row.filename}>{row.title || row.filename}</strong>
                    <span className="rounded bg-sky-50 px-1.5 py-0.5 text-[10px] font-bold text-[#0284c7]">
                      {row.folder || "general"}
                    </span>
                  </div>
                  <span>{Math.round(row.size / 1024)} KB · {row.status}{row.assignedPage ? ` · /${row.assignedPage}` : ""}</span>
                  {editingMediaId === row.id ? (
                    <div className="mt-2 space-y-1.5 rounded-xl border border-slate-200 bg-slate-50 p-2">
                      <input
                        value={editDraft.title}
                        onChange={(e) => setEditDraft({ ...editDraft, title: e.target.value })}
                        className="w-full rounded border px-2 py-1 text-[11px]"
                        placeholder="Title"
                      />
                      <input
                        value={editDraft.altText}
                        onChange={(e) => setEditDraft({ ...editDraft, altText: e.target.value })}
                        className="w-full rounded border px-2 py-1 text-[11px]"
                        placeholder="Alt text"
                      />
                      <input
                        value={editDraft.caption}
                        onChange={(e) => setEditDraft({ ...editDraft, caption: e.target.value })}
                        className="w-full rounded border px-2 py-1 text-[11px]"
                        placeholder="Caption"
                      />
                      <div className="grid grid-cols-2 gap-1">
                        <select
                          value={editDraft.folder}
                          onChange={(e) => setEditDraft({ ...editDraft, folder: e.target.value })}
                          className="rounded border bg-white px-1.5 py-1 text-[10px]"
                        >
                          {folders.map((f) => (
                            <option key={f} value={f}>{f}</option>
                          ))}
                        </select>
                        <select
                          value={editDraft.focalPoint}
                          onChange={(e) => setEditDraft({ ...editDraft, focalPoint: e.target.value })}
                          className="rounded border bg-white px-1.5 py-1 text-[10px]"
                        >
                          <option value="center center">Center</option>
                          <option value="center 20%">Top / Faces</option>
                          <option value="center bottom">Bottom</option>
                        </select>
                      </div>
                      <input
                        value={editDraft.assignedPage}
                        onChange={(e) => setEditDraft({ ...editDraft, assignedPage: e.target.value })}
                        className="w-full rounded border px-2 py-1 text-[11px]"
                        placeholder="Assigned page slug"
                      />
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            onUpdateMedia({ id: row.id, ...editDraft });
                            setEditingMediaId(null);
                          }}
                          className="rounded bg-[#0284c7] px-2.5 py-1 text-[10px] font-bold text-white"
                        >
                          Save Metadata
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingMediaId(null)}
                          className="rounded border px-2 py-1 text-[10px] font-semibold text-slate-600"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <p className="truncate text-[11px] text-slate-500">{row.caption || row.altText || "No alt text"}</p>
                  )}
                  <div className="admin-media-actions flex flex-wrap gap-2 pt-1 text-[11px] font-bold">
                    <a href={resolveMediaUrl(row.url) || row.url} target="_blank" rel="noreferrer" className="text-[#0284c7] hover:underline">Open</a>
                    <button type="button" onClick={() => { navigator.clipboard?.writeText(row.url); toast.success("URL copied"); }} className="text-slate-600 hover:text-[#0b2347]">Copy URL</button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingMediaId(row.id);
                        setEditDraft({
                          altText: row.altText || "",
                          folder: row.folder || "general",
                          title: row.title || "",
                          caption: row.caption || "",
                          assignedPage: row.assignedPage || "",
                          focalPoint: row.focalPoint || "center center",
                        });
                      }}
                      className="text-slate-600 hover:text-[#0b2347]"
                    >
                      Edit Meta
                    </button>
                    {row.status !== "approved" && (
                      <button type="button" onClick={() => onUpdateMedia({ id: row.id, status: "approved" })} className="text-emerald-700">Approve</button>
                    )}
                    {row.status !== "archived" && (
                      <button type="button" onClick={() => onUpdateMedia({ id: row.id, status: "archived" })} className="text-amber-600">Archive</button>
                    )}
                    {canDelete && (
                      <button type="button" onClick={() => setDeleteTarget(row)} className="text-rose-600 hover:underline">Delete</button>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>File</th>
                  <th>Folder</th>
                  <th>Alt / Caption</th>
                  <th>Size</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {filtered.map((row: any) => (
                  <tr key={row.id}>
                    <td><strong>{row.title || row.filename}</strong><span>{row.mimeType}</span></td>
                    <td><span className="admin-status admin-status-info">{row.folder || "general"}</span></td>
                    <td>{row.caption || row.altText || "—"}</td>
                    <td>{Math.round(row.size / 1024)} KB</td>
                    <td><span className={`admin-status ${row.status === "approved" ? "admin-status-published" : "admin-status-draft"}`}>{row.status}</span></td>
                    <td className="admin-row-actions">
                      <button type="button" className="admin-table-action" onClick={() => { navigator.clipboard?.writeText(row.url); toast.success("Copied URL"); }}>Copy URL</button>
                      {canDelete && (
                        <button type="button" className="admin-table-action text-rose-600" onClick={() => setDeleteTarget(row)}>Delete</button>
                      )}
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

/* -------------------------------------------------------------------------- */
/* Users & Roles Manager (A4 Forms + Super Admin Guards + Audit Logs)         */
/* -------------------------------------------------------------------------- */

function UsersManager({ rows, stats, logs, canManageSuperAdmins, onRole, onSetStatus, onUpdate, onCreate, onDelete, changing, onRefresh }: any) {
  const [showAdd, setShowAdd] = useState(false);
  const [resetId, setResetId] = useState<number | null>(null);
  const [editId, setEditId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);
  const [resetPasswordVal, setResetPasswordVal] = useState("");
  const [addForm, setAddForm] = useState({ name: "", email: "", password: "", role: "user" as UserRole, account_type: "public" as "public" | "resident_teacher" | "admin", account_status: "active" as "active" | "inactive" });
  const [editForm, setEditForm] = useState({ id: 0, name: "", email: "", role: "user" as UserRole, account_type: "public" as "public" | "resident_teacher" | "admin", account_status: "active" as "active" | "inactive" });
  const [search, setSearch] = useState("");
  const [filterRole, setFilterRole] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");
  const [filterType, setFilterType] = useState("all");
  const [saving, setSaving] = useState(false);

  const filteredRows = useMemo(() => {
    return rows.filter((row: any) => {
      const matchesSearch = search === "" || (row.name || "").toLowerCase().includes(search.toLowerCase()) || (row.email || "").toLowerCase().includes(search.toLowerCase());
      const matchesRole = filterRole === "all" || row.role === filterRole;
      const matchesStatus = filterStatus === "all" || row.account_status === filterStatus;
      const matchesType = filterType === "all" || row.account_type === filterType;
      return matchesSearch && matchesRole && matchesStatus && matchesType;
    });
  }, [rows, search, filterRole, filterStatus, filterType]);

  const handleAdd = async () => {
    if (!addForm.name || !addForm.email || !addForm.password) {
      toast.error("Name, email, and initial password are required.");
      return;
    }
    setSaving(true);
    try {
      await onCreate(addForm);
      setShowAdd(false);
      setAddForm({ name: "", email: "", password: "", role: "user", account_type: "public", account_status: "active" });
      onRefresh();
    } catch (error: any) {
      toast.error(error.message || "Failed to create user");
    } finally {
      setSaving(false);
    }
  };

  const handleResetPassword = async (id: number) => {
    if (!resetPasswordVal || resetPasswordVal.length < 8) {
      toast.error("Password must be at least 8 characters.");
      return;
    }
    setSaving(true);
    try {
      await apiRequest(`admin/users/${id}/reset-password`, { method: "POST", body: { password: resetPasswordVal } });
      toast.success("Password reset successfully");
      setResetId(null);
      setResetPasswordVal("");
    } catch (error: any) {
      toast.error(error.message || "Failed to reset password");
    } finally {
      setSaving(false);
    }
  };

  const handleSaveEdit = async (id: number) => {
    setSaving(true);
    try {
      await onUpdate(id, { name: editForm.name, email: editForm.email, role: editForm.role, account_type: editForm.account_type, account_status: editForm.account_status });
      setEditId(null);
      onRefresh();
    } catch (error: any) {
      toast.error(error.message || "Failed to update account");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="admin-content">
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete user account?"
        description={`Permanently remove "${deleteTarget?.name || deleteTarget?.email}"? This action cannot be undone.`}
        confirmLabel="Delete Account"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) onDelete(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />

      {/* User Statistics */}
      <div className="admin-stats no-print">
        <div className="admin-stat-card"><div className="admin-stat-top"><span>Total Accounts</span><UsersRound className="size-4 text-[#0284c7]" /></div><strong>{stats?.totalUsers ?? rows.length}</strong><small>Registered network accounts</small></div>
        <div className="admin-stat-card"><div className="admin-stat-top"><span>Administrators</span><ShieldCheck className="size-4 text-[#0284c7]" /></div><strong>{stats?.adminUsers ?? 0}</strong><small>Admin &amp; super admin</small></div>
        <div className="admin-stat-card"><div className="admin-stat-top"><span>Resident Accounts</span><GraduationCap className="size-4 text-emerald-600" /></div><strong>{stats?.residentTeacherUsers ?? 0}</strong><small>Verified educator logins</small></div>
        <div className="admin-stat-card"><div className="admin-stat-top"><span>Active Status</span><CheckCircle2 className="size-4 text-emerald-600" /></div><strong>{stats?.activeUsers ?? 0}</strong><small>{stats?.inactiveUsers ?? 0} inactive</small></div>
      </div>

      {/* Add User A4 Form */}
      {showAdd && (
        <div className="space-y-2">
          <div className="no-print flex justify-end">
            <button type="button" className="button-secondary text-xs" onClick={() => setShowAdd(false)}><X className="size-3.5" /> Close</button>
          </div>
          <A4AdminFormWrapper
            formCode="PTRP-ADM-USR"
            formType="admin_user"
            title="New Portal Account Authorization Form"
            draftStorageKey="admin_user_create"
            onSaveDraftPayload={{ name: addForm.name, email: addForm.email, role: addForm.role, account_type: addForm.account_type }}
            onClear={() => setAddForm({ name: "", email: "", password: "", role: "user", account_type: "public", account_status: "active" })}
            onSubmit={handleAdd}
            submitting={saving}
            submitLabel="Create Account"
            pdfSections={() => [
              {
                title: "Account Provisioning Particulars",
                fields: [
                  { label: "Full Name", value: addForm.name },
                  { label: "Email Address", value: addForm.email },
                  { label: "Assigned Role", value: addForm.role },
                  { label: "Account Type", value: addForm.account_type },
                  { label: "Account Status", value: addForm.account_status },
                ],
              },
            ]}
          >
            <A4Section number={1} title="Account Details & Role Assignment">
              <A4FieldGrid columns={2}>
                <A4Input label="Full Name" required value={addForm.name} onChange={(v) => setAddForm({ ...addForm, name: v })} />
                <A4Input label="Email Address" type="email" required value={addForm.email} onChange={(v) => setAddForm({ ...addForm, email: v })} />
                <A4Input label="Initial Password (min 8 chars)" type="password" required value={addForm.password} onChange={(v) => setAddForm({ ...addForm, password: v })} />
                <A4Select
                  label="Role Permission"
                  value={addForm.role}
                  onChange={(v) => setAddForm({ ...addForm, role: v as UserRole })}
                  options={[
                    { value: "user", label: "User / Member" },
                    { value: "coordinator", label: "Programme Coordinator" },
                    { value: "mentor", label: "Programme Mentor" },
                    { value: "editor", label: "Program Editor" },
                    { value: "admin", label: "Administrator" },
                    ...(canManageSuperAdmins ? [{ value: "super_admin", label: "Super Administrator" }] : []),
                  ]}
                />
                <A4Select
                  label="Account Type"
                  value={addForm.account_type}
                  onChange={(v) => setAddForm({ ...addForm, account_type: v as any })}
                  options={[
                    { value: "public", label: "Public User" },
                    { value: "resident_teacher", label: "Resident Teacher" },
                    { value: "admin", label: "Administrator" },
                  ]}
                />
                <A4Select
                  label="Account Status"
                  value={addForm.account_status}
                  onChange={(v) => setAddForm({ ...addForm, account_status: v as any })}
                  options={[
                    { value: "active", label: "Active" },
                    { value: "inactive", label: "Inactive" },
                  ]}
                />
              </A4FieldGrid>
            </A4Section>
          </A4AdminFormWrapper>
        </div>
      )}

      {/* Edit User A4 Form */}
      {editId !== null && (
        <div className="space-y-2">
          <div className="no-print flex justify-end">
            <button type="button" className="button-secondary text-xs" onClick={() => setEditId(null)}><X className="size-3.5" /> Close</button>
          </div>
          <A4AdminFormWrapper
            formCode="PTRP-ADM-USR"
            formType="admin_user_edit"
            title={`Update Account Permissions: ${editForm.name || editForm.email}`}
            recordId={editId}
            onSubmit={() => handleSaveEdit(editId)}
            submitting={saving}
            submitLabel="Save Account Changes"
            pdfSections={() => [
              {
                title: "Account Update Record",
                fields: [
                  { label: "Full Name", value: editForm.name },
                  { label: "Email Address", value: editForm.email },
                  { label: "Role Permission", value: editForm.role },
                  { label: "Account Type", value: editForm.account_type },
                  { label: "Account Status", value: editForm.account_status },
                ],
              },
            ]}
          >
            <A4Section number={1} title="Account Details & Access Control">
              <A4FieldGrid columns={2}>
                <A4Input label="Full Name" required value={editForm.name} onChange={(v) => setEditForm({ ...editForm, name: v })} />
                <A4Input label="Email Address" type="email" required value={editForm.email} onChange={(v) => setEditForm({ ...editForm, email: v })} />
                <A4Select
                  label="Role Permission"
                  value={editForm.role}
                  onChange={(v) => setEditForm({ ...editForm, role: v as UserRole })}
                  options={[
                    { value: "user", label: "User / Member" },
                    { value: "coordinator", label: "Programme Coordinator" },
                    { value: "mentor", label: "Programme Mentor" },
                    { value: "editor", label: "Program Editor" },
                    { value: "admin", label: "Administrator" },
                    ...(canManageSuperAdmins ? [{ value: "super_admin", label: "Super Administrator" }] : []),
                  ]}
                />
                <A4Select
                  label="Account Type"
                  value={editForm.account_type}
                  onChange={(v) => setEditForm({ ...editForm, account_type: v as any })}
                  options={[
                    { value: "public", label: "Public User" },
                    { value: "resident_teacher", label: "Resident Teacher" },
                    { value: "admin", label: "Administrator" },
                  ]}
                />
                <A4Select
                  label="Account Status"
                  value={editForm.account_status}
                  onChange={(v) => setEditForm({ ...editForm, account_status: v as any })}
                  options={[
                    { value: "active", label: "Active" },
                    { value: "inactive", label: "Inactive" },
                  ]}
                />
              </A4FieldGrid>
            </A4Section>
          </A4AdminFormWrapper>
        </div>
      )}

      {/* Password Reset Strip */}
      {resetId !== null && (
        <section className="admin-panel admin-editor no-print border-sky-300">
          <div className="admin-panel-heading">
            <div><p className="eyebrow text-[#0284c7]">Security Reset</p><h3>Reset Password for Account #{resetId}</h3></div>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <input
              type="password"
              placeholder="Enter new password (min 8 chars)"
              value={resetPasswordVal}
              onChange={(e) => setResetPasswordVal(e.target.value)}
              className="min-w-[240px] flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <button type="button" className="button-primary text-xs" onClick={() => handleResetPassword(resetId)} disabled={saving}>
              <KeyRound className="size-3.5" /> {saving ? "Updating…" : "Set Password"}
            </button>
            <button type="button" className="button-secondary text-xs" onClick={() => { setResetId(null); setResetPasswordVal(""); }}>
              Cancel
            </button>
          </div>
        </section>
      )}

      {/* Account Directory Table */}
      <section className="admin-panel no-print">
        <div className="admin-panel-heading">
          <div><p className="eyebrow text-[#0284c7]">Account Directory</p><h3>{filteredRows.length} account(s)</h3></div>
          <div className="flex gap-2">
            <button type="button" className="button-primary text-xs" onClick={() => { setShowAdd(true); setEditId(null); }} disabled={changing}><Plus className="size-4" /> Add Account</button>
            <button type="button" className="button-secondary text-xs" onClick={onRefresh}>Refresh</button>
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-4">
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name or email…" className="rounded-lg border border-slate-200 px-3 py-2 text-xs" />
          <select value={filterRole} onChange={(e) => setFilterRole(e.target.value)} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold">
            <option value="all">All Roles</option>
            <option value="super_admin">Super Admin</option>
            <option value="admin">Admin</option>
            <option value="editor">Editor</option>
            <option value="coordinator">Coordinator</option>
            <option value="mentor">Mentor</option>
            <option value="user">User</option>
          </select>
          <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold">
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
          <select value={filterType} onChange={(e) => setFilterType(e.target.value)} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold">
            <option value="all">All Account Types</option>
            <option value="public">Public User</option>
            <option value="resident_teacher">Resident Teacher</option>
            <option value="admin">Administrator</option>
          </select>
        </div>

        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr><th>Account</th><th>Type</th><th>Role</th><th>Status</th><th>Last Sign-in</th><th /></tr>
            </thead>
            <tbody>
              {filteredRows.length ? (
                filteredRows.map((row: any) => {
                  const locked = !canManageSuperAdmins && row.role === "super_admin";
                  return (
                    <tr key={row.id}>
                      <td><strong>{row.name || "Unnamed"}</strong><span>{row.email || "No email"}</span></td>
                      <td className="text-xs font-semibold capitalize">{String(row.account_type || "public").replace("_", " ")}</td>
                      <td><span className={`admin-status ${isAdminRoleBadge(row.role)}`}>{row.role === "super_admin" ? "Super Admin" : row.role}</span></td>
                      <td><span className={`admin-status ${row.account_status === "active" ? "admin-status-published" : "admin-status-draft"}`}>{row.account_status}</span></td>
                      <td>{row.lastSignedIn ? new Date(row.lastSignedIn).toLocaleDateString() : "—"}</td>
                      <td className="admin-row-actions">
                        <div className="inline-flex flex-wrap justify-end gap-1.5">
                          <button type="button" className="admin-table-action" disabled={locked} onClick={() => { setEditForm({ id: row.id, name: row.name ?? "", email: row.email ?? "", role: row.role, account_type: row.account_type, account_status: row.account_status }); setEditId(row.id); setShowAdd(false); }}>Edit</button>
                          <button type="button" className="admin-table-action" disabled={locked || changing} onClick={() => onSetStatus(row.id, row.account_status === "active" ? "inactive" : "active")}>{row.account_status === "active" ? "Deactivate" : "Activate"}</button>
                          <button type="button" className="admin-table-action" disabled={locked} onClick={() => { setResetId(row.id); setResetPasswordVal(""); }}>Password</button>
                          <button type="button" className="admin-table-action" disabled={locked || changing} onClick={() => onRole(row.id, row.role === "admin" ? "user" : row.role === "super_admin" ? "admin" : row.role === "editor" ? "admin" : "editor")}>{row.role === "admin" ? "Demote" : row.role === "editor" ? "Make Admin" : "Make Editor"}</button>
                          <button type="button" className="admin-table-action admin-danger" disabled={locked || changing} onClick={() => setDeleteTarget(row)}><Trash2 className="size-3.5" /></button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr><td colSpan={6} className="admin-empty">No accounts match those filters.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Audit Trail */}
      <section className="admin-panel no-print">
        <div className="admin-panel-heading">
          <div><p className="eyebrow text-[#0284c7]">Audit Trail</p><h3>Recent Administrative Actions</h3></div>
          <button type="button" className="button-secondary text-xs" onClick={onRefresh}>Refresh Logs</button>
        </div>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead><tr><th>Date</th><th>Administrator</th><th>Action</th><th>Entity</th><th>ID</th></tr></thead>
            <tbody>
              {logs.length ? (
                logs.slice(0, 12).map((log: any) => (
                  <tr key={log.id}>
                    <td>{log.createdAt ? new Date(log.createdAt).toLocaleString() : "—"}</td>
                    <td>{log.adminName || "System"}</td>
                    <td className="text-xs font-bold uppercase text-[#0b2347]">{log.action}</td>
                    <td>{log.entityType}</td>
                    <td>{log.entityId ?? "—"}</td>
                  </tr>
                ))
              ) : (
                <tr><td colSpan={5} className="admin-empty">No administrative audit entries yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function isAdminRoleBadge(role: string): string {
  if (role === "super_admin" || role === "admin") return "admin-status-published";
  if (role === "editor" || role === "coordinator" || role === "mentor") return "admin-status-info";
  return "admin-status-draft";
}
