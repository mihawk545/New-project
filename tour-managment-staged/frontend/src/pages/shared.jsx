import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

const TONES = {
  emerald: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-900",
  amber: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-900",
  rose: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-400 dark:border-rose-900",
  blue: "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-400 dark:border-blue-900",
  slate: "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
};

const STATUS_TONE = {
  Paid: "emerald", Verified: "emerald", Confirmed: "emerald", Active: "emerald", Completed: "emerald", Approved: "emerald",
  Pending: "amber", Partial: "amber", Registered: "amber", "Visa Processing": "amber", "In Progress": "amber", Upcoming: "blue", Open: "blue",
  Rejected: "rose", Overdue: "rose", Cancelled: "rose", Unpaid: "rose",
  "Not Created": "slate", National: "blue", International: "rose",
};

export function StatusBadge({ status, testid }) {
  const tone = STATUS_TONE[status] || "slate";
  return (
    <Badge variant="outline" data-testid={testid} className={cn("border font-medium text-xs px-2.5 py-0.5 rounded-full whitespace-nowrap", TONES[tone])}>
      {status}
    </Badge>
  );
}

export function StatCard({ icon: Icon, label, value, sub, tone = "slate", testid }) {
  const iconTones = {
    slate: "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900",
    blue: "bg-blue-600 text-white",
    emerald: "bg-emerald-600 text-white",
    amber: "bg-amber-500 text-white",
    rose: "bg-rose-600 text-white",
  };
  return (
    <Card data-testid={testid} className="border-slate-200 dark:border-slate-800 shadow-sm hover:-translate-y-0.5 transition-transform duration-200">
      <CardContent className="p-5 flex items-start gap-4">
        <div className={cn("h-11 w-11 rounded-lg flex items-center justify-center shrink-0", iconTones[tone])}>
          <Icon className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">{label}</p>
          <p className="text-2xl font-bold tracking-tight mt-1 font-heading truncate">{value}</p>
          {sub && <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{sub}</p>}
        </div>
      </CardContent>
    </Card>
  );
}

export function PageHeader({ title, subtitle, children, testid }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 mb-6" data-testid={testid}>
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight font-heading">{title}</h1>
        {subtitle && <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">{subtitle}</p>}
      </div>
      {children && <div className="flex items-center gap-2">{children}</div>}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, hint, testid }) {
  return (
    <div data-testid={testid} className="flex flex-col items-center justify-center py-14 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
      <Icon className="h-9 w-9 text-slate-300 dark:text-slate-600 mb-3" />
      <p className="font-semibold text-slate-700 dark:text-slate-200">{title}</p>
      {hint && <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-sm">{hint}</p>}
    </div>
  );
}

export const fmtMoney = (n) => `₹${Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;

export const fmtDate = (d) => {
  if (!d) return "—";
  try {
    return new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  } catch {
    return d;
  }
};
