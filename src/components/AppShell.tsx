"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  BedDouble,
  BookOpen,
  CalendarClock,
  ClipboardList,
  CreditCard,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldAlert,
  Stethoscope,
  Users,
  X,
} from "lucide-react";
import type { Role } from "@prisma/client";
import { toast } from "sonner";
import type { SessionUser } from "@/lib/auth";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface NavItem {
  href: string;
  label: string;
  icon: React.ReactNode;
  roles: Role[];
}

const NAV_ITEMS: NavItem[] = [
  {
    href: "/dashboard",
    label: "Dashboard",
    icon: <LayoutDashboard className="h-4 w-4 shrink-0" aria-hidden="true" />,
    roles: ["ADMIN", "RECEPTION", "DOCTOR", "BILLING"],
  },
  {
    href: "/patients",
    label: "Patients",
    icon: <Users className="h-4 w-4 shrink-0" aria-hidden="true" />,
    roles: ["ADMIN", "RECEPTION", "DOCTOR", "BILLING"],
  },
  {
    href: "/appointments",
    label: "Appointments & OPD",
    icon: <CalendarClock className="h-4 w-4 shrink-0" aria-hidden="true" />,
    roles: ["ADMIN", "RECEPTION", "DOCTOR"],
  },
  {
    href: "/admissions",
    label: "IPD & Discharge",
    icon: <ClipboardList className="h-4 w-4 shrink-0" aria-hidden="true" />,
    roles: ["ADMIN", "RECEPTION", "DOCTOR", "BILLING"],
  },
  {
    href: "/beds",
    label: "Wards & Beds",
    icon: <BedDouble className="h-4 w-4 shrink-0" aria-hidden="true" />,
    roles: ["ADMIN", "RECEPTION", "DOCTOR"],
  },
  {
    href: "/billing",
    label: "Billing & Payments",
    icon: <CreditCard className="h-4 w-4 shrink-0" aria-hidden="true" />,
    roles: ["ADMIN", "RECEPTION", "BILLING"],
  },
  {
    href: "/doctors",
    label: "Doctors",
    icon: <Stethoscope className="h-4 w-4 shrink-0" aria-hidden="true" />,
    roles: ["ADMIN", "RECEPTION", "DOCTOR"],
  },
  {
    href: "/audit-logs",
    label: "Audit Logs",
    icon: <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />,
    roles: ["ADMIN"],
  },
  {
    href: "/api-docs",
    label: "API Docs",
    icon: <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />,
    roles: ["ADMIN", "RECEPTION", "DOCTOR", "BILLING"],
  },
];

function roleBadgeVariant(role: Role) {
  switch (role) {
    case "ADMIN":
      return "danger" as const;
    case "DOCTOR":
      return "success" as const;
    case "RECEPTION":
      return "info" as const;
    case "BILLING":
      return "warning" as const;
  }
}

export function AppShell({
  user,
  children,
}: {
  user: SessionUser;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const visibleNav = NAV_ITEMS.filter((item) => item.roles.includes(user.role));

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      toast.success("Signed out");
      router.push("/login");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Mobile Drawer Backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex flex-col border-r border-slate-200/80 bg-white transition-all duration-200 lg:static lg:translate-x-0",
          collapsed ? "w-16" : "w-64",
          mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        )}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-100 px-4">
          <Link href="/dashboard" className="flex items-center gap-2.5 min-w-0">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-600 text-white shadow-xs">
              <Activity className="h-5 w-5" aria-hidden="true" />
            </span>
            {!collapsed && (
              <div className="min-w-0">
                <span className="block text-sm font-bold tracking-tight text-slate-900 truncate">
                  CarePulse HIMS
                </span>
                <span className="block text-[10px] font-medium text-slate-500 truncate">
                  Clinical Operations
                </span>
              </div>
            )}
          </Link>

          <button
            type="button"
            aria-label="Close navigation"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 lg:hidden"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <nav
          aria-label="Primary clinical navigation"
          className="flex-1 space-y-1 overflow-y-auto p-3"
        >
          {visibleNav.map((item) => {
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                aria-current={active ? "page" : undefined}
                title={collapsed ? item.label : undefined}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                  active
                    ? "bg-teal-50/90 text-teal-800 border border-teal-200/80 shadow-2xs"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900 border border-transparent",
                  collapsed && "justify-center px-2"
                )}
              >
                <span className={active ? "text-teal-700" : "text-slate-500"}>
                  {item.icon}
                </span>
                {!collapsed && <span className="truncate">{item.label}</span>}
              </Link>
            );
          })}
        </nav>

        <div className="hidden lg:flex border-t border-slate-100 p-3 justify-end">
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
            ) : (
              <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col min-w-0">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200/80 bg-white/95 px-4 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </button>
            <span className="text-xs font-medium text-slate-500 hidden sm:inline">
              Role-Based Access Control Active
            </span>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5">
              <div className="text-right">
                <span className="block text-xs font-semibold text-slate-900">
                  {user.name}
                </span>
                <span className="block text-[10px] text-slate-500 hidden sm:block">
                  {user.email}
                </span>
              </div>
              <Badge variant={roleBadgeVariant(user.role)}>{user.role}</Badge>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">
                {loggingOut ? "Signing out..." : "Logout"}
              </span>
            </button>
          </div>
        </header>

        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
