import { useEffect, useState } from "react";
import { Plus, FileCheck, Trash2, Loader2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import api, { apiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { StatusBadge, EmptyState } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const DOC_TYPES = ["Passport", "Aadhaar Card", "Visa", "Birth Certificate", "Parent Consent", "Insurance", "Photograph", "Visa Application Form", "School Letter", "Medical Form", "Other"];
const CHECKLIST_STATUSES = ["Pending", "In Progress", "Verified"];

export default function DocsVisaTab({ trip }) {
  const { user } = useAuth();
  const canManage = ["super_admin", "travel_company"].includes(user?.Role);
  const [reqDocs, setReqDocs] = useState(null);
  const [checklist, setChecklist] = useState([]);
  const [dOpen, setDOpen] = useState(false);
  const [cOpen, setCOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dForm, setDForm] = useState({ DocumentType: "Passport", Mandatory: true, Description: "" });
  const [cForm, setCForm] = useState({ DocumentName: "", Description: "", Mandatory: true });

  const load = () => {
    api.get(`/trips/${trip.TripId}/required-documents`).then((r) => setReqDocs(r.data));
    api.get(`/trips/${trip.TripId}/visa-checklist`).then((r) => setChecklist(r.data));
  };
  useEffect(load, [trip.TripId]);

  const addReqDoc = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post(`/trips/${trip.TripId}/required-documents`, dForm);
      toast.success("Required document added");
      setDOpen(false);
      load();
    } catch (err) {
      toast.error(apiError(err));
    } finally {
      setSaving(false);
    }
  };

  const addChecklist = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post(`/trips/${trip.TripId}/visa-checklist`, cForm);
      toast.success("Checklist item added");
      setCOpen(false);
      setCForm({ DocumentName: "", Description: "", Mandatory: true });
      load();
    } catch (err) {
      toast.error(apiError(err));
    } finally {
      setSaving(false);
    }
  };

  const setItemStatus = async (item, Status) => {
    try {
      await api.put(`/visa-checklist/${item.ChecklistId}`, { ...item, Status });
      load();
    } catch (err) {
      toast.error(apiError(err));
    }
  };

  const del = async (url) => {
    try {
      await api.delete(url);
      toast.success("Removed");
      load();
    } catch (err) {
      toast.error(apiError(err));
    }
  };

  if (!reqDocs) return <div className="py-14 text-center text-slate-400">Loading…</div>;

  const verified = checklist.filter((c) => c.Status === "Verified").length;
  const pct = checklist.length ? Math.round((verified / checklist.length) * 100) : 0;

  return (
    <div data-testid="docs-visa-tab" className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <div>
        <div className="flex justify-between items-center mb-4">
          <h3 className="font-heading font-semibold text-lg flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-blue-600" /> Required Documents</h3>
          {canManage && (
            <Button data-testid="add-required-doc-btn" onClick={() => setDOpen(true)} className="bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 rounded-full">
              <Plus className="h-4 w-4 mr-1" /> Add
            </Button>
          )}
        </div>
        {reqDocs.length === 0 ? (
          <EmptyState icon={FileCheck} title="No required documents configured" hint={trip.TripType === "International" ? "International trips usually require Passport and Visa." : "National trips usually require Aadhaar Card."} testid="req-docs-empty" />
        ) : (
          <Card className="border-slate-200 dark:border-slate-800 shadow-sm">
            <CardContent className="p-4 space-y-3">
              {reqDocs.map((d) => (
                <div key={d.RequiredDocumentId} data-testid={`req-doc-${d.RequiredDocumentId}`} className="flex items-start justify-between gap-3 p-3 rounded-xl border border-slate-200 dark:border-slate-800">
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-sm">{d.DocumentType}</p>
                      {d.Mandatory ? <StatusBadge status="Unpaid" testid={`req-mandatory-${d.RequiredDocumentId}`} /> : <StatusBadge status="Open" testid={`req-optional-${d.RequiredDocumentId}`} />}
                      <span className="text-[10px] uppercase tracking-wider text-slate-400 -ml-1">{d.Mandatory ? "Mandatory" : "Optional"}</span>
                    </div>
                    {d.Description && <p className="text-xs text-slate-500 mt-1">{d.Description}</p>}
                  </div>
                  {canManage && (
                    <button onClick={() => del(`/required-documents/${d.RequiredDocumentId}`)} data-testid={`delete-req-doc-${d.RequiredDocumentId}`} className="text-slate-400 hover:text-rose-600 transition-colors shrink-0">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ))}
            </CardContent>
          </Card>
        )}
      </div>

      <div>
        <div className="flex justify-between items-center mb-4">
          <h3 className="font-heading font-semibold text-lg flex items-center gap-2"><FileCheck className="h-5 w-5 text-emerald-600" /> Visa Document Checklist</h3>
          {canManage && trip.TripType === "International" && (
            <Button data-testid="add-checklist-btn" variant="outline" onClick={() => setCOpen(true)} className="rounded-full">
              <Plus className="h-4 w-4 mr-1" /> Add Item
            </Button>
          )}
        </div>
        {trip.TripType !== "International" ? (
          <EmptyState icon={FileCheck} title="National trip" hint="Visa checklists apply to international trips only. Required documents are listed on the left." testid="visa-not-applicable" />
        ) : (
          <Card className="border-slate-200 dark:border-slate-800 shadow-sm" data-testid="visa-checklist-card">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-slate-500 flex justify-between items-center">
                <span>Group visa readiness — {trip.Country}</span>
                <span className="font-heading font-bold text-slate-900 dark:text-slate-100">{verified}/{checklist.length}</span>
              </CardTitle>
              <Progress value={pct} className="h-2" data-testid="visa-checklist-progress" />
            </CardHeader>
            <CardContent className="space-y-3">
              {checklist.map((item) => (
                <div key={item.ChecklistId} data-testid={`checklist-item-${item.ChecklistId}`} className="p-3 rounded-xl border border-slate-200 dark:border-slate-800">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold text-sm truncate">{item.DocumentName} {item.Mandatory && <span className="text-rose-500">*</span>}</p>
                      {item.Description && <p className="text-xs text-slate-500 mt-0.5">{item.Description}</p>}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {canManage ? (
                        <Select value={item.Status} onValueChange={(v) => setItemStatus(item, v)}>
                          <SelectTrigger className="w-32 h-8 text-xs" data-testid={`checklist-status-${item.ChecklistId}`}><SelectValue /></SelectTrigger>
                          <SelectContent>{CHECKLIST_STATUSES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
                        </Select>
                      ) : (
                        <StatusBadge status={item.Status} testid={`checklist-status-badge-${item.ChecklistId}`} />
                      )}
                      {canManage && (
                        <button onClick={() => del(`/visa-checklist/${item.ChecklistId}`)} data-testid={`delete-checklist-${item.ChecklistId}`} className="text-slate-400 hover:text-rose-600 transition-colors">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        )}
      </div>

      <Dialog open={dOpen} onOpenChange={setDOpen}>
        <DialogContent data-testid="add-required-doc-dialog">
          <DialogHeader><DialogTitle className="font-heading">Add Required Document</DialogTitle></DialogHeader>
          <form onSubmit={addReqDoc} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Document type</Label>
              <Select value={dForm.DocumentType} onValueChange={(v) => setDForm({ ...dForm, DocumentType: v })}>
                <SelectTrigger data-testid="req-doc-type-select"><SelectValue /></SelectTrigger>
                <SelectContent>{DOC_TYPES.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Description</Label>
              <Textarea data-testid="req-doc-desc-input" value={dForm.Description} onChange={(e) => setDForm({ ...dForm, Description: e.target.value })} />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <Checkbox data-testid="req-doc-mandatory-checkbox" checked={dForm.Mandatory} onCheckedChange={(v) => setDForm({ ...dForm, Mandatory: !!v })} />
              Mandatory document
            </label>
            <Button type="submit" data-testid="req-doc-submit-btn" disabled={saving} className="w-full rounded-full bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Add document"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={cOpen} onOpenChange={setCOpen}>
        <DialogContent data-testid="add-checklist-dialog">
          <DialogHeader><DialogTitle className="font-heading">Add Visa Checklist Item</DialogTitle></DialogHeader>
          <form onSubmit={addChecklist} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Document name</Label>
              <Input data-testid="checklist-name-input" value={cForm.DocumentName} required onChange={(e) => setCForm({ ...cForm, DocumentName: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Description</Label>
              <Textarea data-testid="checklist-desc-input" value={cForm.Description} onChange={(e) => setCForm({ ...cForm, Description: e.target.value })} />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <Checkbox data-testid="checklist-mandatory-checkbox" checked={cForm.Mandatory} onCheckedChange={(v) => setCForm({ ...cForm, Mandatory: !!v })} />
              Mandatory
            </label>
            <Button type="submit" data-testid="checklist-submit-btn" disabled={saving} className="w-full rounded-full bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Add item"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
