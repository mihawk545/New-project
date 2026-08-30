import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plane, Mail, Lock, Loader2, Globe2, FileCheck, BedDouble } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { apiError } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await login(email, password);
      navigate("/");
    } catch (err) {
      setError(apiError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-white dark:bg-slate-950">
      <div className="flex items-center justify-center p-8 sm:p-12">
        <div className="w-full max-w-md">
          <div className="flex items-center gap-3 mb-10">
            <div className="h-11 w-11 rounded-xl bg-blue-600 flex items-center justify-center">
              <Plane className="h-6 w-6 text-white" />
            </div>
            <div>
              <h1 className="font-heading font-extrabold text-xl tracking-tight">ATM</h1>
              <p className="text-[10px] uppercase tracking-widest text-slate-500">Student Tour Management</p>
            </div>
          </div>

          <h2 className="font-heading text-3xl sm:text-4xl font-extrabold tracking-tight">Welcome back</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-2 mb-8">
            Sign in to coordinate schools, trips, documents, rooming and payments.
          </p>

          <form onSubmit={submit} className="space-y-5" data-testid="login-form">
            <div className="space-y-2">
              <Label htmlFor="email">Email address</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <Input id="email" type="email" data-testid="login-email-input" className="pl-10 h-11" placeholder="you@school.edu"
                  value={email} onChange={(e) => setEmail(e.target.value)} required />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <Input id="password" type="password" data-testid="login-password-input" className="pl-10 h-11" placeholder="••••••••"
                  value={password} onChange={(e) => setPassword(e.target.value)} required />
              </div>
            </div>
            {error && (
              <div data-testid="login-error" className="text-sm text-rose-600 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 rounded-lg px-3 py-2">
                {error}
              </div>
            )}
            <Button type="submit" data-testid="login-submit-btn" disabled={loading}
              className="w-full h-11 bg-slate-900 hover:bg-slate-800 text-white dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white rounded-full font-semibold">
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Sign in"}
            </Button>
          </form>

          <div className="mt-10 grid grid-cols-3 gap-3 text-center">
            {[{ icon: Globe2, label: "National & International" }, { icon: FileCheck, label: "Visa Checklists" }, { icon: BedDouble, label: "Rooming & Transport" }].map((f) => (
              <div key={f.label} className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
                <f.icon className="h-5 w-5 mx-auto text-blue-600 mb-2" />
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-tight">{f.label}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="hidden lg:block relative overflow-hidden bg-gradient-to-br from-slate-950 via-slate-900 to-blue-800">
        <div className="absolute -top-36 -right-24 h-96 w-96 rounded-full bg-blue-400/20 blur-3xl" />
        <div className="absolute -bottom-28 -left-20 h-80 w-80 rounded-full bg-cyan-300/10 blur-3xl" />
        <div className="absolute top-20 right-16 h-40 w-40 rotate-12 rounded-3xl border border-white/10 bg-white/5" />
        <div className="absolute bottom-0 left-0 right-0 p-12">
          <p className="font-heading text-4xl font-extrabold text-white tracking-tight max-w-md leading-tight">
            Every school trip, organized end to end.
          </p>
          <p className="text-slate-300 text-sm mt-4 max-w-md">
            Students, documents, visas, rooms, coaches and payments — one precise operations dashboard for schools and travel partners.
          </p>
        </div>
      </div>
    </div>
  );
}
