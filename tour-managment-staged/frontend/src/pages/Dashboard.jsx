import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Users, Compass, CreditCard, FileWarning, Globe2, ArrowRight,
} from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend,
} from "recharts";
import api from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { PageHeader, StatCard, StatusBadge, fmtMoney, fmtDate, EmptyState } from "@/components/shared";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const PIE_COLORS = { Paid: "#059669", Partial: "#D97706", Pending: "#E11D48", Overdue: "#E11D48", Refunded: "#64748B" };

export default function Dashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);

  useEffect(() => {
    api.get("/dashboard/stats").then((r) => setStats(r.data)).catch(() => {});
  }, []);

  if (!stats) return <div className="py-20 text-center text-slate-400" data-testid="dashboard-loading">Loading dashboard…</div>;

  return (
    <div data-testid="dashboard-page">
      <PageHeader
        title={`Hello, ${user?.Name?.split(" ")[0]}`}
        subtitle="Operational overview across schools, trips, documents and collections."
        testid="dashboard-header"
      />

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 mb-6">
        <StatCard icon={Users} label="Students" value={stats.TotalStudents} sub={`${stats.TotalRegistrations} trip registrations`} tone="slate" testid="stat-students" />
        <StatCard icon={Compass} label="Active Trips" value={stats.ActiveTrips} sub={`${stats.NationalTrips} national · ${stats.InternationalTrips} international`} tone="blue" testid="stat-trips" />
        <StatCard icon={CreditCard} label="Collected" value={fmtMoney(stats.TotalCollected)} sub={`of ${fmtMoney(stats.TotalBilled)} billed`} tone="emerald" testid="stat-collected" />
        <StatCard icon={FileWarning} label="Docs Pending" value={stats.PendingDocuments} sub="awaiting verification" tone="amber" testid="stat-pending-docs" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-8 border-slate-200 dark:border-slate-800 shadow-sm" data-testid="chart-collections">
          <CardHeader>
            <CardTitle className="font-heading text-lg">Collections per Trip</CardTitle>
          </CardHeader>
          <CardContent className="h-72">
            {stats.PerTrip.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.PerTrip} margin={{ left: 8, right: 8 }}>
                  <XAxis dataKey="TripName" tick={{ fontSize: 11 }} interval={0} angle={-12} textAnchor="end" height={60} />
                  <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`} />
                  <Tooltip formatter={(v) => fmtMoney(v)} />
                  <Bar dataKey="Collected" fill="#059669" radius={[4, 4, 0, 0]} name="Collected" />
                  <Bar dataKey="Total" fill="#3B82F6" radius={[4, 4, 0, 0]} name="Billed" />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <EmptyState icon={Compass} title="No registrations yet" hint="Register students to trips to see collection analytics." testid="chart-empty" />
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-4 border-slate-200 dark:border-slate-800 shadow-sm" data-testid="chart-payment-status">
          <CardHeader>
            <CardTitle className="font-heading text-lg">Payment Status</CardTitle>
          </CardHeader>
          <CardContent className="h-72">
            {stats.PaymentStatus.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={stats.PaymentStatus} dataKey="Count" nameKey="Status" innerRadius={55} outerRadius={85} paddingAngle={3}>
                    {stats.PaymentStatus.map((s) => (
                      <Cell key={s.Status} fill={PIE_COLORS[s.Status] || "#64748B"} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <EmptyState icon={CreditCard} title="No payments yet" testid="payment-chart-empty" />
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-7 border-slate-200 dark:border-slate-800 shadow-sm" data-testid="upcoming-trips-card">
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle className="font-heading text-lg">Upcoming Departures</CardTitle>
            <Link to="/trips" data-testid="view-all-trips-link" className="text-sm text-blue-600 hover:underline flex items-center gap-1">
              All trips <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {stats.UpcomingTrips.length === 0 && <p className="text-sm text-slate-500">No upcoming trips.</p>}
            {stats.UpcomingTrips.map((t) => (
              <Link to={`/trips/${t.TripId}`} key={t.TripId} data-testid={`upcoming-trip-${t.TripId}`}
                className="flex items-center gap-4 p-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-blue-300 dark:hover:border-blue-800 hover:-translate-y-0.5 transition-all duration-200">
                <div className="h-10 w-10 rounded-lg bg-blue-600/10 text-blue-600 flex items-center justify-center shrink-0">
                  {t.TripType === "International" ? <Globe2 className="h-5 w-5" /> : <Compass className="h-5 w-5" />}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-sm truncate">{t.TripName}</p>
                  <p className="text-xs text-slate-500">{t.Destination}, {t.Country} · {fmtDate(t.StartDate)} → {fmtDate(t.EndDate)}</p>
                </div>
                <StatusBadge status={t.TripType} testid={`upcoming-trip-type-${t.TripId}`} />
              </Link>
            ))}
          </CardContent>
        </Card>

        <Card className="lg:col-span-5 border-slate-200 dark:border-slate-800 shadow-sm" data-testid="recent-docs-card">
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle className="font-heading text-lg">Recent Document Uploads</CardTitle>
            <Link to="/students" data-testid="view-students-link" className="text-sm text-blue-600 hover:underline flex items-center gap-1">
              Students <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {stats.RecentDocuments.length === 0 && <p className="text-sm text-slate-500">No documents uploaded yet.</p>}
            {stats.RecentDocuments.map((d) => (
              <div key={d.DocumentId} className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 dark:border-slate-800" data-testid={`recent-doc-${d.DocumentId}`}>
                <div className="min-w-0">
                  <p className="font-semibold text-sm truncate">{d.DocumentType} <span className="font-mono text-xs text-slate-400">· {d.DocumentNumber || "—"}</span></p>
                  <p className="text-xs text-slate-500 truncate">{d.StudentName}</p>
                </div>
                <StatusBadge status={d.VerificationStatus} testid={`recent-doc-status-${d.DocumentId}`} />
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}