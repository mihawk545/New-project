import { useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  LayoutDashboard, Building2, Compass, Users, CreditCard, BarChart3,
  LogOut, Moon, Sun, Menu, X, Plane,
} from "lucide-react";
import { useAuth, ROLE_LABELS } from "@/context/AuthContext";
import { useTheme } from "@/App";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

const NAV = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, roles: ["super_admin", "school_admin", "travel_company"], testid: "nav-dashboard" },
  { to: "/schools", label: "Schools", icon: Building2, roles: ["super_admin", "travel_company"], testid: "nav-schools" },
  { to: "/trips", label: "Trips", icon: Compass, roles: ["super_admin", "school_admin", "travel_company"], testid: "nav-trips" },
  { to: "/students", label: "Students & Docs", icon: Users, roles: ["super_admin", "school_admin", "travel_company"], testid: "nav-students" },
  { to: "/payments", label: "Payments", icon: CreditCard, roles: ["super_admin", "school_admin", "travel_company"], testid: "nav-payments" },
  { to: "/reports", label: "Reports", icon: BarChart3, roles: ["super_admin", "school_admin"], testid: "nav-reports" },
];

export default function Layout() {
  const { user, logout } = useAuth();
  const { dark, toggle } = useTheme();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const items = NAV.filter((n) => n.roles.includes(user?.Role));

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  const SidebarContent = () => (
    <div className="flex flex-col h-full">
      <div className="flex items-center gap-3 px-5 h-16 border-b border-slate-800">
        <div className="h-9 w-9 rounded-lg bg-blue-600 flex items-center justify-center shrink-0">
          <Plane className="h-5 w-5 text-white" />
        </div>
        <div>
          <p className="font-heading font-bold text-white leading-none">ATM</p>
          <p className="text-[10px] uppercase tracking-widest text-slate-500 mt-1">Student Tour Management</p>
        </div>
      </div>
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {items.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === "/"}
            data-testid={item.testid}
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              cn(
                "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors duration-200",
                isActive ? "bg-blue-600 text-white" : "text-slate-400 hover:text-white hover:bg-slate-800"
              )
            }
          >
            <item.icon className="h-[18px] w-[18px]" />
            {item.label}
          </NavLink>
        ))}
      </nav>
      <div className="p-4 border-t border-slate-800">
        <p className="text-[10px] uppercase tracking-widest text-slate-500">Signed in as</p>
        <p className="text-sm text-slate-200 font-medium truncate mt-1">{user?.Name}</p>
        <p className="text-xs text-blue-400 mt-0.5">{ROLE_LABELS[user?.Role]}</p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      <aside className="hidden lg:block fixed inset-y-0 left-0 w-64 bg-slate-900 z-30">
        <SidebarContent />
      </aside>

      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-40">
          <div className="absolute inset-0 bg-slate-950/60" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-64 bg-slate-900">
            <Button variant="ghost" size="icon" className="absolute right-2 top-3 text-slate-400" onClick={() => setMobileOpen(false)} data-testid="sidebar-close-btn">
              <X className="h-5 w-5" />
            </Button>
            <SidebarContent />
          </aside>
        </div>
      )}

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 h-16 flex items-center gap-3 px-4 sm:px-6 border-b border-slate-200/60 dark:border-slate-800/60 backdrop-blur-md bg-white/80 dark:bg-slate-900/80">
          <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setMobileOpen(true)} data-testid="sidebar-open-btn">
            <Menu className="h-5 w-5" />
          </Button>
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 hidden sm:block">
            {ROLE_LABELS[user?.Role]} Portal
          </span>
          <div className="flex-1" />
          <Button variant="outline" size="icon" onClick={toggle} data-testid="theme-toggle-btn" className="rounded-full">
            {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="flex items-center gap-2 px-2" data-testid="user-menu-trigger">
                <Avatar className="h-8 w-8">
                  <AvatarFallback className="bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 text-xs font-bold">
                    {user?.Name?.split(" ").map((w) => w[0]).slice(0, 2).join("")}
                  </AvatarFallback>
                </Avatar>
                <span className="text-sm font-medium hidden sm:block">{user?.Name}</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel>
                <p className="font-semibold">{user?.Name}</p>
                <p className="text-xs text-slate-500 font-normal">{user?.Email}</p>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={handleLogout} data-testid="logout-btn" className="text-rose-600 focus:text-rose-600">
                <LogOut className="h-4 w-4 mr-2" /> Sign out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </header>

        <main className="p-4 sm:p-6 lg:p-8 max-w-[1400px]">
          <Outlet />
        </main>
      </div>
    </div>
  );
}