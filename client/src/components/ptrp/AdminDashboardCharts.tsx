import { useMemo } from "react";
import {
  Activity,
  Award,
  Building2,
  CalendarClock,
  FileText,
  GraduationCap,
  HeartHandshake,
  Image as ImageIcon,
  Loader2,
  MailCheck,
  ShieldCheck,
  Sparkles,
  Users,
  UsersRound,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { queryKeys, useApiQuery } from "@/lib/api";
import { PublicImage } from "./PublicImage";

const CHART_COLORS = ["#0284c7", "#0d9488", "#0b2347", "#f59e0b", "#6366f1", "#ec4899", "#10b981"];

type DashboardChartsPayload = {
  kpis?: Record<string, number>;
  residentsBySchool?: Array<{ name: string; count: number }>;
  residentsByDistrict?: Array<{ name: string; count: number }>;
  residentsByCohort?: Array<{ name: string; count: number }>;
  genderDistribution?: Array<{ name: string; count: number }>;
  applicationStatusStats?: Array<{ status: string; count: number }>;
  bestPracticesByCategory?: Array<{ name: string; count: number }>;
  participationTrends?: Array<{ month: string; registrations: number }>;
  recentRegistrations?: Array<Record<string, any>>;
  recentActions?: Array<Record<string, any>>;
};

export function AdminDashboardCharts({
  onNavigate,
  onRegisterResident,
  userName,
}: {
  onNavigate: (tab: any) => void;
  onRegisterResident?: () => void;
  userName?: string;
}) {
  const chartsQuery = useApiQuery<DashboardChartsPayload>(
    queryKeys.adminDashboardCharts,
    "admin/dashboard-charts",
  );
  const recentUpdatesQuery = useApiQuery<any[]>(queryKeys.adminRecentUpdates, "admin/recent-updates");
  const data = chartsQuery.data;
  const recentUpdates = recentUpdatesQuery.data ?? [];
  const kpis = data?.kpis ?? {};

  const kpiCards = useMemo(
    () => [
      {
        tab: "resident-teachers",
        label: "Resident Teachers",
        value: kpis.totalResidents ?? 0,
        note: `${kpis.approvedResidents ?? 0} approved / published`,
        icon: GraduationCap,
        accent: "text-[#0284c7]",
      },
      {
        tab: "resident-teachers",
        label: "Pending Reviews",
        value: kpis.pendingApplications ?? 0,
        note: `${kpis.pendingFormSubmissions ?? 0} A4 forms awaiting review`,
        icon: CalendarClock,
        accent: "text-amber-600",
      },
      {
        tab: "coordinators",
        label: "Coordinators & Mentors",
        value: (kpis.totalCoordinators ?? 0) + (kpis.totalMentors ?? 0),
        note: `${kpis.totalCoordinators ?? 0} coordinators · ${kpis.totalMentors ?? 0} mentors`,
        icon: UsersRound,
        accent: "text-teal-600",
      },
      {
        tab: "stakeholders",
        label: "Program Stakeholders",
        value: kpis.totalStakeholders ?? 0,
        note: "Leadership, school heads & facilitators",
        icon: ShieldCheck,
        accent: "text-indigo-600",
      },
      {
        tab: "schools",
        label: "Model Schools & Cohorts",
        value: kpis.totalSchools ?? 0,
        note: `${kpis.activeCohorts ?? 0} active cohorts`,
        icon: Building2,
        accent: "text-emerald-600",
      },
      {
        tab: "resident-best-practices",
        label: "Best Practices",
        value: kpis.publishedBestPractices ?? 0,
        note: "Published educator innovations",
        icon: Award,
        accent: "text-[#0284c7]",
      },
      {
        tab: "uploads",
        label: "Gallery & Media Assets",
        value: kpis.galleryMediaCount ?? 0,
        note: `${kpis.totalArticles ?? 0} news articles`,
        icon: ImageIcon,
        accent: "text-sky-600",
      },
      {
        tab: "contact-messages",
        label: "Unread Messages",
        value: kpis.unreadMessages ?? 0,
        note: "Community inquiries inbox",
        icon: MailCheck,
        accent: "text-rose-600",
      },
    ],
    [kpis],
  );

  if (chartsQuery.isLoading && !data) {
    return (
      <div className="admin-content">
        <div className="admin-panel flex items-center gap-3 p-8 text-sm font-semibold text-slate-600">
          <Loader2 className="size-5 animate-spin text-[#0284c7]" />
          Loading real-time programme telemetry from PostgreSQL…
        </div>
      </div>
    );
  }

  return (
    <div className="admin-content">
      {/* Guided 1-Click Common Tasks Bar for Non-Technical Users */}
      <section className="rounded-2xl border border-white/10 bg-[#0b182e]/80 p-5 shadow-xl backdrop-blur-xl">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="max-w-2xl space-y-1.5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/35 bg-cyan-500/15 px-3 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-cyan-300">
              <Sparkles className="size-3" /> Institutional Supervision{userName ? ` · ${userName}` : ""}
            </span>
            <h2 className="font-display text-xl font-extrabold tracking-tight text-white sm:text-2xl">
              Welcome to PTR Alumni Network
            </h2>
            <p className="text-xs leading-relaxed text-slate-300 sm:text-sm">
              Choose a quick task below to register a new resident teacher, approve applications, or manage school &amp; website records.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => (onRegisterResident ? onRegisterResident() : onNavigate("teachers-hub"))}
              className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-300/60 bg-cyan-500 px-4 py-2.5 text-xs font-extrabold text-[#041021] shadow-lg transition hover:bg-cyan-400"
            >
              + Register New Resident
            </button>
            <button
              type="button"
              onClick={() => onNavigate("teachers-hub")}
              className="rounded-xl border border-white/15 bg-white/[0.06] px-4 py-2.5 text-xs font-bold text-slate-200 transition hover:bg-white/[0.12]"
            >
              Review Pending ({kpis.pendingApplications ?? 0})
            </button>
            <button
              type="button"
              onClick={() => onNavigate("leadership-hub")}
              className="rounded-xl border border-white/15 bg-white/[0.06] px-4 py-2.5 text-xs font-bold text-slate-200 transition hover:bg-white/[0.12]"
            >
              <HeartHandshake className="mr-1 inline size-3.5 text-cyan-300" /> Add Coordinator / Mentor
            </button>
            <button
              type="button"
              onClick={() => onNavigate("website-hub")}
              className="rounded-xl border border-white/15 bg-white/[0.06] px-4 py-2.5 text-xs font-bold text-slate-200 transition hover:bg-white/[0.12]"
            >
              Post News / Pages
            </button>
          </div>
        </div>
      </section>

      {/* KPI Cards */}
      <div className="admin-stats">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              type="button"
              onClick={() => onNavigate(card.tab)}
              className="admin-stat-card"
            >
              <div className="admin-stat-top">
                <span>{card.label}</span>
                <span className="flex size-9 items-center justify-center rounded-xl border border-white/10 bg-sky-500/15 text-cyan-300">
                  <Icon className="size-4" />
                </span>
              </div>
              <strong>{card.value}</strong>
              <small>{card.note}</small>
            </button>
          );
        })}
      </div>

      {/* Primary Charts Row */}
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="admin-panel p-5">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <p className="eyebrow text-cyan-400">School Distribution</p>
              <h3 className="font-display text-base font-extrabold text-white">Residents by Model School</h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("schools")}
              className="text-xs font-bold text-cyan-300 hover:underline"
            >
              Manage Schools
            </button>
          </div>
          <div className="h-[260px] w-full">
            {(data?.residentsBySchool ?? []).length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data?.residentsBySchool} layout="vertical" margin={{ left: 10, right: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: "#94a3b8" }} />
                  <YAxis dataKey="name" type="category" width={135} tick={{ fontSize: 11, fill: "#cbd5e1" }} />
                  <Tooltip contentStyle={{ backgroundColor: "#0b182e", borderColor: "rgba(255,255,255,0.15)", borderRadius: 12, color: "#f8fafc" }} />
                  <Bar dataKey="count" name="Residents" fill="#38bdf8" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <p className="py-16 text-center text-xs text-slate-400">No resident school placement records yet.</p>
            )}
          </div>
        </section>

        <section className="admin-panel p-5">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <p className="eyebrow text-teal-300">Geographic Reach</p>
              <h3 className="font-display text-base font-extrabold text-white">Residents by District</h3>
            </div>
            <span className="text-xs font-semibold text-slate-400">Top Rwandan Districts</span>
          </div>
          <div className="h-[260px] w-full">
            {(data?.residentsByDistrict ?? []).length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data?.residentsByDistrict} margin={{ top: 8, right: 16, bottom: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#cbd5e1" }} angle={-18} textAnchor="end" height={50} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#94a3b8" }} />
                  <Tooltip contentStyle={{ backgroundColor: "#0b182e", borderColor: "rgba(255,255,255,0.15)", borderRadius: 12, color: "#f8fafc" }} />
                  <Bar dataKey="count" name="Residents" fill="#2dd4bf" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <p className="py-16 text-center text-xs text-slate-400">No district statistics yet.</p>
            )}
          </div>
        </section>
      </div>

      {/* Secondary Charts Row */}
      <div className="grid gap-4 md:grid-cols-3">
        <section className="admin-panel p-5">
          <p className="eyebrow text-cyan-400">Demographics</p>
          <h3 className="font-display mb-2 text-base font-extrabold text-white">Gender Balance</h3>
          <div className="h-[220px] w-full">
            {(data?.genderDistribution ?? []).length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data?.genderDistribution}
                    dataKey="count"
                    nameKey="name"
                    innerRadius={45}
                    outerRadius={75}
                    paddingAngle={3}
                  >
                    {(data?.genderDistribution ?? []).map((_, idx) => (
                      <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <p className="py-16 text-center text-xs text-slate-500">No gender data recorded.</p>
            )}
          </div>
          <div className="mt-1 flex flex-wrap justify-center gap-2 text-[11px] font-semibold text-slate-600">
            {(data?.genderDistribution ?? []).map((g, i) => (
              <span key={g.name} className="inline-flex items-center gap-1">
                <span className="size-2.5 rounded-full" style={{ background: CHART_COLORS[i % CHART_COLORS.length] }} />
                {g.name}: {g.count}
              </span>
            ))}
          </div>
        </section>

        <section className="admin-panel p-5">
          <p className="eyebrow text-amber-300">Review Pipeline</p>
          <h3 className="font-display mb-2 text-base font-extrabold text-white">Application Status</h3>
          <div className="h-[220px] w-full">
            {(data?.applicationStatusStats ?? []).length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data?.applicationStatusStats}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                  <XAxis dataKey="status" tick={{ fontSize: 10, fill: "#cbd5e1" }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#94a3b8" }} />
                  <Tooltip contentStyle={{ backgroundColor: "#0b182e", borderColor: "rgba(255,255,255,0.15)", borderRadius: 12, color: "#f8fafc" }} />
                  <Bar dataKey="count" name="Profiles" fill="#fbbf24" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <p className="py-16 text-center text-xs text-slate-400">No applications logged.</p>
            )}
          </div>
        </section>

        <section className="admin-panel p-5">
          <p className="eyebrow text-indigo-300">Growth Over Time</p>
          <h3 className="font-display mb-2 text-base font-extrabold text-white">Monthly Registrations</h3>
          <div className="h-[220px] w-full">
            {(data?.participationTrends ?? []).length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data?.participationTrends}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                  <XAxis dataKey="month" tick={{ fontSize: 10, fill: "#94a3b8" }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#94a3b8" }} />
                  <Tooltip contentStyle={{ backgroundColor: "#0b182e", borderColor: "rgba(255,255,255,0.15)", borderRadius: 12, color: "#f8fafc" }} />
                  <Area
                    type="monotone"
                    dataKey="registrations"
                    name="Registrations"
                    stroke="#38bdf8"
                    fill="rgba(56,189,248,0.22)"
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <p className="py-16 text-center text-xs text-slate-400">No monthly activity trends yet.</p>
            )}
          </div>
        </section>
      </div>

      {/* Cohort & Best Practices Category Charts Row */}
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="admin-panel p-5">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <p className="eyebrow text-cyan-400">Intake Breakdown</p>
              <h3 className="font-display text-base font-extrabold text-white">Residents by Cohort</h3>
            </div>
            <button type="button" onClick={() => onNavigate("cohorts")} className="text-xs font-bold text-cyan-300 hover:underline">
              Manage Cohorts
            </button>
          </div>
          <div className="h-[240px] w-full">
            {(data?.residentsByCohort ?? []).length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data?.residentsByCohort}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                  <XAxis dataKey="name" tick={{ fontSize: 10, fill: "#cbd5e1" }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#94a3b8" }} />
                  <Tooltip contentStyle={{ backgroundColor: "#0b182e", borderColor: "rgba(255,255,255,0.15)", borderRadius: 12, color: "#f8fafc" }} />
                  <Bar dataKey="count" name="Residents" fill="#38bdf8" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <p className="py-16 text-center text-xs text-slate-400">No cohort distribution recorded yet.</p>
            )}
          </div>
        </section>

        <section className="admin-panel p-5">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <p className="eyebrow text-teal-300">Pedagogical Contributions</p>
              <h3 className="font-display text-base font-extrabold text-white">Best Practices by Category</h3>
            </div>
            <button type="button" onClick={() => onNavigate("resident-best-practices")} className="text-xs font-bold text-cyan-300 hover:underline">
              Moderate Practices
            </button>
          </div>
          <div className="h-[240px] w-full">
            {(data?.bestPracticesByCategory ?? []).length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data?.bestPracticesByCategory} layout="vertical" margin={{ left: 10, right: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: "#94a3b8" }} />
                  <YAxis dataKey="name" type="category" width={130} tick={{ fontSize: 11, fill: "#cbd5e1" }} />
                  <Tooltip contentStyle={{ backgroundColor: "#0b182e", borderColor: "rgba(255,255,255,0.15)", borderRadius: 12, color: "#f8fafc" }} />
                  <Bar dataKey="count" name="Practices" fill="#818cf8" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <p className="py-16 text-center text-xs text-slate-400">No categorized best practices recorded yet.</p>
            )}
          </div>
        </section>
      </div>

      {/* Best Practices + Activity & Recent Registrations */}
      <div className="grid gap-4 lg:grid-cols-3">
        <section className="admin-panel p-5">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <p className="eyebrow text-cyan-400">Latest Community Intake</p>
              <h3 className="font-display text-base font-extrabold text-white">Recent Resident Registrations</h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("resident-teachers")}
              className="text-xs font-bold text-cyan-300 hover:underline"
            >
              View Directory
            </button>
          </div>
          <div className="space-y-2.5">
            {(data?.recentRegistrations ?? []).length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-400">No recent resident registrations.</p>
            ) : (
              (data?.recentRegistrations ?? []).map((r: any) => (
                <div
                  key={r.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.04] p-3"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    {r.photoUrl ? (
                      <PublicImage src={r.photoUrl} alt={r.fullName} className="size-10 rounded-full object-cover" />
                    ) : (
                      <div className="flex size-10 items-center justify-center rounded-full bg-sky-500/20 text-cyan-300">
                        <Users className="size-4" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-white">{r.fullName}</p>
                      <p className="truncate text-[11px] text-slate-400">
                        {r.modelSchool || "School pending"} · {r.district || "Rwanda"}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`admin-status ${
                      r.status === "published" || r.status === "approved"
                        ? "admin-status-published"
                        : "admin-status-draft"
                    }`}
                  >
                    {r.status}
                  </span>
                </div>
              ))
            )}
          </div>
        </section>

        <section className="admin-panel p-5">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <p className="eyebrow text-cyan-400">CMS Publishing</p>
              <h3 className="font-display text-base font-extrabold text-white">Recent Content Updates</h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("content")}
              className="text-xs font-bold text-cyan-300 hover:underline"
            >
              Pages &amp; Content
            </button>
          </div>
          <div className="space-y-2">
            {recentUpdates.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-400">No recent CMS updates recorded yet.</p>
            ) : (
              recentUpdates.slice(0, 6).map((item: any, idx: number) => (
                <div
                  key={`${item.slug || item.id}-${idx}`}
                  className="flex items-start justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5 text-xs"
                >
                  <div className="flex min-w-0 items-start gap-2.5">
                    <FileText className="mt-0.5 size-3.5 shrink-0 text-cyan-300" />
                    <div className="min-w-0">
                      <p className="truncate font-bold text-white">{item.title || item.slug}</p>
                      <p className="truncate text-[11px] text-slate-400">
                        {item.kind || item.type || "Content"} · {item.status || "updated"}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 text-[10px] font-semibold text-slate-400">
                    {item.updatedAt ? new Date(item.updatedAt).toLocaleDateString() : ""}
                  </span>
                </div>
              ))
            )}
          </div>
        </section>

        <section className="admin-panel p-5">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <p className="eyebrow text-slate-400">Security Telemetry</p>
              <h3 className="font-display text-base font-extrabold text-white">Recent Administrator Actions</h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("audit-logs")}
              className="text-xs font-bold text-cyan-300 hover:underline"
            >
              Full Audit Ledger
            </button>
          </div>
          <div className="space-y-2">
            {(data?.recentActions ?? []).length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-400">No administrator audit entries recorded yet.</p>
            ) : (
              (data?.recentActions ?? []).map((log: any) => (
                <div
                  key={log.id}
                  className="flex items-start justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5 text-xs"
                >
                  <div className="flex min-w-0 items-start gap-2.5">
                    <Activity className="mt-0.5 size-3.5 shrink-0 text-cyan-300" />
                    <div className="min-w-0">
                      <p className="font-bold text-white">
                        {log.action} <span className="font-normal text-slate-400">on {log.entityType}</span>
                      </p>
                      <p className="truncate text-[11px] text-slate-400">
                        By {log.adminName || log.adminEmail || "Admin"}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 text-[10px] font-semibold text-slate-400">
                    {log.createdAt ? new Date(log.createdAt).toLocaleDateString() : ""}
                  </span>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
