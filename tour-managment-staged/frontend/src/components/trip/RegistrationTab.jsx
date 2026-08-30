import { useEffect, useMemo, useState } from "react";
import { UserPlus, Settings2, UtensilsCrossed, Trash2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import api, { apiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { StatusBadge, EmptyState, fmtDate } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const TRAVEL_STATUSES = ["Registered", "Confirmed", "Visa Processing", "Travel Ready", "Cancelled"];
const MEALS = ["Veg", "Non-Veg", "Jain", "Vegan", "No Preference"];

export default function RegistrationsTab({ trip }) {
  const { user } = useAuth();
  const canRegister = ["super_admin", "school_admin"].includes(user?.Role);
  const [regs, setRegs] = useState(null);
  const [students, setStudents] = useState([]);
  const [regOpen, setRegOpen] = useState(false);
  const [statusReg, setStatusReg] = useState(null);
  const [prefReg, setPrefReg] = useState(null);
  const [studentId, setStudentId] = useState("");
  const [saving, setSaving] = useState(false);
  const [statusForm, setStatusForm] = useState({});
  const [prefForm, setPrefForm] = useState({});

  const load = () => {
    api.get(`/trips/${trip.TripId}/registrations`).then((r) => setRegs(r.data));
    if (canRegister) api.get("/students").then((r) => setStudents(r.data));
  };
  useEffect(load, [trip.TripId]);

  const unregistered = useMemo(() => {
    const taken = new Set((regs || []).map((r) => r.StudentId));
    return students.filter((s) => !taken.has(s.StudentId));
  }, [students, regs]);

  const register = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post(`/trips/${trip.TripId}/registrations`, { StudentId: Number(studentId) });
      toast.success("Student registered");
      setRegOpen(false);
      setStudentId("");
      load();
    } catch (err) {
      toast.error(apiError(err));
    } finally {
      setSaving(false);
    }
  };

  const saveStatus = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.put(`/registrations/${statusReg.StudentTripId}`, statusForm);
      toast.success("Registration updated");
      setStatusReg(null);
      load();
    } catch (err) {
      toast.error(apiError(err));
    } finally {
      setSaving(false);
    }
  };

  const savePrefs = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.put(`/registrations/${prefReg.StudentTripId}/preferences`, prefForm);
      toast.success("Travel preferences saved");
      setPrefReg(null);
      load();
    } catch (err) {
      toast.error(apiError(err));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (reg) => {
    if (!window.confirm(`Remove ${reg.StudentName} from this trip?`)) return;
    try {
      await api.delete(`/registrations/${reg.StudentTripId}`);
      toast.success("Registration removed");
      load();
    } catch (err) {
      toast.error(apiError(err));
    }
  };

  if (!regs) return <div className="py-14 text-center text-slate-400">Loading registrations…</div>;

  return (
    <div data-testid="registrations-tab">
      <div className="flex justify-between items-center mb-4">
        <p className="text-sm text-slate-500">{regs.length} students registered</p>
        {canRegister && (
          <Button data-testid="register-student-btn" onClick={() => setRegOpen(true)} className="bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 rounded-full">
            <UserPlus className="h-4 w-4 mr-1" /> Register Student
          </Button>
        )}
      </div>

      {regs.length === 0 ? (
        <EmptyState icon={UserPlus} title="No registrations yet" hint="Register students from participating schools to begin." testid="registrations-empty" />
      ) : (
        <Card className="border-slate-200 dark:border-slate-800 shadow-sm">
          <CardContent className="p-0 overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Student</TableHead><TableHead>School</TableHead><TableHead>Grade</TableHead><TableHead>Reg. Date</TableHead>
                  <TableHead>Consent</TableHead><TableHead>Medical</TableHead><TableHead>Travel Status</TableHead><TableHead>Payment</TableHead>
                  <TableHead>Meal</TableHead><TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {regs.map((r) => (
                  <TableRow key={r.StudentTripId} data-testid={`registration-row-${r.StudentTripId}`}>
                    <TableCell>
                      <p className="font-semibold text-sm">{r.StudentName}</p>
                      <p className="font-mono text-xs text-slate-400">{r.AdmissionNo} · {r.Gender}</p>
                    </TableCell>
                    <TableCell className="text-sm max-w-[180px] truncate">{r.SchoolName}</TableCell>
                    <TableCell className="text-sm">{r.Grade}{r.Section}</TableCell>
                    <TableCell className="text-sm">{fmtDate(r.RegistrationDate)}</TableCell>
                    <TableCell data-testid={`consent-${r.StudentTripId}`}>{r.ParentConsent ? <StatusBadge status="Approved" /> : <StatusBadge status="Pending" />}</TableCell>
                    <TableCell data-testid={`medical-${r.StudentTripId}`}>{r.MedicalApproved ? <StatusBadge status="Approved" /> : <StatusBadge status="Pending" />}</TableCell>
                    <TableCell><StatusBadge status={r.TravelStatus} testid={`travel-status-${r.StudentTripId}`} /></TableCell>
                    <TableCell><StatusBadge status={r.PaymentStatus} testid={`payment-status-${r.StudentTripId}`} /></TableCell>
                    <TableCell className="text-sm">{r.Preference?.MealPreference || "—"}</TableCell>
                    <TableCell className="text-right whitespace-nowrap">
                      <Button variant="ghost" size="icon" data-testid={`edit-status-${r.StudentTripId}`} onClick={() => { setStatusReg(r); setStatusForm({ TravelStatus: r.TravelStatus, MedicalApproved: r.MedicalApproved, ParentConsent: r.ParentConsent, Remarks: r.Remarks || "" }); }}>
                        <Settings2 className="h-4 w-4" />
                      </Button>
                      {canRegister && (
                        <>
                          <Button variant="ghost" size="icon" data-testid={`edit-prefs-${r.StudentTripId}`} onClick={() => { setPrefReg(r); setPrefForm(r.Preference || { MealPreference: "No Preference", FoodAllergies: "", MedicalAllergies: "", EmergencyContactName: "", EmergencyContactRelation: "", EmergencyContactPhone: "", Remarks: "" }); }}>
                            <UtensilsCrossed className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="icon" data-testid={`delete-reg-${r.StudentTripId}`} onClick={() => remove(r)} className="text-rose-600">
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      <Dialog open={regOpen} onOpenChange={setRegOpen}>
        <DialogContent data-testid="register-student-dialog">
          <DialogHeader><DialogTitle className="font-heading">Register Student</DialogTitle></DialogHeader>
          <form onSubmit={register} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Student</Label>
              <Select value={studentId} onValueChange={setStudentId}>
                <SelectTrigger data-testid="register-student-select"><SelectValue placeholder="Select student" /></SelectTrigger>
                <SelectContent>
                  {unregistered.map((s) => (
                    <SelectItem key={s.StudentId} value={String(s.StudentId)}>
                      {s.FirstName} {s.LastName} · {s.AdmissionNo} ({s.SchoolName})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button type="submit" data-testid="register-submit-btn" disabled={saving || !studentId} className="w-full rounded-full bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Register"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!statusReg} onOpenChange={() => setStatusReg(null)}>
        <DialogContent data-testid="status-dialog">
          <DialogHeader><DialogTitle className="font-heading">Update Registration — {statusReg?.StudentName}</DialogTitle></DialogHeader>
          <form onSubmit={saveStatus} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Travel status</Label>
              <Select value={statusForm.TravelStatus} onValueChange={(v) => setStatusForm({ ...statusForm, TravelStatus: v })}>
                <SelectTrigger data-testid="travel-status-select"><SelectValue /></SelectTrigger>
                <SelectContent>{TRAVEL_STATUSES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="flex gap-6">
              <label className="flex items-center gap-2 text-sm">
                <Checkbox data-testid="medical-checkbox" checked={!!statusForm.MedicalApproved} onCheckedChange={(v) => setStatusForm({ ...statusForm, MedicalApproved: !!v })} />
                Medical approved
              </label>
              <label className="flex items-center gap-2 text-sm">
                <Checkbox data-testid="consent-checkbox" checked={!!statusForm.ParentConsent} onCheckedChange={(v) => setStatusForm({ ...statusForm, ParentConsent: !!v })} />
                Parent consent
              </label>
            </div>
            <div className="space-y-1.5">
              <Label>Remarks</Label>
              <Textarea data-testid="status-remarks-input" value={statusForm.Remarks || ""} onChange={(e) => setStatusForm({ ...statusForm, Remarks: e.target.value })} />
            </div>
            <Button type="submit" data-testid="status-save-btn" disabled={saving} className="w-full rounded-full bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!prefReg} onOpenChange={() => setPrefReg(null)}>
        <DialogContent data-testid="prefs-dialog">
          <DialogHeader><DialogTitle className="font-heading">Travel Preferences — {prefReg?.StudentName}</DialogTitle></DialogHeader>
          <form onSubmit={savePrefs} className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Meal preference</Label>
              <Select value={prefForm.MealPreference || "No Preference"} onValueChange={(v) => setPrefForm({ ...prefForm, MealPreference: v })}>
                <SelectTrigger data-testid="meal-select"><SelectValue /></SelectTrigger>
                <SelectContent>{MEALS.map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Emergency contact name</Label>
              <Input data-testid="emg-name-input" value={prefForm.EmergencyContactName || ""} onChange={(e) => setPrefForm({ ...prefForm, EmergencyContactName: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Food allergies</Label>
              <Input data-testid="food-allergy-input" value={prefForm.FoodAllergies || ""} onChange={(e) => setPrefForm({ ...prefForm, FoodAllergies: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Medical allergies</Label>
              <Input data-testid="medical-allergy-input" value={prefForm.MedicalAllergies || ""} onChange={(e) => setPrefForm({ ...prefForm, MedicalAllergies: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Relation</Label>
              <Input data-testid="emg-relation-input" value={prefForm.EmergencyContactRelation || ""} onChange={(e) => setPrefForm({ ...prefForm, EmergencyContactRelation: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Emergency phone</Label>
              <Input data-testid="emg-phone-input" value={prefForm.EmergencyContactPhone || ""} onChange={(e) => setPrefForm({ ...prefForm, EmergencyContactPhone: e.target.value })} />
            </div>
            <div className="col-span-2 space-y-1.5">
              <Label>Remarks</Label>
              <Textarea data-testid="prefs-remarks-input" value={prefForm.Remarks || ""} onChange={(e) => setPrefForm({ ...prefForm, Remarks: e.target.value })} />
            </div>
            <Button type="submit" data-testid="prefs-save-btn" disabled={saving} className="col-span-2 rounded-full bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save preferences"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
