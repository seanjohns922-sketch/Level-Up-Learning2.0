"use client";

import {
  BarChart3,
  Building2,
  Fingerprint,
  House,
  LayoutDashboard,
  LogOut,
  ScrollText,
  Search,
  Settings,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import ReliqAdultLogo from "@/components/brand/ReliqAdultLogo";
import { schoolCalendarYear } from "@/lib/school-year-rollover";
import { supabase } from "@/lib/supabase";

/**
 * Platform owner console shell, in the adult brand: a Carbon sidebar with the
 * lime-Q logo, grouped navigation and a white top bar with global user search.
 * Below laptop width the sidebar becomes a Carbon top bar with scrolling tabs.
 */

// Grouped by job; the current page gets a lime bar.
const NAVIGATION = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard, group: "Overview" },
  { href: "/admin/schools", label: "Schools & licences", icon: Building2, group: "Business" },
  { href: "/admin/families", label: "Families & billing", icon: Wallet, group: "Business" },
  { href: "/admin/users", label: "Users", icon: Users, group: "People" },
  { href: "/admin/home", label: "Home access", icon: House, group: "People" },
  { href: "/admin/identity", label: "Identity", icon: Fingerprint, group: "People" },
  { href: "/admin/growth", label: "Growth", icon: TrendingUp, group: "Insights" },
  { href: "/admin/analytics", label: "Analytics", icon: BarChart3, group: "Insights" },
  { href: "/admin/audit", label: "Audit log", icon: ScrollText, group: "System" },
  { href: "/admin/settings", label: "Settings", icon: Settings, group: "System" },
] as const;
const GROUPS = ["Overview", "Business", "People", "Insights", "System"] as const;

function isCurrent(pathname: string, href: string) {
  return href === "/admin" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
}

function initials(name: string) {
  const letters = name.split(/\s+/).filter(Boolean).slice(0, 2).map((word) => word[0]?.toUpperCase());
  return letters.join("") || "R";
}

function UserSearch({ className = "" }: { className?: string }) {
  return (
    <form action="/admin/users" role="search" className={`flex h-10 items-center gap-2 rounded-full border border-[#E3E5E0] bg-[#F4F5F1] px-4 transition focus-within:border-[#121314] focus-within:bg-white ${className}`}>
      <Search className="h-4 w-4 shrink-0 text-[#858585]" aria-hidden="true" />
      <input
        name="q"
        type="search"
        aria-label="Find a student, parent or teacher"
        placeholder="Find a student, parent or teacher…"
        className="h-full min-w-0 flex-1 bg-transparent text-sm text-[#121314] outline-none placeholder:text-[#858585]"
      />
    </form>
  );
}

export default function PlatformAdminShell({
  displayName,
  children,
}: {
  displayName: string;
  children: ReactNode;
}) {
  const pathname = usePathname() ?? "/admin";

  async function signOut() {
    await fetch("/api/admin-session", { method: "DELETE" });
    await supabase.auth.signOut();
    window.location.assign("/login");
  }

  return (
    <div className="reliq-adult admin-console min-h-screen bg-[#F4F5F1] text-[#121314]">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col bg-[#121314] text-white lg:flex">
        <div className="px-6 pb-5 pt-7">
          <Link href="/admin" aria-label="Platform admin overview">
            <ReliqAdultLogo className="w-[112px]" />
          </Link>
          <p className="mt-3 font-display text-[10px] font-black uppercase tracking-[0.26em] text-[#83E300]">Platform admin</p>
        </div>
        <nav className="flex-1 space-y-5 overflow-y-auto px-3 pb-4" aria-label="Platform admin">
          {GROUPS.map((group) => (
            <div key={group}>
              {group !== "Overview" ? (
                <p className="px-3 pb-1.5 font-display text-[10px] font-black uppercase tracking-[0.2em] text-white/35">{group}</p>
              ) : null}
              <div className="space-y-0.5">
                {NAVIGATION.filter((item) => item.group === group).map(({ href, label, icon: Icon }) => {
                  const active = isCurrent(pathname, href);
                  return (
                    <Link
                      key={href}
                      href={href}
                      aria-current={active ? "page" : undefined}
                      className={`relative flex min-h-10 items-center gap-3 rounded-lg px-3 text-sm font-semibold transition ${
                        active ? "bg-white/[0.08] text-white" : "text-white/60 hover:bg-white/[0.05] hover:text-white"
                      }`}
                    >
                      {active ? <span className="absolute inset-y-2 left-0 w-1 rounded-full bg-[#83E300]" aria-hidden="true" /> : null}
                      <Icon className={`h-[18px] w-[18px] shrink-0 ${active ? "text-[#83E300]" : ""}`} aria-hidden="true" />
                      {label}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
        <div className="border-t border-white/10 p-3">
          <div className="flex items-center gap-3 px-3 py-2">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#83E300] font-display text-xs font-black text-[#121314]">
              {initials(displayName)}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold">{displayName}</p>
              <p className="text-xs text-white/50">Platform owner</p>
            </div>
          </div>
          <button
            type="button"
            onClick={signOut}
            className="mt-1 flex min-h-10 w-full items-center gap-3 rounded-lg px-3 text-left text-sm font-semibold text-white/60 transition hover:bg-white/[0.05] hover:text-white"
          >
            <LogOut className="h-[18px] w-[18px]" aria-hidden="true" />
            Sign out
          </button>
        </div>
      </aside>

      <div className="lg:pl-60">
        {/* Below laptop width: Carbon bar with the logo and scrolling tabs. */}
        <header className="sticky top-0 z-20 bg-[#121314] text-white lg:hidden">
          <div className="flex items-center justify-between gap-3 px-4 pt-3">
            <Link href="/admin" aria-label="Platform admin overview" className="flex items-center gap-3">
              <ReliqAdultLogo className="w-[88px]" />
              <span className="font-display text-[10px] font-black uppercase tracking-[0.22em] text-[#83E300]">Admin</span>
            </Link>
            <button type="button" onClick={signOut} className="inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-bold text-white/70 hover:text-white">
              <LogOut className="h-4 w-4" aria-hidden="true" /> Sign out
            </button>
          </div>
          <nav className="flex gap-1.5 overflow-x-auto px-4 py-3" aria-label="Platform admin">
            {NAVIGATION.map(({ href, label }) => {
              const active = isCurrent(pathname, href);
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={`whitespace-nowrap rounded-full px-3.5 py-1.5 text-sm font-bold ${active ? "bg-[#83E300] text-[#121314]" : "text-white/70 hover:text-white"}`}
                >
                  {label}
                </Link>
              );
            })}
          </nav>
        </header>

        <div className="sticky top-0 z-20 hidden h-16 items-center justify-between gap-6 border-b border-[#E3E5E0] bg-white/95 px-8 backdrop-blur lg:flex">
          <UserSearch className="w-full max-w-md" />
          <span className="rounded-full border-2 border-[#121314] px-3 py-1 font-display text-[11px] font-black uppercase tracking-wide text-[#121314]">
            {schoolCalendarYear()} school year
          </span>
        </div>

        <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </div>
  );
}
