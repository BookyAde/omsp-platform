"use client";

import { ADMIN_VERSION, ADMIN_VERSION_NOTE } from "@/lib/admin-version";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import Logo from "./Logo";
import { useAdminKit } from "@/components/admin/AdminKit";
import Icon, { type IconName } from "@/components/admin/Icon";
import { createBrowserClient } from "@/lib/supabase";
import { cn } from "@/lib/utils";

export type SidebarCounts = {
  pending_submissions: number;
  unread_contacts: number;
};

interface AdminSidebarProps {
  open?: boolean;
  onClose?: () => void;
  user: { email: string; full_name: string | null };
  counts: SidebarCounts;
}

type Item = { label: string; href: string; icon: IconName; badge?: keyof SidebarCounts };

const GROUPS: { title: string; items: Item[] }[] = [
  {
    title: "Workspace",
    items: [
      { label: "Dashboard", href: "/admin/dashboard", icon: "dashboard" },
      { label: "Forms", href: "/admin/forms", icon: "file" },
      { label: "Submissions", href: "/admin/submissions", icon: "inbox", badge: "pending_submissions" },
      { label: "Certificates", href: "/admin/certificates", icon: "award" },
    ],
  },
  {
    title: "Content",
    items: [
      { label: "Events", href: "/admin/events", icon: "calendar" },
      { label: "Gallery", href: "/admin/gallery", icon: "image" },
      { label: "Broadcasts", href: "/admin/broadcasts", icon: "megaphone" },
      { label: "Policies", href: "/admin/policies", icon: "shield" },
      { label: "Seasonal Theme", href: "/admin/seasonal", icon: "sparkles" },
    ],
  },
  {
    title: "People",
    items: [
      { label: "Team", href: "/admin/team", icon: "users" },
      { label: "Contacts", href: "/admin/contacts", icon: "mail", badge: "unread_contacts" },
      { label: "Sponsors", href: "/admin/sponsors", icon: "building" },
    ],
  },
];

export default function AdminSidebar({ open = false, onClose, user, counts }: AdminSidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { confirm } = useAdminKit();

  async function signOut() {
    const ok = await confirm({
      title: "Sign out of OMSP Admin?",
      message: "You will need to sign in again to get back in.",
      confirmLabel: "Sign out",
    });
    if (!ok) return;
    await createBrowserClient().auth.signOut();
    router.push("/admin/login");
  }

  return (
    <>
      {open && (
        <div className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden" onClick={onClose} />
      )}

      <aside
        className={cn(
          "fixed bottom-0 left-0 top-0 z-50 flex w-64 flex-col",
          "border-r border-ocean-800/60 bg-ocean-900",
          "transition-transform duration-300 ease-in-out",
          open ? "translate-x-0" : "-translate-x-full",
          "lg:translate-x-0"
        )}
      >
        <div className="flex h-16 shrink-0 items-center border-b border-ocean-800/60 px-5">
          <Logo size="sm" />
          <button
            onClick={onClose}
            aria-label="Close menu"
            className="ml-auto text-slate-500 hover:text-white lg:hidden"
          >
            <Icon name="x" className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-5" aria-label="Admin navigation">
          {GROUPS.map((group) => (
            <div key={group.title}>
              <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">
                {group.title}
              </p>
              <ul className="space-y-0.5">
                {group.items.map((item) => {
                  const active = pathname === item.href || pathname.startsWith(item.href + "/");
                  const count = item.badge ? counts[item.badge] : 0;
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={onClose}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                          active
                            ? "bg-teal-500/12 text-teal-300"
                            : "text-slate-400 hover:bg-white/5 hover:text-white"
                        )}
                      >
                        {active && (
                          <span className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r bg-teal-400" />
                        )}
                        <Icon
                          name={item.icon}
                          className={cn(
                            "h-[18px] w-[18px] shrink-0",
                            active ? "text-teal-300" : "text-slate-500 group-hover:text-slate-300"
                          )}
                        />
                        <span className="flex-1 truncate">{item.label}</span>
                        {count > 0 && (
                          <span className="rounded-full bg-amber-400/15 px-2 py-0.5 text-[11px] font-semibold text-amber-300">
                            {count > 99 ? "99+" : count}
                          </span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="shrink-0 border-t border-ocean-800/60 p-3">
          <div className="flex items-center gap-3 rounded-xl bg-white/[0.03] p-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-teal-500/20 text-sm font-bold text-teal-300">
              {(user.full_name ?? user.email).charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-white">{user.full_name ?? "Admin"}</p>
              <p className="truncate text-[11px] text-slate-500">{user.email}</p>
            </div>
            <button
              onClick={signOut}
              aria-label="Sign out"
              title="Sign out"
              className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-white/5 hover:text-white"
            >
              <Icon name="logout" className="h-[18px] w-[18px]" />
            </button>
          </div>
          <Link
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 flex items-center justify-center gap-2 rounded-lg py-1.5 text-xs text-slate-500 hover:text-teal-300"
          >
            <Icon name="external" className="h-3.5 w-3.5" />
            View public site
          </Link>
          <p
            className="mt-1 text-center text-[11px] font-medium tracking-wide text-slate-600"
            title={ADMIN_VERSION_NOTE}
          >
            OMSP Admin {ADMIN_VERSION}
          </p>
        </div>
      </aside>
    </>
  );
}
