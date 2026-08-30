import { useEffect, useMemo, useState } from "react";
import { CreditCard, Loader2, Pencil, Plus, Search } from "lucide-react";
import { toast } from "sonner";
import api, { apiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { EmptyState, PageHeader, StatusBadge, fmtDate, fmtMoney } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const PAYMENT_EMPTY = {
  StudentTripId: "",
  Amount: "",
  PaidAmount: "",
  PaymentDate: "",
  PaymentMethod: "Bank Transfer",
  ReceiptNo: "",
  Status: "Pending",
};

const STATUSES = ["Pending", "Partial", "Paid", "Refunded"];
const METHODS = ["Cash", "UPI", "Card", "Bank Transfer", "Online", "Cheque"];

export default function Payments() {
  const { user } = useAuth();
  const isSuper = user?.Role === "super_admin";
  const [payments, setPayments] = useState(null);
  const [trips, setTrips] = useState([]);
  const [regs, setRegs] = useState([]);
  const [search, setSearch] = useState("");
  const [tripId, setTripId] = useState("all");
  const [createOpen, setCreateOpen] = useState(false);
  const [editPayment, setEditPayment] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(PAYMENT_EMPTY);
  const [selectedTrip, setSelectedTrip] = useState("");

  const loadPayments = () => {
    const suffix = tripId !== "all" ? `?trip_id=${tripId}` : "";
    api.get(`/payments${suffix}`).then((r) => setPayments(r.data));
  };

  useEffect(() => {
    loadPayments();
    api.get("/trips").then((r) => setTrips(r.data));
  }, [tripId]);

  useEffect(() => {
    // Changing the trip invalidates whatever registration was previously
    // selected (it belongs to the old trip's list), so clear it here —
    // otherwise a stale StudentTripId could be submitted with the new trip.
    setForm((f) => ({ ...f, StudentTripId: "" }));
    if (!selectedTrip) {
      setRegs([]);
      return;
    }
    api.get(`/trips/${selectedTrip}/registrations`).then((r) => {
      setRegs(r.data.filter((reg) => reg.PaymentStatus === "Not Created"));
    });
  }, [selectedTrip]);

  const filtered = useMemo(() => {
    if (!payments) return [];
    const q = search.toLowerCase();
    return payments.filter((payment) => {
      const haystack = `${payment.StudentName} ${payment.AdmissionNo} ${payment.TripName} ${payment.ReceiptNo}`.toLowerCase();
      return !q || haystack.includes(q);
    });
  }, [payments, search]);

  const resetCreate = () => {
    setForm(PAYMENT_EMPTY);
    setSelectedTrip("");
    setRegs([]);
  };

  const createPayment = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      await api.post("/payments", {
        ...form,
        StudentTripId: Number(form.StudentTripId),
        Amount: Number(form.Amount),
        PaidAmount: Number(form.PaidAmount || 0),
      });
      toast.success("Payment record created");
      setCreateOpen(false);
      resetCreate();
      loadPayments();
    } catch (error) {
      toast.error(apiError(error));
    } finally {
      setSaving(false);
    }
  };

  const updatePayment = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      await api.put(`/payments/${editPayment.PaymentId}`, {
        Amount: Number(form.Amount),
        PaidAmount: Number(form.PaidAmount || 0),
        PaymentDate: form.PaymentDate,
        PaymentMethod: form.PaymentMethod,
        ReceiptNo: form.ReceiptNo,
        Status: form.Status,
      });
      toast.success("Payment updated");
      setEditPayment(null);
      setForm(PAYMENT_EMPTY);
      loadPayments();
    } catch (error) {
      toast.error(apiError(error));
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (payment) => {
    setEditPayment(payment);
    setForm({
      StudentTripId: payment.StudentTripId,
      Amount: payment.Amount,
      PaidAmount: payment.PaidAmount,
      PaymentDate: payment.PaymentDate || "",
      PaymentMethod: payment.PaymentMethod || "Bank Transfer",
      ReceiptNo: payment.ReceiptNo || "",
      Status: payment.Status || "Pending",
    });
  };

  const PaymentForm = ({ onSubmit, mode }) => (
    <form onSubmit={onSubmit} className="grid grid-cols-2 gap-4">
      {mode === "create" && (
        <>
          <div className="col-span-2 space-y-1.5">
            <Label>Trip</Label>
            <Select value={selectedTrip} onValueChange={setSelectedTrip}>
              <SelectTrigger data-testid="payment-trip-select">
                <SelectValue placeholder="Select trip" />
              </SelectTrigger>
              <SelectContent>
                {trips.map((trip) => (
                  <SelectItem key={trip.TripId} value={String(trip.TripId)}>
                    {trip.TripName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="col-span-2 space-y-1.5">
            <Label>Registration</Label>
            <Select value={String(form.StudentTripId || "")} onValueChange={(value) => setForm({ ...form, StudentTripId: value })}>
              <SelectTrigger data-testid="payment-registration-select">
                <SelectValue placeholder="Select student registration" />
              </SelectTrigger>
              <SelectContent>
                {regs.map((reg) => (
                  <SelectItem key={reg.StudentTripId} value={String(reg.StudentTripId)}>
                    {reg.StudentName} - {reg.SchoolName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </>
      )}
      <div className="space-y-1.5">
        <Label>Amount</Label>
        <Input
          type="number"
          min="0"
          step="0.01"
          value={form.Amount}
          onChange={(event) => setForm({ ...form, Amount: event.target.value })}
          required
          data-testid="payment-amount-input"
        />
      </div>
      <div className="space-y-1.5">
        <Label>Paid amount</Label>
        <Input
          type="number"
          min="0"
          step="0.01"
          value={form.PaidAmount}
          onChange={(event) => setForm({ ...form, PaidAmount: event.target.value })}
          data-testid="payment-paid-input"
        />
      </div>
      <div className="space-y-1.5">
        <Label>Payment date</Label>
        <Input
          type="date"
          value={form.PaymentDate || ""}
          onChange={(event) => setForm({ ...form, PaymentDate: event.target.value })}
          data-testid="payment-date-input"
        />
      </div>
      <div className="space-y-1.5">
        <Label>Method</Label>
        <Select value={form.PaymentMethod} onValueChange={(value) => setForm({ ...form, PaymentMethod: value })}>
          <SelectTrigger data-testid="payment-method-select">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {METHODS.map((method) => (
              <SelectItem key={method} value={method}>
                {method}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1.5">
        <Label>Status</Label>
        <Select value={form.Status} onValueChange={(value) => setForm({ ...form, Status: value })}>
          <SelectTrigger data-testid="payment-status-select">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {STATUSES.map((status) => (
              <SelectItem key={status} value={status}>
                {status}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="col-span-2 space-y-1.5">
        <Label>Receipt no.</Label>
        <Input
          value={form.ReceiptNo}
          onChange={(event) => setForm({ ...form, ReceiptNo: event.target.value })}
          data-testid="payment-receipt-input"
        />
      </div>
      <Button
        type="submit"
        disabled={saving || (mode === "create" && !form.StudentTripId)}
        className="col-span-2 rounded-full bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900"
        data-testid="payment-submit-btn"
      >
        {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : mode === "create" ? "Create payment" : "Save payment"}
      </Button>
    </form>
  );

  if (!payments) return <div className="py-20 text-center text-slate-400">Loading payments...</div>;

  return (
    <div data-testid="payments-page">
      <PageHeader
        title="Payments"
        subtitle={isSuper ? "Create, edit and track trip payment records." : "View payment status for authorized students and trips."}
        testid="payments-header"
      >
        {isSuper && (
          <Dialog
            open={createOpen}
            onOpenChange={(next) => {
              setCreateOpen(next);
              if (!next) resetCreate();
            }}
          >
            <DialogTrigger asChild>
              <Button data-testid="payment-create-button" className="rounded-full bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900">
                <Plus className="h-4 w-4 mr-1" /> New Payment
              </Button>
            </DialogTrigger>
            <DialogContent data-testid="payment-create-dialog">
              <DialogHeader>
                <DialogTitle className="font-heading">Create Payment</DialogTitle>
              </DialogHeader>
              <PaymentForm onSubmit={createPayment} mode="create" />
            </DialogContent>
          </Dialog>
        )}
      </PageHeader>

      <div className="mb-5 flex flex-wrap gap-3">
        <div className="relative min-w-56 max-w-sm flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input className="pl-10" placeholder="Search student, trip or receipt" value={search} onChange={(event) => setSearch(event.target.value)} />
        </div>
        <Select value={tripId} onValueChange={setTripId}>
          <SelectTrigger className="w-72" data-testid="payment-trip-filter">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All trips</SelectItem>
            {trips.map((trip) => (
              <SelectItem key={trip.TripId} value={String(trip.TripId)}>
                {trip.TripName}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon={CreditCard} title="No payment records found" hint="Super Admin can create payments for registered students." />
      ) : (
        <Card className="border-slate-200 shadow-sm dark:border-slate-800">
          <CardContent className="overflow-x-auto p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Student</TableHead>
                  <TableHead>Trip</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Paid</TableHead>
                  <TableHead>Balance</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Receipt</TableHead>
                  {isSuper && <TableHead className="text-right">Actions</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((payment) => (
                  <TableRow key={payment.PaymentId} data-testid={`payment-row-${payment.PaymentId}`}>
                    <TableCell>
                      <p className="font-semibold text-sm">{payment.StudentName}</p>
                      <p className="font-mono text-xs text-slate-400">{payment.AdmissionNo}</p>
                    </TableCell>
                    <TableCell className="text-sm max-w-56 truncate">{payment.TripName}</TableCell>
                    <TableCell>{fmtMoney(payment.Amount)}</TableCell>
                    <TableCell>{fmtMoney(payment.PaidAmount)}</TableCell>
                    <TableCell>{fmtMoney(payment.Balance)}</TableCell>
                    <TableCell>
                      <StatusBadge status={payment.Status} />
                    </TableCell>
                    <TableCell className="text-sm">{fmtDate(payment.PaymentDate)}</TableCell>
                    <TableCell className="font-mono text-xs">{payment.ReceiptNo || "-"}</TableCell>
                    {isSuper && (
                      <TableCell className="text-right">
                        <Button variant="ghost" size="icon" onClick={() => startEdit(payment)} data-testid={`payment-edit-${payment.PaymentId}`}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      <Dialog
        open={!!editPayment}
        onOpenChange={(next) => {
          if (!next) {
            setEditPayment(null);
            setForm(PAYMENT_EMPTY);
          }
        }}
      >
        <DialogContent data-testid="payment-edit-dialog">
          <DialogHeader>
            <DialogTitle className="font-heading">Edit Payment</DialogTitle>
          </DialogHeader>
          <PaymentForm onSubmit={updatePayment} mode="edit" />
        </DialogContent>
      </Dialog>
    </div>
  );
}