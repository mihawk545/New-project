import { useEffect, useState } from "react";
import { Plus, Building2, UserPlus, Truck, Loader2 } from "lucide-react";
import { toast } from "sonner";
import api, { apiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { PageHeader, StatusBadge } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export default function Schools() {
  const { user } = useAuth();
  const isSuper = user?.Role === "super_admin";
  const [schools, setSchools] = useState([]);
  const [users, setUsers] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [schoolOpen, setSchoolOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);
  const [companyOpen, setCompanyOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [schoolForm, setSchoolForm] = useState({ SchoolName: "", City: "", State: "", Country: "India", Phone: "", Email: "", PrincipalName: "", Address: "" });
  const [userForm, setUserForm] = useState({ Name: "", Email: "", Password: "", Role: "school_admin", SchoolId: "" });
  const [companyForm, setCompanyForm] = useState({ CompanyName: "", ContactPerson: "", Phone: "", Email: "" });

  const load = () => {
    api.get("/schools").then((r) => setSchools(r.data));
    api.get("/travel-companies").then((r) => setCompanies(r.data));
    if (isSuper) api.get("/users").then((r) => setUsers(r.data));
  };
  useEffect(load, [isSuper]);

  const submit = async (kind, url, form, reset, close) => {
    setSaving(true);
    try {
      await api.post(url, form);
      toast.success(`${kind} created`);
      reset();
      close(false);
      load();
    } catch (e) {
      toast.error(apiError(e));
    } finally {
      setSaving(false);
    }
  };

  const F = ({ label, id, value, onChange, type = "text", required = true, testid }) => (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} type={type} value={value} required={required} data-testid={testid} onChange={(e) => onChange(e.target.value)} />
    </div>
  );

  return (
    <div data-testid="schools-page">
      <PageHeader title="Schools & Partners" subtitle="Participating schools, their staff accounts and travel companies." testid="schools-header" />

      <Tabs defaultValue="schools">
        <TabsList data-testid="schools-tabs">
          <TabsTrigger value="schools" data-testid="tab-schools">Schools</TabsTrigger>
          {isSuper && <TabsTrigger value="users" data-testid="tab-users">Users</TabsTrigger>}
          <TabsTrigger value="companies" data-testid="tab-companies">Travel Companies</TabsTrigger>
        </TabsList>

        <TabsContent value="schools" className="mt-5">
          {isSuper && (
            <div className="mb-4 flex justify-end">
              <Dialog open={schoolOpen} onOpenChange={setSchoolOpen}>
                <DialogTrigger asChild>
                  <Button data-testid="add-school-btn" className="bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 rounded-full"><Plus className="h-4 w-4 mr-1" /> Add School</Button>
                </DialogTrigger>
                <DialogContent data-testid="add-school-dialog">
                  <DialogHeader><DialogTitle className="font-heading">New School</DialogTitle></DialogHeader>
                  <form className="grid grid-cols-2 gap-4" onSubmit={(e) => { e.preventDefault(); submit("School", "/schools", schoolForm, () => setSchoolForm({ SchoolName: "", City: "", State: "", Country: "India", Phone: "", Email: "", PrincipalName: "", Address: "" }), setSchoolOpen); }}>
                    <div className="col-span-2"><F label="School name" id="sn" testid="school-name-input" value={schoolForm.SchoolName} onChange={(v) => setSchoolForm({ ...schoolForm, SchoolName: v })} /></div>
                    <F label="City" id="sc" testid="school-city-input" value={schoolForm.City} onChange={(v) => setSchoolForm({ ...schoolForm, City: v })} />
                    <F label="State" id="ss" testid="school-state-input" value={schoolForm.State} onChange={(v) => setSchoolForm({ ...schoolForm, State: v })} />
                    <F label="Phone" id="sp" testid="school-phone-input" value={schoolForm.Phone} onChange={(v) => setSchoolForm({ ...schoolForm, Phone: v })} required={false} />
                    <F label="Email" id="se" type="email" testid="school-email-input" value={schoolForm.Email} onChange={(v) => setSchoolForm({ ...schoolForm, Email: v })} required={false} />
                    <div className="col-span-2"><F label="Principal name" id="spr" testid="school-principal-input" value={schoolForm.PrincipalName} onChange={(v) => setSchoolForm({ ...schoolForm, PrincipalName: v })} required={false} /></div>
                    <div className="col-span-2"><F label="Address" id="sa" testid="school-address-input" value={schoolForm.Address} onChange={(v) => setSchoolForm({ ...schoolForm, Address: v })} required={false} /></div>
                    <Button type="submit" data-testid="school-submit-btn" disabled={saving} className="col-span-2 rounded-full bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900">
                      {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Create school"}
                    </Button>
                  </form>
                </DialogContent>
              </Dialog>
            </div>
          )}
          <Card className="border-slate-200 dark:border-slate-800 shadow-sm">
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>ID</TableHead><TableHead>School</TableHead><TableHead>City</TableHead><TableHead>Principal</TableHead><TableHead>Students</TableHead><TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {schools.map((s) => (
                    <TableRow key={s.SchoolId} data-testid={`school-row-${s.SchoolId}`}>
                      <TableCell className="font-mono text-xs">#{s.SchoolId}</TableCell>
                      <TableCell>
                        <p className="font-semibold text-sm">{s.SchoolName}</p>
                        <p className="text-xs text-slate-500">{s.Email}</p>
                      </TableCell>
                      <TableCell className="text-sm">{s.City}, {s.State}</TableCell>
                      <TableCell className="text-sm">{s.PrincipalName}</TableCell>
                      <TableCell><span className="font-mono text-xs bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded">{s.StudentCount}</span></TableCell>
                      <TableCell><StatusBadge status={s.Status ? "Active" : "Cancelled"} testid={`school-status-${s.SchoolId}`} /></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {isSuper && (
          <TabsContent value="users" className="mt-5">
            <div className="mb-4 flex justify-end">
              <Dialog open={userOpen} onOpenChange={setUserOpen}>
                <DialogTrigger asChild>
                  <Button data-testid="add-user-btn" className="bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 rounded-full"><UserPlus className="h-4 w-4 mr-1" /> Add User</Button>
                </DialogTrigger>
                <DialogContent data-testid="add-user-dialog">
                  <DialogHeader><DialogTitle className="font-heading">New User</DialogTitle></DialogHeader>
                  <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); submit("User", "/users", { ...userForm, SchoolId: userForm.Role === "school_admin" ? Number(userForm.SchoolId) : null }, () => setUserForm({ Name: "", Email: "", Password: "", Role: "school_admin", SchoolId: "" }), setUserOpen); }}>
                    <F label="Full name" id="un" testid="user-name-input" value={userForm.Name} onChange={(v) => setUserForm({ ...userForm, Name: v })} />
                    <F label="Email" id="ue" type="email" testid="user-email-input" value={userForm.Email} onChange={(v) => setUserForm({ ...userForm, Email: v })} />
                    <F label="Password" id="up" type="password" testid="user-password-input" value={userForm.Password} onChange={(v) => setUserForm({ ...userForm, Password: v })} />
                    <div className="space-y-1.5">
                      <Label>Role</Label>
                      <Select value={userForm.Role} onValueChange={(v) => setUserForm({ ...userForm, Role: v })}>
                        <SelectTrigger data-testid="user-role-select"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="school_admin">School Admin / Teacher</SelectItem>
                          <SelectItem value="travel_company">Travel Company</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    {userForm.Role === "school_admin" && (
                      <div className="space-y-1.5">
                        <Label>School</Label>
                        <Select value={userForm.SchoolId} onValueChange={(v) => setUserForm({ ...userForm, SchoolId: v })}>
                          <SelectTrigger data-testid="user-school-select"><SelectValue placeholder="Select school" /></SelectTrigger>
                          <SelectContent>
                            {schools.map((s) => <SelectItem key={s.SchoolId} value={String(s.SchoolId)}>{s.SchoolName}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </div>
                    )}
                    <Button type="submit" data-testid="user-submit-btn" disabled={saving} className="w-full rounded-full bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900">
                      {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Create user"}
                    </Button>
                  </form>
                </DialogContent>
              </Dialog>
            </div>
            <Card className="border-slate-200 dark:border-slate-800 shadow-sm">
              <CardContent className="p-0">
                <Table>
                  <TableHeader><TableRow><TableHead>ID</TableHead><TableHead>Name</TableHead><TableHead>Role</TableHead><TableHead>School</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {users.map((u) => (
                      <TableRow key={u.UserId} data-testid={`user-row-${u.UserId}`}>
                        <TableCell className="font-mono text-xs">#{u.UserId}</TableCell>
                        <TableCell><p className="font-semibold text-sm">{u.Name}</p><p className="text-xs text-slate-500">{u.Email}</p></TableCell>
                        <TableCell><StatusBadge status={u.Role === "super_admin" ? "Active" : u.Role === "travel_company" ? "Confirmed" : "Open"} testid={`user-role-${u.UserId}`} /></TableCell>
                        <TableCell className="text-sm">{u.SchoolName || "—"}</TableCell>
                        <TableCell><StatusBadge status={u.Status ? "Active" : "Cancelled"} testid={`user-status-${u.UserId}`} /></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>
        )}

        <TabsContent value="companies" className="mt-5">
          {isSuper && (
            <div className="mb-4 flex justify-end">
              <Dialog open={companyOpen} onOpenChange={setCompanyOpen}>
                <DialogTrigger asChild>
                  <Button data-testid="add-company-btn" className="bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 rounded-full"><Truck className="h-4 w-4 mr-1" /> Add Company</Button>
                </DialogTrigger>
                <DialogContent data-testid="add-company-dialog">
                  <DialogHeader><DialogTitle className="font-heading">New Travel Company</DialogTitle></DialogHeader>
                  <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); submit("Company", "/travel-companies", companyForm, () => setCompanyForm({ CompanyName: "", ContactPerson: "", Phone: "", Email: "" }), setCompanyOpen); }}>
                    <F label="Company name" id="cn" testid="company-name-input" value={companyForm.CompanyName} onChange={(v) => setCompanyForm({ ...companyForm, CompanyName: v })} />
                    <F label="Contact person" id="cc" testid="company-contact-input" value={companyForm.ContactPerson} onChange={(v) => setCompanyForm({ ...companyForm, ContactPerson: v })} required={false} />
                    <F label="Phone" id="cp" testid="company-phone-input" value={companyForm.Phone} onChange={(v) => setCompanyForm({ ...companyForm, Phone: v })} required={false} />
                    <F label="Email" id="ce" type="email" testid="company-email-input" value={companyForm.Email} onChange={(v) => setCompanyForm({ ...companyForm, Email: v })} required={false} />
                    <Button type="submit" data-testid="company-submit-btn" disabled={saving} className="w-full rounded-full bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900">
                      {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Create company"}
                    </Button>
                  </form>
                </DialogContent>
              </Dialog>
            </div>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {companies.map((c) => (
              <Card key={c.TravelCompanyId} data-testid={`company-card-${c.TravelCompanyId}`} className="border-slate-200 dark:border-slate-800 shadow-sm hover:-translate-y-0.5 transition-transform">
                <CardContent className="p-5">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="h-10 w-10 rounded-lg bg-blue-600/10 text-blue-600 flex items-center justify-center"><Building2 className="h-5 w-5" /></div>
                    <div>
                      <p className="font-semibold">{c.CompanyName}</p>
                      <p className="text-xs text-slate-500">{c.TripCount} trips managed</p>
                    </div>
                  </div>
                  <p className="text-sm text-slate-600 dark:text-slate-300">{c.ContactPerson}</p>
                  <p className="text-xs text-slate-500 mt-1">{c.Phone} · {c.Email}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
