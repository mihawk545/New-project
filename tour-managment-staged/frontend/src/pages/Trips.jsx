import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Plus, MapPin, Users, Loader2, CalendarDays } from "lucide-react";
import { toast } from "sonner";
import api, { apiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { PageHeader, StatusBadge, fmtMoney, fmtDate } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const NATIONAL_IMG = "https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjA2OTV8MHwxfHNlYXJjaHwyfHx0b3VyaXN0JTIwY29hY2glMjBidXMlMjB0cmF2ZWx8ZW58MHx8fHwxNzg3MTU4OTYxfDA&ixlib=rb-4.1.0&q=85";
const INTL_IMG = "https://images.unsplash.com/photo-1581553673739-c4906b5d0de8?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjA1NjZ8MHwxfHNlYXJjaHwxfHxwYXNzcG9ydCUyMHZpc2ElMjBkb2N1bWVudCUyMHRyYXZlbGVyfGVufDB8fHx8MTc4NzE1ODkwOHww&ixlib=rb-4.1.0&q=85";

export default function Trips() {
  const { user } = useAuth();
  const canManage = ["super_admin", "travel_company"].includes(user?.Role);
  const [trips, setTrips] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ TripName: "", TripType: "National", Destination: "", Country: "India", StartDate: "", EndDate: "", CoachCapacity: 40, RoomCapacity: 4, TravelCompanyId: "" });

  const load = () => {
    api.get("/trips").then((r) => setTrips(r.data));
    api.get("/travel-companies").then((r) => setCompanies(r.data));
  };
  useEffect(load, []);

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post("/trips", {
        ...form,
        CoachCapacity: Number(form.CoachCapacity),
        RoomCapacity: Number(form.RoomCapacity),
        TravelCompanyId: form.TravelCompanyId ? Number(form.TravelCompanyId) : null,
      });
      toast.success("Trip created");
      setOpen(false);
      setForm({ TripName: "", TripType: "National", Destination: "", Country: "India", StartDate: "", EndDate: "", CoachCapacity: 40, RoomCapacity: 4, TravelCompanyId: "" });
      load();
    } catch (err) {
      toast.error(apiError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div data-testid="trips-page">
      <PageHeader title="Trips" subtitle="National and international educational tours across all schools." testid="trips-header">
        {canManage && (
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button data-testid="trip-create-button" className="bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 rounded-full"><Plus className="h-4 w-4 mr-1" /> New Trip</Button>
            </DialogTrigger>
            <DialogContent data-testid="trip-create-dialog">
              <DialogHeader><DialogTitle className="font-heading">Create Trip</DialogTitle></DialogHeader>
              <form onSubmit={submit} className="grid grid-cols-2 gap-4">
                <div className="col-span-2 space-y-1.5">
                  <Label>Trip name</Label>
                  <Input data-testid="trip-name-input" value={form.TripName} required onChange={(e) => setForm({ ...form, TripName: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label>Type</Label>
                  <Select value={form.TripType} onValueChange={(v) => setForm({ ...form, TripType: v, Country: v === "National" ? "India" : "" })}>
                    <SelectTrigger data-testid="trip-type-select"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="National">National</SelectItem>
                      <SelectItem value="International">International</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Travel company</Label>
                  <Select value={form.TravelCompanyId} onValueChange={(v) => setForm({ ...form, TravelCompanyId: v })}>
                    <SelectTrigger data-testid="trip-company-select"><SelectValue placeholder="Select" /></SelectTrigger>
                    <SelectContent>
                      {companies.map((c) => <SelectItem key={c.TravelCompanyId} value={String(c.TravelCompanyId)}>{c.CompanyName}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Destination</Label>
                  <Input data-testid="trip-destination-input" value={form.Destination} required onChange={(e) => setForm({ ...form, Destination: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label>Country</Label>
                  <Input data-testid="trip-country-input" value={form.Country} required onChange={(e) => setForm({ ...form, Country: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label>Start date</Label>
                  <Input type="date" data-testid="trip-start-input" value={form.StartDate} required onChange={(e) => setForm({ ...form, StartDate: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label>End date</Label>
                  <Input type="date" data-testid="trip-end-input" value={form.EndDate} required onChange={(e) => setForm({ ...form, EndDate: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label>Coach capacity</Label>
                  <Input type="number" min="1" data-testid="trip-coach-capacity-input" value={form.CoachCapacity} onChange={(e) => setForm({ ...form, CoachCapacity: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label>Room occupancy</Label>
                  <Select value={String(form.RoomCapacity)} onValueChange={(v) => setForm({ ...form, RoomCapacity: Number(v) })}>
                    <SelectTrigger data-testid="trip-room-capacity-select"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="2">Twin (2)</SelectItem>
                      <SelectItem value="3">Triple (3)</SelectItem>
                      <SelectItem value="4">Quad (4)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <Button type="submit" data-testid="trip-submit-btn" disabled={saving} className="col-span-2 rounded-full bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900">
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Create trip"}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        )}
      </PageHeader>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        {trips.map((t) => {
          const pct = t.TotalAmount ? Math.round((t.Collected / t.TotalAmount) * 100) : 0;
          return (
            <Link to={`/trips/${t.TripId}`} key={t.TripId} data-testid={`trip-card-${t.TripId}`}>
              <Card className="overflow-hidden border-slate-200 dark:border-slate-800 shadow-sm hover:-translate-y-1 hover:shadow-md transition-all duration-200">
                <div className="relative h-40">
                  <img src={t.TripType === "International" ? INTL_IMG : NATIONAL_IMG} alt={t.TripName} className="h-full w-full object-cover" />
                  <div className="absolute inset-0 bg-slate-950/35" />
                  <div className="absolute top-3 left-3 flex gap-2">
                    <StatusBadge status={t.TripType} testid={`trip-type-${t.TripId}`} />
                    <StatusBadge status={t.Status} testid={`trip-status-${t.TripId}`} />
                  </div>
                  <div className="absolute bottom-3 left-4 right-4">
                    <p className="font-heading font-bold text-white text-lg leading-tight">{t.TripName}</p>
                  </div>
                </div>
                <CardContent className="p-5 space-y-4">
                  <div className="flex items-center justify-between text-sm text-slate-600 dark:text-slate-300">
                    <span className="flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5" /> {t.Destination}, {t.Country}</span>
                    <span className="flex items-center gap-1.5"><Users className="h-3.5 w-3.5" /> {t.RegisteredCount}</span>
                  </div>
                  <p className="text-xs text-slate-500 flex items-center gap-1.5"><CalendarDays className="h-3.5 w-3.5" /> {fmtDate(t.StartDate)} → {fmtDate(t.EndDate)} · {t.CompanyName || "No company"}</p>
                  <div>
                    <div className="flex justify-between text-xs mb-1.5">
                      <span className="text-slate-500">Collected {fmtMoney(t.Collected)}</span>
                      <span className="font-semibold">{pct}%</span>
                    </div>
                    <Progress value={pct} className="h-2" data-testid={`trip-progress-${t.TripId}`} />
                  </div>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
