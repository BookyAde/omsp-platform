"use client";

import { useEffect, useState } from "react";
import AdminSidebar, { type SidebarCounts } from "./AdminSidebar";
import AdminHeader from "./AdminHeader";
import { AdminKitProvider } from "@/components/admin/AdminKit";
import CommandPalette from "@/components/admin/CommandPalette";

interface AdminShellProps {
  children: React.ReactNode;
  user: {
    email: string;
    full_name: string | null;
  };
  counts: SidebarCounts;
}

export default function AdminShell({ children, user, counts }: AdminShellProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <AdminKitProvider>
    <div className="min-h-screen bg-ocean-950">
      <AdminSidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        user={user}
        counts={counts}
      />

      <div className="flex min-h-screen flex-col lg:pl-64">
        <AdminHeader
          onMenuClick={() => setSidebarOpen(true)}
          onSearchClick={() => setSearchOpen(true)}
        />

        <main className="admin-ui flex-1 overflow-x-hidden p-4 sm:p-6 lg:p-8">
          {children}
        </main>
      </div>
      <CommandPalette open={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
    </AdminKitProvider>
  );
}