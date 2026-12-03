"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { createBrowserClient } from "@/lib/supabase";
import { useAdminKit } from "@/components/admin/AdminKit";
import Icon from "@/components/admin/Icon";
import { Button, Drawer, EmptyState, Field, IconButton, TextInput } from "@/components/admin/ui";

// ─── Types ───────────────────────────────────────────────────────────────────

type TeamMember = {
  id: string;
  name: string;
  role: string;
  image_url: string | null;
  display_order: number;
  is_active: boolean;
};

type AdminRow = {
  id: string;
  email: string;
  full_name: string | null;
  role: string;
  created_at: string;
  is_revoked: boolean;
};

// ─── Main Component ──────────────────────────────────────────────────────────

export default function AdminTeamPage() {
  const { toast, confirm } = useAdminKit();
  const supabase = createBrowserClient();
  const [activeTab, setActiveTab] = useState<"team" | "admins" | "revoked">("team");

  // ─── PUBLIC TEAM STATE ─────────────────────────────────────────────────────
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [form, setForm] = useState({ name: "", role: "", display_order: 0 });
  const [memberDrawer, setMemberDrawer] = useState<null | "new" | TeamMember>(null);
  const [removePhoto, setRemovePhoto] = useState(false);

  // ─── SYSTEM ADMINS STATE ───────────────────────────────────────────────────
  const [allAdmins, setAllAdmins] = useState<AdminRow[]>([]);
  const [adminsLoading, setAdminsLoading] = useState(true);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteForm, setInviteForm] = useState({ email: "", full_name: "" });
  const [inviteSubmitting, setInviteSubmitting] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [inviteSuccess, setInviteSuccess] = useState<string | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);

  // Derived lists for the UI
  const activeAdmins = allAdmins.filter((a) => !a.is_revoked);
  const revokedAdmins = allAdmins.filter((a) => a.is_revoked);

  // ─── EFFECTS ───────────────────────────────────────────────────────────────

  useEffect(() => {
    loadMembers();
    loadAdmins();

    // Get current user ID to prevent self-revocation
    supabase.auth.getUser().then(({ data }) => {
      setCurrentUserId(data.user?.id || null);
    });
  }, []);

  // ─── PUBLIC TEAM LOGIC ─────────────────────────────────────────────────────

  async function loadMembers() {
    setLoading(true);
    const { data, error } = await supabase
      .from("team_members")
      .select("id, name, role, image_url, display_order, is_active")
      .order("display_order", { ascending: true })
      .order("created_at", { ascending: false });

    if (!error && data) {
      setMembers(data);
    }
    setLoading(false);
  }

  function openMember(target: "new" | TeamMember) {
    setMemberDrawer(target);
    setImageFile(null);
    setRemovePhoto(false);
    setForm(
      target === "new"
        ? { name: "", role: "", display_order: members.length > 0 ? Math.max(...members.map((m) => m.display_order)) + 1 : 0 }
        : { name: target.name, role: target.role, display_order: target.display_order }
    );
  }

  async function handleSaveMember() {
    if (!form.name.trim() || !form.role.trim()) {
      toast("Name and position are required.", "error");
      return;
    }
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append("name", form.name);
      fd.append("role", form.role);
      fd.append("display_order", String(form.display_order || 0));
      if (imageFile) fd.append("image", imageFile);
      if (removePhoto && memberDrawer !== "new") fd.append("remove_image", "true");

      const isNew = memberDrawer === "new";
      const res = await fetch(isNew ? "/api/team" : `/api/team/${(memberDrawer as TeamMember).id}`, {
        method: isNew ? "POST" : "PATCH",
        body: fd,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not save.");

      toast(isNew ? "Team member added." : "Changes saved.", "success");
      setMemberDrawer(null);
      await loadMembers();
    } catch (error: any) {
      toast(error.message || "Something went wrong while saving.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(member: TeamMember) {
    const res = await fetch(`/api/team/${member.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_active: !member.is_active }),
    });
    if (res.ok) await loadMembers();
    else toast((await res.json().catch(() => ({}))).error || "Could not update.", "error");
  }

  async function deleteMember(member: TeamMember) {
    if (!(await confirm({ title: `Delete ${member.name}?`, message: "They disappear from the public team page.", confirmLabel: "Delete", tone: "danger" }))) return;
    const res = await fetch(`/api/team/${member.id}`, { method: "DELETE" });
    if (res.ok) {
      toast("Team member deleted.", "success");
      setMemberDrawer(null);
      await loadMembers();
    } else toast((await res.json().catch(() => ({}))).error || "Could not delete.", "error");
  }

  // ─── SYSTEM ADMINS LOGIC ───────────────────────────────────────────────────

  async function loadAdmins() {
    setAdminsLoading(true);
    const res = await fetch("/api/admin/users");
    setAllAdmins(res.ok ? await res.json() : []);
    setAdminsLoading(false);
  }

  async function handleInviteAdmin(e: React.FormEvent) {
    e.preventDefault();
    setInviteSubmitting(true);
    setInviteError(null);
    setInviteSuccess(null);

    const res = await fetch("/api/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(inviteForm),
    });

    if (!res.ok) {
      const data = await res.json();
      setInviteError(data.error ?? "Invite failed.");
      setInviteSubmitting(false);
      return;
    }

    setInviteSuccess(`Invitation sent to ${inviteForm.email}.`);
    setInviteForm({ email: "", full_name: "" });
    setInviteSubmitting(false);
    loadAdmins();
    
    setTimeout(() => setInviteOpen(false), 2500);
  }

  async function handleRevokeAdmin(id: string, name: string) {
    if (!(await confirm({ title: `Revoke admin access for ${name}?`, message: "They will no longer be able to open the admin area.", confirmLabel: "Revoke", tone: "danger" }))) return;

    try {
      const res = await fetch(`/api/admin/users/${id}`, { method: "DELETE" });
      
      if (!res.ok) {
        const data = await res.json();
        toast(data.error || "Failed to revoke admin.", "error");
        return;
      }
      
      loadAdmins();
    } catch (err) {
      toast("An unexpected error occurred.", "error");
    }
  }

  // ─── RENDER ────────────────────────────────────────────────────────────────

  return (
    <main className="space-y-8 max-w-6xl mx-auto">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-white">Team Management</h1>
          <p className="mt-2 text-sm text-slate-400">
            Manage public profiles and system administrator access.
          </p>
        </div>

        {/* Tab Switcher */}
        <div className="flex bg-slate-900 border border-white/10 rounded-lg p-1">
          <button
            onClick={() => setActiveTab("team")}
            className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${
              activeTab === "team" ? "bg-teal-500 text-slate-950" : "text-slate-400 hover:text-white"
            }`}
          >
            Public Team
          </button>
          <button
            onClick={() => setActiveTab("admins")}
            className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${
              activeTab === "admins" ? "bg-teal-500 text-slate-950" : "text-slate-400 hover:text-white"
            }`}
          >
            Active Admins
          </button>
          <button
            onClick={() => setActiveTab("revoked")}
            className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${
              activeTab === "revoked" ? "bg-slate-700 text-white" : "text-slate-400 hover:text-white"
            }`}
          >
            Revoked
          </button>
        </div>
      </div>

      {/* ─── PUBLIC TEAM TAB ─── */}
      {activeTab === "team" && (
        <div className="space-y-5">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-slate-400">
              {members.filter((m) => m.is_active).length} of {members.length} shown on the public team page. Click a person to edit.
            </p>
            <Button variant="primary" icon="plus" onClick={() => openMember("new")}>
              Add member
            </Button>
          </div>

          {loading ? (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-28 animate-pulse rounded-2xl bg-ocean-900/60" />
              ))}
            </div>
          ) : members.length === 0 ? (
            <EmptyState icon="users" title="No team members yet" message="Add the people who should appear on the public team page." action={<Button variant="primary" icon="plus" onClick={() => openMember("new")}>Add member</Button>} />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {members.map((member) => (
                <div
                  key={member.id}
                  className={`group flex items-center gap-4 rounded-2xl border bg-ocean-900/60 p-4 transition hover:border-teal-400/40 ${member.is_active ? "border-white/10" : "border-white/5 opacity-60"}`}
                >
                  <button onClick={() => openMember(member)} className="flex min-w-0 flex-1 items-center gap-4 text-left" aria-label={`Edit ${member.name}`}>
                    <span className="relative h-16 w-16 shrink-0 overflow-hidden rounded-full border border-white/10 bg-ocean-950">
                      {member.image_url ? (
                        <Image src={member.image_url} alt={member.name} fill sizes="64px" className="object-cover" />
                      ) : (
                        <span className="flex h-full w-full items-center justify-center text-lg font-semibold text-slate-500">{member.name.charAt(0)}</span>
                      )}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate font-semibold text-white">{member.name}</span>
                      <span className="block truncate text-sm text-teal-300">{member.role}</span>
                      <span className="block text-xs text-slate-500">Order {member.display_order}{member.is_active ? "" : " · Hidden"}</span>
                    </span>
                  </button>
                  <IconButton icon={member.is_active ? "eyeOff" : "eye"} label={member.is_active ? "Hide from public page" : "Show on public page"} onClick={() => toggleActive(member)} />
                </div>
              ))}
            </div>
          )}

          <Drawer
            open={memberDrawer !== null}
            onClose={() => setMemberDrawer(null)}
            title={memberDrawer === "new" ? "Add team member" : "Edit team member"}
            width="max-w-lg"
            footer={
              <div className="flex items-center justify-between gap-3">
                {memberDrawer && memberDrawer !== "new" ? (
                  <Button variant="danger" icon="trash" onClick={() => deleteMember(memberDrawer)}>Delete</Button>
                ) : <span />}
                <div className="flex gap-2">
                  <Button onClick={() => setMemberDrawer(null)}>Cancel</Button>
                  <Button variant="primary" loading={saving} onClick={handleSaveMember}>{memberDrawer === "new" ? "Add member" : "Save changes"}</Button>
                </div>
              </div>
            }
          >
            <div className="space-y-5">
              <div className="flex items-center gap-4">
                <span className="relative h-20 w-20 shrink-0 overflow-hidden rounded-full border border-white/10 bg-ocean-950">
                  {imageFile ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={URL.createObjectURL(imageFile)} alt="" className="h-full w-full object-cover" />
                  ) : memberDrawer && memberDrawer !== "new" && memberDrawer.image_url && !removePhoto ? (
                    <Image src={memberDrawer.image_url} alt="" fill sizes="80px" className="object-cover" />
                  ) : (
                    <span className="flex h-full w-full items-center justify-center text-2xl font-semibold text-slate-500">{form.name.charAt(0) || "?"}</span>
                  )}
                </span>
                <div className="space-y-2">
                  <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-white/15 px-3 text-xs text-slate-200 hover:bg-white/5">
                    <Icon name="upload" className="h-3.5 w-3.5" /> {imageFile ? "Change photo" : "Upload photo"}
                    <input type="file" accept="image/jpeg,image/png,image/webp,image/avif" className="hidden" onChange={(e) => { setImageFile(e.target.files?.[0] || null); setRemovePhoto(false); }} />
                  </label>
                  {memberDrawer && memberDrawer !== "new" && memberDrawer.image_url && !imageFile && !removePhoto && (
                    <button onClick={() => setRemovePhoto(true)} className="block text-xs text-red-300 hover:text-red-200">Remove current photo</button>
                  )}
                  <p className="text-[11px] text-slate-500">JPG, PNG, WebP or AVIF, up to 5 MB.</p>
                </div>
              </div>
              <Field label="Full name"><TextInput value={form.name} maxLength={120} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
              <Field label="Position held"><TextInput value={form.role} maxLength={160} onChange={(e) => setForm({ ...form, role: e.target.value })} /></Field>
              <Field label="Display order" hint="Lower numbers appear first on the public page."><TextInput type="number" value={form.display_order} onChange={(e) => setForm({ ...form, display_order: Number(e.target.value) })} /></Field>
            </div>
          </Drawer>
        </div>
      )}

      {/* ─── ACTIVE ADMINS TAB ─── */}
      {activeTab === "admins" && (
        <div className="space-y-8 animate-in fade-in duration-300">
          <div className="flex justify-end">
            <button
              onClick={() => { setInviteOpen(true); setInviteError(null); setInviteSuccess(null); }}
              className="rounded-xl bg-teal-500 px-5 py-3 font-medium text-slate-950 hover:bg-teal-400 transition-colors"
            >
              + Invite Administrator
            </button>
          </div>
          <AdminTable 
            admins={activeAdmins} 
            currentUserId={currentUserId} 
            handleRevoke={handleRevokeAdmin} 
            isRevokedTab={false} 
            loading={adminsLoading} 
          />
        </div>
      )}

      {/* ─── REVOKED ADMINS TAB ─── */}
      {activeTab === "revoked" && (
        <div className="space-y-8 animate-in fade-in duration-300">
          <div className="p-4 bg-slate-900 border border-slate-800 rounded-xl">
            <p className="text-sm text-slate-400">
              These accounts were previously admins but have had their access revoked. To restore access, go to the &quot;Active Admins&quot; tab and invite them again using the same email.
            </p>
          </div>
          <AdminTable 
            admins={revokedAdmins} 
            currentUserId={currentUserId} 
            handleRevoke={handleRevokeAdmin} 
            isRevokedTab={true} 
            loading={adminsLoading} 
          />
        </div>
      )}

      {/* ─── INVITE ADMIN MODAL ─── */}
      {inviteOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl border border-white/10 bg-slate-900 p-6 shadow-2xl">
            <h2 className="mb-4 text-lg font-semibold text-white">Invite a new admin</h2>
            
            <form onSubmit={handleInviteAdmin} className="space-y-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-300">Full name</label>
                <input
                  required
                  value={inviteForm.full_name}
                  onChange={(e) => setInviteForm({ ...inviteForm, full_name: e.target.value })}
                  className="w-full rounded-xl border border-white/10 bg-slate-950 px-4 py-3 text-white placeholder-slate-500 focus:border-teal-500 focus:outline-none focus:ring-1 focus:ring-teal-500"
                  placeholder="Jane Doe"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-300">Email address</label>
                <input
                  required
                  type="email"
                  value={inviteForm.email}
                  onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })}
                  className="w-full rounded-xl border border-white/10 bg-slate-950 px-4 py-3 text-white placeholder-slate-500 focus:border-teal-500 focus:outline-none focus:ring-1 focus:ring-teal-500"
                  placeholder="jane@omspglobal.org"
                />
              </div>

              {inviteError && <p className="text-sm text-red-400 bg-red-500/10 p-3 rounded-lg border border-red-500/20">{inviteError}</p>}
              {inviteSuccess && <p className="text-sm text-teal-400 bg-teal-500/10 p-3 rounded-lg border border-teal-500/20">{inviteSuccess}</p>}
              
              <p className="text-xs text-slate-500 pt-2">
                An invitation email will be sent. The new admin will set their own password.
              </p>

              <div className="flex justify-end gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => setInviteOpen(false)}
                  className="rounded-xl border border-white/10 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-white/5 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={inviteSubmitting}
                  className="rounded-xl bg-teal-500 px-4 py-2 text-sm font-medium text-slate-950 hover:bg-teal-400 disabled:opacity-50 transition-colors"
                >
                  {inviteSubmitting ? "Sending…" : "Send invite"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}

