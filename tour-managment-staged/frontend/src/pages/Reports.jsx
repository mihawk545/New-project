import { useEffect, useState } from "react";
import { BarChart3 } from "lucide-react";
import api from "@/lib/api";
import { EmptyState, PageHeader, StatusBadge, fmtDate, fmtMoney } from "@/components/shared";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export default function Reports() {
  const [rows, setRows] = useState(null);

  useEffect(() => {
    api.get("/reports/summary").then((res) => setRows(res.data)).catch(() => setRows([]));
  }, []);

  if (!rows) return <div className="py-20 text-center text-slate-400">Loading reports...</div>;

  return (
    <div data-testid="reports-page">
      <PageHeader
        title="Reports"
        subtitle="Trip summary, participants, gender counts, documents and collection status."
        testid="reports-header"
      />

      {rows.length === 0 ? (
        <EmptyState icon={BarChart3} title="No report data yet" hint="Trips and registrations will appear here." />
      ) : (
        <Card className="border-slate-200 shadow-sm dark:border-slate-800">
          <CardContent className="overflow-x-auto p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Trip</TableHead>
                  <TableHead>Dates</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Students</TableHead>
                  <TableHead>Gender</TableHead>
                  <TableHead>Documents</TableHead>
                  <TableHead>Billed</TableHead>
                  <TableHead>Collected</TableHead>
                  <TableHead>Outstanding</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.TripId} data-testid={`report-row-${row.TripId}`}>
                    <TableCell>
                      <p className="font-semibold text-sm">{row.TripName}</p>
                      <p className="text-xs text-slate-500">{row.Destination}</p>
                    </TableCell>
                    <TableCell className="text-sm whitespace-nowrap">
                      {fmtDate(row.StartDate)} to {fmtDate(row.EndDate)}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={row.TripType} />
                    </TableCell>
                    <TableCell className="font-mono text-xs">{row.Registrations}</TableCell>
                    <TableCell className="text-sm">{row.Males}M / {row.Females}F</TableCell>
                    <TableCell className="text-xs">
                      <span className="text-emerald-600">{row.DocsVerified} verified</span>
                      <span className="mx-1 text-slate-300">|</span>
                      <span className="text-amber-600">{row.DocsPending} pending</span>
                      <span className="mx-1 text-slate-300">|</span>
                      <span className="text-rose-600">{row.DocsRejected} rejected</span>
                    </TableCell>
                    <TableCell>{fmtMoney(row.TotalBilled)}</TableCell>
                    <TableCell>{fmtMoney(row.TotalCollected)}</TableCell>
                    <TableCell>{fmtMoney(row.Outstanding)}</TableCell>
                    <TableCell>
                      <StatusBadge status={row.Status} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
