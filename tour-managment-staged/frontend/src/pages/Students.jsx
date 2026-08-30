import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Plus, Search, Loader2 } from "lucide-react";
import { toast } from "sonner";
import api, { apiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { PageHeader, StatusBadge, EmptyState } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const EMPTY = { AdmissionNo: "", FirstName: "", LastName: "", DOB: "", Gender: "Male", Grade: "", Section: "", FatherName: "", MotherName: "", Mobile: "", Email: "", Address: "", BloodGroup: "", Nationality: "Indian", EmergencyContact: "", SchoolId: "" };

export default function Students() {
  const { user } = useAuth();
  const canAdd = ["super_admin", "school_admin"].includes(user?.Role);
  const [students, setStudents] = useState(null);
  const [schools, setSchools] = useState([]);
  const [search, setSearch] = useState("");
  const [schoolFilter, setSchoolFilter] = useState("all");
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(EMPTY);

  const load = () => {
    api.get("/students").then((r) => setStudents(r.data));
    api.get("/schools").then((r) => setSchools(r.data));
  };
  useEffect(load, []);

  const filtered = useMemo(() => {
    if (!students) return [];
    return students.filter((s) => {
      const q = search.toLowerCase();
      const matchQ = !q || `${s.FirstName} ${s.LastName} ${s.AdmissionNo}`.toLowerCase().includes(q);
      const matchS = schoolFilter === "all" || s.SchoolId === Number(schoolFilter);
      return matchQ && matchS;
    });
  }, [students, search, schoolFilter]);

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post("/students", { ...form, SchoolId: form.SchoolId ? Number(form.SchoolId) : null });
      toast.success("Student added");
      setOpen(false);
      setForm(EMPTY);
      load();
    } catch (err) {
      toast.error(apiError(err));
    } finally {
      setSaving(false);
    }
  };

  const F = ({ label, id, value, key_, type = "text", required = false, testid }) => (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} type={type} value={value} required={required} data-testid={testid} onChange={(e) => setForm({ ...form, [key_]: e.target.value })} />
    </div>
  );

  return (
    <div data-testid="students-page">
      <PageHeader title="Students" subtitle="Student records, identity documents and trip participation." testid="students-header">
        {canAdd && (
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button data-testid="add-student-btn" className="bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 rounded-full"><Plus className="h-4 w-4 mr-1" /> Add Student</Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl" data-testid="add-student-dialog">
              <DialogHeader><DialogTitle className="font-heading">New Student</DialogTitle></DialogHeader>
              <form onSubmit={submit} className="grid grid-cols-2 md:grid-cols-3 gap-4 max-h-[65vh] overflow-y-auto pr-1">
                {user?.Role === "super_admin" && (
                  <div className="space-y-1.5 col-span-2 md:col-span-3">
                    <Label>School</Label>
                    <Select value={form.SchoolId} onValueChange={(v) => setForm({ ...form, SchoolId: v })}>
                      <SelectTrigger data-testid="student-school-select"><SelectValue placeholder="Select school" /></SelectTrigger>
                      <SelectContent>{schools.map((s) => <SelectItem key={s.SchoolId} value={String(s.SchoolId)}>{s.SchoolName}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                )}
                <F label="Admission No." id="adm" key_="AdmissionNo" value={form.AdmissionNo} required testid="student-adm-input" />
                <F label="First name" id="fn" key_="FirstName" value={form.FirstName} required testid="student-firstname-input" />
                <F label="Last name" id="ln" key_="LastName" value={form.LastName} required testid="student-lastname-input" />
                <F label="Date of birth" id="dob" key_="DOB" type="date" value={form.DOB} testid="student-dob-input" />
                <div className="space-y-1.5">
                  <Label>Gender</Label>
                  <Select value={form.Gender} onValueChange={(v) => setForm({ ...form, Gender: v })}>
                    <SelectTrigger data-testid="student-gender-select"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Male">Male</SelectItem>
                      <SelectItem value="Female">Female</SelectItem>
                      <SelectItem value="Other">Other</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <F label="Grade" id="gr" key_="Grade" value={form.Grade} testid="student-grade-input" />
                <F label="Section" id="sec" key_="Section" value={form.Section} testid="student-section-input" />
                <F label="Blood group" id="bg" key_="BloodGroup" value={form.BloodGroup} testid="student-bloodgroup-input" />
                <F label="Nationality" id="nat" key_="Nationality" value={form.Nationality} testid="student-nationality-input" />
                <F label="Father's name" id="fa" key_="FatherName" value={form.FatherName} testid="student-father-input" />
                <F label="Mother's name" id="mo" key_="MotherName" value={form.MotherName} testid="student-mother-input" />
                <F label="Mobile" id="mb" key_="Mobile" value={form.Mobile} testid="student-mobile-input" />
                <F label="Email" id="em" key_="Email" type="email" value={form.Email} testid="student-email-input" />
                <F label="Emergency contact" id="ec" key_="EmergencyContact" value={form.EmergencyContact} testid="student-emergency-input" />
                <F label="Address" id="ad" key_="Address" value={form.Address} testid="student-address-input" />
                <Button type="submit" data-testid="student-submit-btn" disabled={saving} className="col-span-2 md:col-span-3 rounded-full bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900">
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Add student"}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        )}
      </PageHeader>

      <div className="flex flex-wrap gap-3 mb-5">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input data-testid="student-search-input" placeholder="Search name or admission no…" className="pl-10" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        {user?.Role !== "school_admin" && (
          <Select value={schoolFilter} onValueChange={setSchoolFilter}>
            <SelectTrigger className="w-64" data-testid="student-school-filter"><SelectValue placeholder="All schools" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All schools</SelectItem>
              {schools.map((s) => <SelectItem key={s.SchoolId} value={String(s.SchoolId)}>{s.SchoolName}</SelectItem>)}
            </SelectContent>
          </Select>
        )}
      </div>

      {!students ? (
        <div className="py-14 text-center text-slate-400">Loading students…</div>
      ) : filtered.length === 0 ? (
        <EmptyState icon={Search} title="No students found" hint="Adjust filters or add a new student." testid="students-empty" />
      ) : (
        <Card className="border-slate-200 dark:border-slate-800 shadow-sm">
          <CardContent className="p-0 overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Adm. No</TableHead><TableHead>Student</TableHead><TableHead>Grade</TableHead><TableHead>Gender</TableHead>
                  <TableHead>School</TableHead><TableHead>Guardian</TableHead><TableHead>Docs</TableHead><TableHead>Trips</TableHead><TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((s) => (
                  <TableRow key={s.StudentId} data-testid={`student-row-${s.StudentId}`} className="cursor-pointer">
                    <TableCell className="font-mono text-xs">
                      <Link to={`/students/${s.StudentId}`} className="text-blue-600 hover:underline" data-testid={`student-link-${s.StudentId}`}>{s.AdmissionNo}</Link>
                    </TableCell>
                    <TableCell>
                      <Link to={`/students/${s.StudentId}`} className="font-semibold text-sm hover:text-blue-600" data-testid={`student-name-${s.StudentId}`}>{s.FirstName} {s.LastName}</Link>
                      <p className="text-xs text-slate-500">{s.Mobile}</p>
                    </TableCell>
                    <TableCell className="text-sm">{s.Grade}{s.Section}</TableCell>
                    <TableCell className="text-sm">{s.Gender}</TableCell>
                    <TableCell className="text-sm max-w-[180px] truncate">{s.SchoolName}</TableCell>
                    <TableCell className="text-sm">{s.FatherName || s.MotherName || "—"}</TableCell>
                    <TableCell><span className="font-mono text-xs bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded">{s.DocumentCount}</span></TableCell>
                    <TableCell><span className="font-mono text-xs bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-400 px-2 py-1 rounded">{s.TripCount}</span></TableCell>
                    <TableCell><StatusBadge status={s.Status ? "Active" : "Cancelled"} testid={`student-status-${s.StudentId}`} /></TableCell>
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
