"use client";

import { usePathname } from "next/navigation";
import Icon from "@/components/admin/Icon";
import { ADMIN_NAV } from "@/lib/constants";

interface AdminHeaderProps {
  onMenuClick: () => void;
  onSearchClick: () => void;
}

export default function AdminHeader({ onMenuClick, onSearchClick }: AdminHeaderProps) {
  const pathname = usePathname();
  const current = ADMIN_NAV.find((n) => pathname === n.href || pathname.startsWith(n.href + "/"));

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-ocean-800/60 bg-ocean-900/80 px-4 backdrop-blur-sm sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onMenuClick}
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-ocean-700 bg-ocean-800/70 text-slate-300 transition-colors hover:text-white lg:hidden"
          aria-label="Open admin menu"
        >
          <Icon name="menu" className="h-5 w-5" />
        </button>
        <h1 className="truncate font-display text-base font-bold text-white sm:text-lg">{current?.label ?? "Admin"}</h1>
      </div>

      <button
        type="button"
        onClick={onSearchClick}
        className="flex h-9 items-center gap-2 rounded-lg border border-white/10 bg-ocean-950/50 px-3 text-sm text-slate-400 transition-colors hover:border-white/20 hover:text-white sm:w-72"
        aria-label="Search"
      >
        <Icon name="search" className="h-4 w-4" />
        <span className="hidden flex-1 text-left sm:inline">Search</span>
        <kbd className="hidden rounded border border-white/10 px-1.5 text-[10px] text-slate-500 sm:inline">Ctrl K</kbd>
      </button>
    </header>
  );
}
