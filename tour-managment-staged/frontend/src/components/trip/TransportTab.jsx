import { useEffect, useState } from "react";
import { Plus, Bus, UserCog, Trash2, Phone, Loader2 } from "lucide-react";
import { toast } from "sonner";
import api, { apiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { EmptyState } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const BUS_IMG = "https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjA2OTV8MHwxfHNlYXJjaHwyfHx0b3VyaXN0JTIwY29hY2glMjBidXMlMjB0cmF2ZWx8ZW58MHx8fHwxNzg3MTU4OTYxfDA&ixlib=rb-4.1.0&q=85";

export default function TransportTab({ trip }) {
  const { user } = useAuth();
  const canManage = ["super_admin", "travel_company"].includes(user?.Role);
  const canAddStaff = canManage || user?.Role === "school_admin";
  const [transport, setTransport] = useState(null);
  const [staff, setStaff] = useState([]);
  const [tOpen, setTOpen] = useState(false);
  const [sOpen, setSOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [tForm, setTForm] = useState({ VehicleType: "AC Coach", Capacity: 40, NumberOfVehicles: 1, DriverName: "", DriverContact: "", Remarks: "" });
  const [sForm, setSForm] = useState({ StaffName: "", StaffType: "Teacher", Phone: "", Email: "", Remarks: "" });

  const load = () => {
    api.get(`/trips/${trip.TripId}/transport`).then((r) => setTransport(r.data));
    api.get(`/trips/${trip.TripId}/staff`).then((r) => setStaff(r.data));
  };
  useEffect(load, [trip.TripId]);

  const submit = async (url, form, close, msg) => {
    setSaving(true);
    try {
      await api.post(url, { ...form, Capacity: form.Capacity ? Number(form.Capacity) : undefined, NumberOfVehicles: form.NumberOfVehicles ? Number(form.NumberOfVehicles) : undefined });
      toast.success(msg);
      close(false);
      load();
    } catch (e) {
      toast.error(apiError(e));
    } finally {
      setSaving(false);
    }
  };

  const del = async (url, msg) => {
    try {
      await api.delete(url);
      toast.success(msg);
      load();
    } catch (e) {
      toast.error(apiError(e));
    }
  };

  if (!transport) return <div className="py-14 text-center text-slate-400">Loading transport…</div>;

  return (
    <div data-testid="transport-tab" className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-7">
        <div className="flex justify-between items-center mb-4">
          <h3 className="font-heading font-semibold text-lg">Vehicles & Coaches</h3>
          {canManage && (
            <Button data-testid="add-transport-btn" onClick={() => setTOpen(true)} className="bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 rounded-full">
              <Plus className="h-4 w-4 mr-1" /> Add Vehicle
            </Button>
          )}
        </div>
        {transport.length === 0 ? (
          <EmptyState icon={Bus} title="No transport configured" hint="Add coaches with capacity and driver details." testid="transport-empty" />
        ) : (
          <div className="space-y-4">
            {transport.map((t) => (
              <Card key={t.TransportId} data-testid={`transport-card-${t.TransportId}`} className="overflow-hidden border-slate-200 dark:border-slate-800 shadow-sm">
                <div className="relative h-28">
                  <img src={BUS_IMG} alt={t.VehicleType} className="h-full w-full object-cover" />
                  <div className="absolute inset-0 bg-slate-950/45" />
                  <div className="absolute bottom-3 left-4 flex items-center gap-2">
                    <Bus className="h-4 w-4 text-white" />
                    <p className="font-heading font-bold text-white">{t.VehicleType} × {t.NumberOfVehicles}</p>
                  </div>
                  {canManage && (
                    <Button variant="ghost" size="icon" data-testid={`delete-transport-${t.TransportId}`} onClick={() => del(`/transport/${t.TransportId}`, "Vehicle removed")} className="absolute top-2 right-2 text-white hover:text-rose-300">
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
                <CardContent className="p-4 grid grid-cols-3 gap-3 text-sm">
                  <div><p className="text-xs text-slate-500 uppercase tracking-wider">Capacity</p><p className="font-semibold">{t.Capacity} seats × {t.NumberOfVehicles}</p></div>
                  <div><p className="text-xs text-slate-500 uppercase tracking-wider">Driver</p><p className="font-semibold">{t.DriverName || "—"}</p></div>
                  <div><p className="text-xs text-slate-500 uppercase tracking-wider">Contact</p><p className="font-semibold flex items-center gap-1"><Phone className="h-3 w-3" />{t.DriverContact || "—"}</p></div>
                  {t.Remarks && <p className="col-span-3 text-xs text-slate-500 border-t border-slate-100 dark:border-slate-800 pt-2">{t.Remarks}</p>}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      <div className="lg:col-span-5">
        <div className="flex justify-between items-center mb-4">
          <h3 className="font-heading font-semibold text-lg">Trip Staff</h3>
          {canAddStaff && (
            <Button data-testid="add-staff-btn" variant="outline" onClick={() => setSOpen(true)} className="rounded-full">
              <Plus className="h-4 w-4 mr-1" /> Add Staff
            </Button>
          )}
        </div>
        <Card className="border-slate-200 dark:border-slate-800 shadow-sm">
          <CardContent className="p-4 space-y-3">
            {staff.length === 0 && <p className="text-sm text-slate-400 py-4 text-center">No staff assigned yet.</p>}
            {staff.map((s) => (
              <div key={s.TripStaffId} data-testid={`staff-row-${s.TripStaffId}`} className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="h-9 w-9 rounded-lg bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 flex items-center justify-center shrink-0">
                    <UserCog className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold text-sm truncate">{s.StaffName}</p>
                    <p className="text-xs text-slate-500 truncate">{s.Phone} · {s.Email}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-400 dark:border-blue-900">{s.StaffType}</Badge>
                  {canManage && (
                    <button onClick={() => del(`/trip-staff/${s.TripStaffId}`, "Staff removed")} data-testid={`delete-staff-${s.TripStaffId}`} className="text-slate-400 hover:text-rose-600 transition-colors">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <Dialog open={tOpen} onOpenChange={setTOpen}>
        <DialogContent data-testid="add-transport-dialog">
          <DialogHeader><DialogTitle className="font-heading">Add Vehicle</DialogTitle></DialogHeader>
          <form onSubmit={(e) => { e.preventDefault(); submit(`/trips/${trip.TripId}/transport`, tForm, setTOpen, "Vehicle added"); }} className="grid grid-cols-2 gap-4">
            <div className="col-span-2 space-y-1.5"><Label>Vehicle type</Label><Input data-testid="vehicle-type-input" value={tForm.VehicleType} required onChange={(e) => setTForm({ ...tForm, VehicleType: e.target.value })} /></div>
            <div className="space-y-1.5"><Label>Seats per vehicle</Label><Input type="number" min="1" data-testid="vehicle-capacity-input" value={tForm.Capacity} onChange={(e) => setTForm({ ...tForm, Capacity: e.target.value })} /></div>
            <div className="space-y-1.5"><Label>No. of vehicles</Label><Input type="number" min="1" data-testid="vehicle-count-input" value={tForm.NumberOfVehicles} onChange={(e) => setTForm({ ...tForm, NumberOfVehicles: e.target.value })} /></div>
            <div className="space-y-1.5"><Label>Driver name</Label><Input data-testid="driver-name-input" value={tForm.DriverName} onChange={(e) => setTForm({ ...tForm, DriverName: e.target.value })} /></div>
            <div className="space-y-1.5"><Label>Driver contact</Label><Input data-testid="driver-contact-input" value={tForm.DriverContact} onChange={(e) => setTForm({ ...tForm, DriverContact: e.target.value })} /></div>
            <div className="col-span-2 space-y-1.5"><Label>Remarks</Label><Textarea data-testid="vehicle-remarks-input" value={tForm.Remarks} onChange={(e) => setTForm({ ...tForm, Remarks: e.target.value })} /></div>
            <Button type="submit" data-testid="transport-submit-btn" disabled={saving} className="col-span-2 rounded-full bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Add vehicle"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={sOpen} onOpenChange={setSOpen}>
        <DialogContent data-testid="add-staff-dialog">
          <DialogHeader><DialogTitle className="font-heading">Add Trip Staff</DialogTitle></DialogHeader>
          <form onSubmit={(e) => { e.preventDefault(); submit(`/trips/${trip.TripId}/staff`, sForm, setSOpen, "Staff added"); }} className="grid grid-cols-2 gap-4">
            <div className="col-span-2 space-y-1.5"><Label>Name</Label><Input data-testid="staff-name-input" value={sForm.StaffName} required onChange={(e) => setSForm({ ...sForm, StaffName: e.target.value })} /></div>
            <div className="space-y-1.5">
              <Label>Type</Label>
              <Select value={sForm.StaffType} onValueChange={(v) => setSForm({ ...sForm, StaffType: v })}>
                <SelectTrigger data-testid="staff-type-select"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Teacher">Teacher</SelectItem>
                  <SelectItem value="Tour Manager">Tour Manager</SelectItem>
                  <SelectItem value="Medical Staff">Medical Staff</SelectItem>
                  <SelectItem value="Coordinator">Coordinator</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5"><Label>Phone</Label><Input data-testid="staff-phone-input" value={sForm.Phone} onChange={(e) => setSForm({ ...sForm, Phone: e.target.value })} /></div>
            <div className="col-span-2 space-y-1.5"><Label>Email</Label><Input type="email" data-testid="staff-email-input" value={sForm.Email} onChange={(e) => setSForm({ ...sForm, Email: e.target.value })} /></div>
            <Button type="submit" data-testid="staff-submit-btn" disabled={saving} className="col-span-2 rounded-full bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Add staff"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
