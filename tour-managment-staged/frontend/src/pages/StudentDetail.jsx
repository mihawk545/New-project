import { useEffect, useRef, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { ArrowLeft, Upload, Eye, CheckCircle2, XCircle, Trash2, Loader2, FileText } from "lucide-react";
import { toast } from "sonner";
import api, { apiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { StatusBadge, fmtDate } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const DOC_TYPES = ["Passport", "Aadhaar Card", "Visa", "Birth Certificate", "Parent Consent", "Insurance", "Photograph", "Visa Application Form", "School Letter", "Medical Form", "Other"];

export default function StudentDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const canVerify = ["super_admin", "travel_company"].includes(user?.Role);
  const canUpload = ["super_admin", "school_admin"].includes(user?.Role);
  const [student, setStudent] = useState(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef(null);
  const [form, setForm] = useState({ DocumentType: "Passport", DocumentNumber: "", IssueDate: "", ExpiryDate: "", Country: "" });

  const load = () => api.get(`/students/${id}`).then((r) => setStudent(r.data)).catch(() => {});
  useEffect(load, [id]);

  const upload = async (e) => {
    e.preventDefault();
    if (!fileRef.current?.files?.[0]) {
      toast.error("Please choose a file");
      return;
    }
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append("file", fileRef.current.files[0]);
      Object.entries(form).forEach(([k, v]) => fd.append(k, v));
      await api.post(`/students/${id}/documents`, fd, { headers: { "Content-Type": "multipart/form-data" } });
      toast.success("Document uploaded");
      setSheetOpen(false);
      setForm({ DocumentType: "Passport", DocumentNumber: "", IssueDate: "", ExpiryDate: "", Country: "" });
      load();
    } catch (err) {
      toast.error(apiError(err));
    } finally {
      setSaving(false);
    }
  };

  const verify = async (doc, status) => {
    try {
      await api.put(`/documents/${doc.DocumentId}/verify`, { VerificationStatus: status });
      toast.success(`Document ${status.toLowerCase()}`);
      load();
    } catch (err) {
      toast.error(apiError(err));
    }
  };

  const viewFile = async (doc) => {
    try {
      const res = await api.get(`/documents/${doc.DocumentId}/file`, { responseType: "blob" });
      const url = URL.createObjectURL(res.data);
      window.open(url, "_blank");
      // Release the blob once the browser has had a chance to open it —
      // otherwise every viewed document leaks memory for the rest of the session.
      setTimeout(() => URL.revokeObjectURL(url), 30_000);
    } catch (err) {
      toast.error("Could not load file");
    }
  };

  const removeDoc = async (doc) => {
    if (!window.confirm(`Remove ${doc.DocumentType}?`)) return;
    try {
      await api.delete(`/documents/${doc.DocumentId}`);
      toast.success("Document removed");
      load();
    } catch (err) {
      toast.error(apiError(err));
    }
  };

  if (!student) return <div className="py-20 text-center text-slate-400" data-testid="student-detail-loading">Loading student…</div>;

  const activeDocs = student.Documents.filter((d) => d.Status);

  return (
    <div data-testid="student-detail-page">
      <Link to="/students" data-testid="back-to-students-link" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 mb-4">
        <ArrowLeft className="h-4 w-4" /> Back to students
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-4 border-slate-200 dark:border-slate-800 shadow-sm h-fit">
          <CardHeader>
            <div className="flex items-center gap-4">
              <div className="h-14 w-14 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 flex items-center justify-center font-heading font-bold text-lg">
                {student.FirstName[0]}{student.LastName[0]}
              </div>
              <div>
                <CardTitle className="font-heading text-xl" data-testid="student-detail-name">{student.FirstName} {student.LastName}</CardTitle>
                <p className="font-mono text-xs text-slate-500 mt-0.5">{student.AdmissionNo} · Grade {student.Grade}{student.Section}</p>
              </div>
            </div>
          </CardHeader>
          <CardContent className="text-sm space-y-2.5">
            {[
              ["School", student.SchoolName], ["Gender", student.Gender], ["Date of birth", fmtDate(student.DOB)],
              ["Blood group", student.BloodGroup], ["Nationality", student.Nationality],
              ["Father", student.FatherName], ["Mother", student.MotherName],
              ["Mobile", student.Mobile], ["Email", student.Email],
              ["Emergency contact", student.EmergencyContact], ["Address", student.Address],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-2">
                <span className="text-slate-500">{k}</span>
                <span className="font-medium text-right">{v || "—"}</span>
              </div>
            ))}
          </CardContent>
        </Card>

        <div className="lg:col-span-8 space-y-6">
          <Card className="border-slate-200 dark:border-slate-800 shadow-sm">
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle className="font-heading text-lg">Identity Documents ({activeDocs.length})</CardTitle>
              {canUpload && (
                <Button data-testid="upload-document-btn" onClick={() => setSheetOpen(true)} className="bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 rounded-full">
                  <Upload className="h-4 w-4 mr-1" /> Upload
                </Button>
              )}
            </CardHeader>
            <CardContent className="space-y-3">
              {activeDocs.length === 0 && <p className="text-sm text-slate-400 py-6 text-center" data-testid="documents-empty">No documents uploaded yet.</p>}
              {activeDocs.map((d) => (
                <div key={d.DocumentId} data-testid={`document-row-${d.DocumentId}`} className="flex flex-wrap items-center gap-3 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800">
                  <div className="h-10 w-10 rounded-lg bg-blue-600/10 text-blue-600 flex items-center justify-center shrink-0">
                    <FileText className="h-5 w-5" />
                  </div>
                  <div className="flex-1 min-w-[160px]">
                    <p className="font-semibold text-sm">{d.DocumentType} <span className="font-mono text-xs text-slate-400">{d.DocumentNumber}</span></p>
                    <p className="text-xs text-slate-500 truncate">
                      {d.FileName} {d.ExpiryDate ? `· expires ${fmtDate(d.ExpiryDate)}` : ""} {d.Country ? `· ${d.Country}` : ""}
                    </p>
                  </div>
                  <StatusBadge status={d.VerificationStatus} testid={`document-status-${d.DocumentId}`} />
                  <div className="flex items-center gap-1">
                    <Button variant="ghost" size="icon" data-testid={`document-view-${d.DocumentId}`} onClick={() => viewFile(d)} title="View file"><Eye className="h-4 w-4" /></Button>
                    {canVerify && d.VerificationStatus !== "Verified" && (
                      <Button variant="ghost" size="icon" data-testid={`document-verify-approve-btn-${d.DocumentId}`} onClick={() => verify(d, "Verified")} title="Verify" className="text-emerald-600"><CheckCircle2 className="h-4 w-4" /></Button>
                    )}
                    {canVerify && d.VerificationStatus !== "Rejected" && (
                      <Button variant="ghost" size="icon" data-testid={`document-reject-btn-${d.DocumentId}`} onClick={() => verify(d, "Rejected")} title="Reject" className="text-rose-600"><XCircle className="h-4 w-4" /></Button>
                    )}
                    {canUpload && (
                      <Button variant="ghost" size="icon" data-testid={`document-delete-${d.DocumentId}`} onClick={() => removeDoc(d)} title="Remove" className="text-slate-400 hover:text-rose-600"><Trash2 className="h-4 w-4" /></Button>
                    )}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card className="border-slate-200 dark:border-slate-800 shadow-sm">
            <CardHeader><CardTitle className="font-heading text-lg">Trip Registrations</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {student.Trips.length === 0 && <p className="text-sm text-slate-400 py-4 text-center">Not registered for any trip.</p>}
              {student.Trips.map((t) => (
                <Link to={`/trips/${t.TripId}`} key={t.StudentTripId} data-testid={`student-trip-${t.TripId}`}
                  className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-blue-300 dark:hover:border-blue-800 transition-colors">
                  <div>
                    <p className="font-semibold text-sm">{t.TripName}</p>
                    <p className="text-xs text-slate-500">{t.Destination} · departs {fmtDate(t.StartDate)}</p>
                  </div>
                  <div className="flex gap-2">
                    <StatusBadge status={t.TripType} />
                    <StatusBadge status={t.TravelStatus} testid={`student-trip-status-${t.TripId}`} />
                  </div>
                </Link>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>

      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent data-testid="upload-document-drawer" className="sm:max-w-md">
          <SheetHeader><SheetTitle className="font-heading">Upload Document</SheetTitle></SheetHeader>
          <form onSubmit={upload} className="space-y-4 mt-6">
            <div className="space-y-1.5">
              <Label>Document type</Label>
              <Select value={form.DocumentType} onValueChange={(v) => setForm({ ...form, DocumentType: v })}>
                <SelectTrigger data-testid="doc-type-select"><SelectValue /></SelectTrigger>
                <SelectContent>{DOC_TYPES.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Document number</Label>
              <Input data-testid="doc-number-input" value={form.DocumentNumber} onChange={(e) => setForm({ ...form, DocumentNumber: e.target.value })} placeholder="e.g. P1234567" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Issue date</Label>
                <Input type="date" data-testid="doc-issue-input" value={form.IssueDate} onChange={(e) => setForm({ ...form, IssueDate: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>Expiry date</Label>
                <Input type="date" data-testid="doc-expiry-input" value={form.ExpiryDate} onChange={(e) => setForm({ ...form, ExpiryDate: e.target.value })} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Issuing country</Label>
              <Input data-testid="doc-country-input" value={form.Country} onChange={(e) => setForm({ ...form, Country: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>File (PDF, JPG, PNG, WEBP · max 10MB)</Label>
              <Input type="file" ref={fileRef} accept=".pdf,.jpg,.jpeg,.png,.webp" data-testid="doc-file-input" required />
            </div>
            <Button type="submit" data-testid="doc-upload-submit-btn" disabled={saving} className="w-full rounded-full bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Upload document"}
            </Button>
          </form>
        </SheetContent>
      </Sheet>
    </div>
  );
}