// ─── REUSABLE ADMIN TABLE COMPONENT ───

function AdminTable({ admins, currentUserId, handleRevoke, isRevokedTab, loading }: {
  admins: AdminRow[];
  currentUserId: string | null;
  handleRevoke: (id: string, name: string) => void;
  isRevokedTab: boolean;
  loading: boolean;
}) {
  if (loading) {
    return <p className="p-6 text-slate-400">Loading administrators...</p>;
  }
  
  if (admins.length === 0) {
    return <p className="p-6 text-slate-400">No {isRevokedTab ? "revoked" : "active"} administrators found.</p>;
  }

  return (
    <section className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03]">
      <div className="overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="border-b border-white/10 text-slate-400 bg-slate-900/50">
            <tr>
              <th className="px-6 py-4 font-medium">Name</th>
              <th className="px-6 py-4 font-medium">Email</th>
              <th className="px-6 py-4 font-medium">Date Added</th>
              <th className="px-6 py-4 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/10">
            {admins.map((admin) => (
              <tr key={admin.id} className="hover:bg-white/[0.02]">
                <td className="px-6 py-4 text-white font-medium">
                  {admin.full_name || "—"}
                  {admin.id === currentUserId && (
                    <span className="ml-2 text-xs text-teal-400 font-normal">(You)</span>
                  )}
                </td>
                <td className="px-6 py-4 text-slate-300">{admin.email}</td>
                <td className="px-6 py-4 text-slate-400">
                  {new Date(admin.created_at).toLocaleDateString()}
                </td>
                <td className="px-6 py-4 text-right">
                  {!isRevokedTab && admin.id !== currentUserId && (
                    <button
                      onClick={() => handleRevoke(admin.id, admin.full_name || admin.email)}
                      className="text-sm font-medium text-red-400 hover:text-red-300 transition-colors"
                    >
                      Revoke Access
                    </button>
                  )}
                  {isRevokedTab && (
                    <span className="text-xs text-slate-500 italic bg-slate-900 px-2 py-1 rounded-md border border-slate-800">
                      Revoked
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}