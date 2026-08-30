import { useEffect, useState } from "react";
import { Plus, BedDouble, Bus, Users, Trash2, UserMinus, Loader2 } from "lucide-react";
import { toast } from "sonner";
import api, { apiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { StatCard, EmptyState } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export default function RoomingTab({ trip }) {
  const { user } = useAuth();
  const canManage = ["super_admin", "travel_company"].includes(user?.Role);
  const [rooms, setRooms] = useState(null);
  const [summary, setSummary] = useState(null);
  const [regs, setRegs] = useState([]);
  const [open, setOpen] = useState(false);
  const [assignRoom, setAssignRoom] = useState(null);
  const [assignId, setAssignId] = useState("");
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ RoomNumber: "", RoomType: "Quad", Capacity: 4, Gender: "Male" });

  const load = () => {
    api.get(`/trips/${trip.TripId}/rooms`).then((r) => setRooms(r.data));
    api.get(`/trips/${trip.TripId}/rooming-summary`).then((r) => setSummary(r.data));
    api.get(`/trips/${trip.TripId}/registrations`).then((r) => setRegs(r.data));
  };
  useEffect(load, [trip.TripId]);

  const createRoom = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post(`/trips/${trip.TripId}/rooms`, { ...form, Capacity: Number(form.Capacity) });
      toast.success("Room added");
      setOpen(false);
      setForm({ RoomNumber: "", RoomType: "Quad", Capacity: 4, Gender: "Male" });
      load();
    } catch (err) {
      toast.error(apiError(err));
    } finally {
      setSaving(false);
    }
  };

  const assign = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post(`/rooms/${assignRoom.RoomId}/members`, { StudentTripId: Number(assignId), MemberType: "Student" });
      toast.success("Student assigned to room");
      setAssignRoom(null);
      setAssignId("");
      load();
    } catch (err) {
      toast.error(apiError(err));
    } finally {
      setSaving(false);
    }
  };

  const removeMember = async (m) => {
    try {
      await api.delete(`/room-members/${m.RoomMemberId}`);
      toast.success("Member removed");
      load();
    } catch (err) {
      toast.error(apiError(err));
    }
  };

  const deleteRoom = async (room) => {
    if (!window.confirm(`Delete room ${room.RoomNumber}?`)) return;
    try {
      await api.delete(`/rooms/${room.RoomId}`);
      toast.success("Room deleted");
      load();
    } catch (err) {
      toast.error(apiError(err));
    }
  };

  if (!rooms || !summary) return <div className="py-14 text-center text-slate-400">Loading rooming…</div>;

  const assignedIds = new Set(rooms.flatMap((r) => r.Members.map((m) => m.StudentTripId)));
  const assignable = regs.filter((r) => !assignedIds.has(r.StudentTripId) && (!assignRoom?.Gender || r.Gender === assignRoom.Gender));

  return (
    <div data-testid="rooming-tab">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard icon={Users} label="Travelers" value={summary.TotalTravelers} sub={`${summary.Males}M · ${summary.Females}F`} tone="blue" testid="rooming-travelers" />
        <StatCard icon={BedDouble} label="Rooms Needed" value={summary.SuggestedRooms} sub={`${summary.RoomCapacity} per room · ${summary.SuggestedRoomsMale}M + ${summary.SuggestedRoomsFemale}F`} tone="slate" testid="rooming-suggested" />
        <StatCard icon={BedDouble} label="Rooms Created" value={summary.RoomsCreated} sub={`${summary.StudentsAssigned} assigned · ${summary.StudentsUnassigned} unassigned`} tone="emerald" testid="rooming-created" />
        <StatCard icon={Bus} label="Coaches Needed" value={summary.SuggestedCoaches} sub={`${summary.CoachCapacity} seats · incl. ${summary.StaffCount} staff`} tone="amber" testid="rooming-coaches" />
      </div>

      <div className="flex justify-between items-center mb-4">
        <h3 className="font-heading font-semibold text-lg">Room Allocation</h3>
        {canManage && (
          <Button data-testid="add-room-btn" onClick={() => setOpen(true)} className="bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 rounded-full">
            <Plus className="h-4 w-4 mr-1" /> Add Room
          </Button>
        )}
      </div>

      {rooms.length === 0 ? (
        <EmptyState icon={BedDouble} title="No rooms created" hint="Create rooms matching the package occupancy, then assign students by gender." testid="rooms-empty" />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5" data-testid="rooming-allocator-grid">
          {rooms.map((room) => (
            <Card key={room.RoomId} data-testid={`room-card-${room.RoomId}`} className="border-slate-200 dark:border-slate-800 shadow-sm">
              <CardHeader className="flex-row items-center justify-between pb-3">
                <div>
                  <CardTitle className="font-heading text-base flex items-center gap-2">
                    Room {room.RoomNumber}
                    <Badge variant="outline" className={room.Gender === "Female" ? "border-rose-200 text-rose-600 bg-rose-50 dark:bg-rose-950/40" : "border-blue-200 text-blue-600 bg-blue-50 dark:bg-blue-950/40"}>
                      {room.Gender}
                    </Badge>
                  </CardTitle>
                  <p className="text-xs text-slate-500 mt-1">{room.RoomType} · {room.Occupied}/{room.Capacity} occupied</p>
                </div>
                {canManage && (
                  <Button variant="ghost" size="icon" data-testid={`delete-room-${room.RoomId}`} onClick={() => deleteRoom(room)} className="text-rose-600">
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}
              </CardHeader>
              <CardContent>
                <div className="space-y-2 mb-3">
                  {room.Members.map((m) => (
                    <div key={m.RoomMemberId} data-testid={`room-member-${m.RoomMemberId}`} className="flex items-center justify-between text-sm bg-slate-50 dark:bg-slate-800/60 rounded-lg px-3 py-2">
                      <span>{m.StudentName || `Registration #${m.StudentTripId}`} <span className="text-xs text-slate-400">({m.MemberType})</span></span>
                      {canManage && (
                        <button onClick={() => removeMember(m)} data-testid={`remove-member-${m.RoomMemberId}`} className="text-slate-400 hover:text-rose-600 transition-colors">
                          <UserMinus className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  ))}
                  {room.Members.length === 0 && <p className="text-xs text-slate-400 py-2">Empty room</p>}
                </div>
                {canManage && room.Occupied < room.Capacity && (
                  <Button variant="outline" size="sm" data-testid={`assign-btn-${room.RoomId}`} onClick={() => setAssignRoom(room)} className="w-full rounded-full">
                    Assign student
                  </Button>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent data-testid="add-room-dialog">
          <DialogHeader><DialogTitle className="font-heading">Add Room</DialogTitle></DialogHeader>
          <form onSubmit={createRoom} className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Room number</Label>
              <Input data-testid="room-number-input" value={form.RoomNumber} required onChange={(e) => setForm({ ...form, RoomNumber: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Type</Label>
              <Select value={form.RoomType} onValueChange={(v) => setForm({ ...form, RoomType: v, Capacity: v === "Twin" ? 2 : v === "Triple" ? 3 : 4 })}>
                <SelectTrigger data-testid="room-type-select"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Twin">Twin</SelectItem>
                  <SelectItem value="Triple">Triple</SelectItem>
                  <SelectItem value="Quad">Quad</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Capacity</Label>
              <Input type="number" min="1" data-testid="room-capacity-input" value={form.Capacity} onChange={(e) => setForm({ ...form, Capacity: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Gender</Label>
              <Select value={form.Gender} onValueChange={(v) => setForm({ ...form, Gender: v })}>
                <SelectTrigger data-testid="room-gender-select"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Male">Male</SelectItem>
                  <SelectItem value="Female">Female</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button type="submit" data-testid="room-submit-btn" disabled={saving} className="col-span-2 rounded-full bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Add room"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!assignRoom} onOpenChange={() => setAssignRoom(null)}>
        <DialogContent data-testid="assign-dialog">
          <DialogHeader><DialogTitle className="font-heading">Assign to Room {assignRoom?.RoomNumber} ({assignRoom?.Gender})</DialogTitle></DialogHeader>
          <form onSubmit={assign} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Student</Label>
              <Select value={assignId} onValueChange={setAssignId}>
                <SelectTrigger data-testid="assign-student-select"><SelectValue placeholder="Select unassigned student" /></SelectTrigger>
                <SelectContent>
                  {assignable.map((r) => (
                    <SelectItem key={r.StudentTripId} value={String(r.StudentTripId)}>{r.StudentName} · {r.SchoolName}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {assignable.length === 0 && <p className="text-xs text-slate-400">No unassigned {assignRoom?.Gender?.toLowerCase()} students left.</p>}
            </div>
            <Button type="submit" data-testid="assign-submit-btn" disabled={saving || !assignId} className="w-full rounded-full bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Assign"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
