"use client";

import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import { useAdminKit } from "@/components/admin/AdminKit";
import Icon from "@/components/admin/Icon";
import {
  Button,
  Drawer,
  EmptyState,
  Field,
  IconButton,
  PageHeader,
  Select,
  TextArea,
  TextInput,
  Toggle,
} from "@/components/admin/ui";

type GalleryItem = {
  id: string;
  title: string;
  description: string | null;
  category: string;
  image_url: string;
  image_urls?: string[] | null;
  is_published: boolean;
  is_featured: boolean;
  created_at: string;
};

const CATEGORIES = [
  { value: "general", label: "General" },
  { value: "field_work", label: "Field Work" },
  { value: "academic_event", label: "Academic Event" },
  { value: "conference", label: "Conference" },
  { value: "training", label: "Training" },
  { value: "announcement", label: "Announcement" },
];

const FILTERS = ["all", "published", "hidden", "featured"] as const;

function photosOf(item: GalleryItem): string[] {
  if (item.image_urls && item.image_urls.length > 0) return item.image_urls;
  return item.image_url ? [item.image_url] : [];
}

function categoryLabel(v: string) {
  return CATEGORIES.find((c) => c.value === v)?.label ?? v.replace("_", " ");
}

export default function AdminGalleryPage() {
  const { toast, confirm } = useAdminKit();
  const [items, setItems] = useState<GalleryItem[]>([]);
  const [fetching, setFetching] = useState(true);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("all");
  const [query, setQuery] = useState("");

  // Edit drawer
  const [editId, setEditId] = useState<string | null>(null);
  const [draft, setDraft] = useState<GalleryItem | null>(null);
  const [saving, setSaving] = useState(false);
  const [adding, setAdding] = useState(false);

  // Create drawer
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newCategory, setNewCategory] = useState("general");
  const [newFeatured, setNewFeatured] = useState(false);
  const [newFiles, setNewFiles] = useState<File[]>([]);

  async function load() {
    try {
      const res = await fetch("/api/gallery", { cache: "no-store" });
      const data = await res.json();
      setItems(Array.isArray(data) ? data : []);
    } catch {
      toast("Could not load the gallery.", "error");
    } finally {
      setFetching(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const counts = useMemo(
    () => ({
      all: items.length,
      published: items.filter((i) => i.is_published).length,
      hidden: items.filter((i) => !i.is_published).length,
      featured: items.filter((i) => i.is_featured).length,
    }),
    [items]
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((i) => {
      if (filter === "published" && !i.is_published) return false;
      if (filter === "hidden" && i.is_published) return false;
      if (filter === "featured" && !i.is_featured) return false;
      if (!q) return true;
      return `${i.title} ${i.description ?? ""} ${i.category}`.toLowerCase().includes(q);
    });
  }, [items, filter, query]);

  function openEdit(item: GalleryItem) {
    setEditId(item.id);
    setDraft({ ...item, image_urls: photosOf(item) });
  }

  function closeEdit() {
    setEditId(null);
    setDraft(null);
  }

  async function patch(id: string, body: Record<string, unknown>) {
    const res = await fetch(`/api/gallery/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "Could not save changes.");
    return data as GalleryItem;
  }

  async function quickToggle(item: GalleryItem, field: "is_featured" | "is_published") {
    try {
      const updated = await patch(item.id, { [field]: !item[field] });
      setItems((prev) => prev.map((i) => (i.id === item.id ? updated : i)));
      toast(
        field === "is_featured"
          ? updated.is_featured ? "Marked as featured." : "Removed from featured."
          : updated.is_published ? "Published." : "Hidden from the public site.",
        "success"
      );
    } catch (e) {
      toast(e instanceof Error ? e.message : "Could not update.", "error");
    }
  }

  async function saveDraft() {
    if (!draft) return;
    if (!draft.title.trim()) {
      toast("The title can't be empty.", "error");
      return;
    }
    setSaving(true);
    try {
      const updated = await patch(draft.id, {
        title: draft.title,
        description: draft.description?.trim() ? draft.description : null,
        category: draft.category,
        is_published: draft.is_published,
        is_featured: draft.is_featured,
        image_urls: photosOf(draft),
      });
      setItems((prev) => prev.map((i) => (i.id === draft.id ? updated : i)));
      toast("Changes saved.", "success");
      closeEdit();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Could not save changes.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function addPhotos(files: FileList | null) {
    if (!draft || !files || files.length === 0) return;
    setAdding(true);
    try {
      const fd = new FormData();
      Array.from(files).forEach((f) => fd.append("images", f));
      const res = await fetch(`/api/gallery/${draft.id}/images`, { method: "POST", body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Upload failed.");
      setDraft((d) => (d ? { ...d, image_url: data.image_url, image_urls: data.image_urls } : d));
      setItems((prev) => prev.map((i) => (i.id === data.id ? data : i)));
      toast("Photos added.", "success");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Upload failed.", "error");
    } finally {
      setAdding(false);
    }
  }

  function removePhoto(url: string) {
    setDraft((d) => {
      if (!d) return d;
      const next = photosOf(d).filter((u) => u !== url);
      return next.length === 0 ? d : { ...d, image_urls: next, image_url: next[0] };
    });
  }

  function makeCover(url: string) {
    setDraft((d) => {
      if (!d) return d;
      const next = [url, ...photosOf(d).filter((u) => u !== url)];
      return { ...d, image_urls: next, image_url: url };
    });
  }

  async function deleteItem(item: GalleryItem) {
    const ok = await confirm({
      title: "Delete this update?",
      message: `"${item.title}" and all its photos are removed permanently.`,
      confirmLabel: "Delete",
      tone: "danger",
    });
    if (!ok) return;
    const res = await fetch(`/api/gallery/${item.id}`, { method: "DELETE" });
    if (!res.ok) {
      toast("Could not delete the update.", "error");
      return;
    }
    setItems((prev) => prev.filter((i) => i.id !== item.id));
    toast("Update deleted.", "success");
    closeEdit();
  }

  async function createItem() {
    if (!newTitle.trim() || newFiles.length === 0) {
      toast("Add a title and at least one photo.", "error");
      return;
    }
    setCreating(true);
    try {
      const fd = new FormData();
      fd.append("title", newTitle);
      fd.append("description", newDescription);
      fd.append("category", newCategory);
      fd.append("is_featured", newFeatured ? "true" : "false");
      newFiles.forEach((f) => fd.append("images", f));
      const res = await fetch("/api/gallery", { method: "POST", body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Upload failed.");
      toast("Update published.", "success");
      setCreateOpen(false);
      setNewTitle("");
      setNewDescription("");
      setNewCategory("general");
      setNewFeatured(false);
      setNewFiles([]);
      load();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Upload failed.", "error");
    } finally {
      setCreating(false);
    }
  }

  const draftPhotos = draft ? photosOf(draft) : [];

  return (
    <div>
      <PageHeader
        title="Gallery & Updates"
        subtitle="Field work, events and announcements shown on the public site. Click any update to edit it."
        actions={
          <Button variant="primary" icon="plus" onClick={() => setCreateOpen(true)}>
            New update
          </Button>
        }
      />

      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative sm:max-w-xs sm:flex-1">
          <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <TextInput value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search updates" className="pl-9" />
        </div>
        <div className="flex gap-1.5 overflow-x-auto">
          {FILTERS.map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`whitespace-nowrap rounded-full border px-3 py-1.5 text-xs capitalize ${
                filter === f ? "border-teal-400/60 bg-teal-500/15 text-teal-200" : "border-white/10 text-slate-400 hover:text-white"
              }`}
            >
              {f} ({counts[f]})
            </button>
          ))}
        </div>
      </div>

      {fetching ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-64 animate-pulse rounded-2xl bg-ocean-900/60" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon="image"
          title="No updates yet"
          message="Post your first field work photos or announcement."
          action={<Button variant="primary" icon="plus" onClick={() => setCreateOpen(true)}>New update</Button>}
        />
      ) : visible.length === 0 ? (
        <EmptyState icon="search" title="Nothing matches" message="Try a different search or filter." />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map((item) => {
            const photos = photosOf(item);
            return (
              <article
                key={item.id}
                className={`group overflow-hidden rounded-2xl border bg-ocean-900/60 transition hover:border-teal-400/40 ${
                  item.is_featured ? "border-amber-400/40" : "border-white/10"
                }`}
              >
                <div className="relative">
                  <button
                    onClick={() => openEdit(item)}
                    className="relative block aspect-[4/3] w-full overflow-hidden bg-ocean-950 text-left"
                    aria-label={`Edit ${item.title}`}
                  >
                    {item.image_url ? (
                      <Image
                        src={item.image_url}
                        alt={item.title}
                        fill
                        sizes="(max-width: 640px) 100vw, (max-width: 1280px) 50vw, 33vw"
                        className="object-cover transition duration-300 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <span className="flex h-full items-center justify-center text-sm text-slate-500">No image</span>
                    )}
                    <span className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/60 to-transparent" />
                    <span className="absolute bottom-2 left-3 flex items-center gap-1.5 text-xs font-medium text-white/90">
                      <Icon name="edit" className="h-3.5 w-3.5" /> Edit
                    </span>
                  </button>

                  <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
                    {item.is_featured && (
                      <span className="rounded-full bg-amber-400 px-2.5 py-0.5 text-[11px] font-bold text-ocean-950">Featured</span>
                    )}
                    {photos.length > 1 && (
                      <span className="rounded-full bg-ocean-950/85 px-2.5 py-0.5 text-[11px] text-white">{photos.length} photos</span>
                    )}
                  </div>

                  <span
                    className={`absolute right-3 top-3 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                      item.is_published ? "bg-teal-400 text-ocean-950" : "bg-slate-800 text-slate-300"
                    }`}
                  >
                    {item.is_published ? "Published" : "Hidden"}
                  </span>
                </div>

                <div className="p-4">
                  <p className="text-[11px] uppercase tracking-wide text-teal-400">{categoryLabel(item.category)}</p>
                  <button onClick={() => openEdit(item)} className="mt-1 block w-full text-left">
                    <h3 className="line-clamp-1 font-display text-base font-semibold text-white">{item.title}</h3>
                  </button>
                  {item.description && <p className="mt-1 line-clamp-2 text-sm leading-5 text-slate-400">{item.description}</p>}

                  <div className="mt-3 flex items-center justify-between">
                    <span className="text-xs text-slate-500">
                      {new Date(item.created_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
                    </span>
                    <div className="flex gap-1">
                      <IconButton
                        icon="star"
                        label={item.is_featured ? "Remove from featured" : "Feature"}
                        onClick={() => quickToggle(item, "is_featured")}
                        className={item.is_featured ? "!text-amber-300" : ""}
                      />
                      <IconButton
                        icon={item.is_published ? "eyeOff" : "eye"}
                        label={item.is_published ? "Hide" : "Publish"}
                        onClick={() => quickToggle(item, "is_published")}
                      />
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Edit drawer */}
      <Drawer
        open={!!editId && !!draft}
        onClose={closeEdit}
        title="Edit update"
        subtitle={draft ? `Posted ${new Date(draft.created_at).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}` : undefined}
        width="max-w-3xl"
        footer={
          draft && (
            <div className="flex items-center justify-between gap-3">
              <Button variant="danger" icon="trash" onClick={() => deleteItem(draft)}>
                Delete
              </Button>
              <div className="flex gap-2">
                <Button onClick={closeEdit}>Cancel</Button>
                <Button variant="primary" loading={saving} onClick={saveDraft}>
                  Save changes
                </Button>
              </div>
            </div>
          )
        }
      >
        {draft && (
          <div className="grid gap-6 lg:grid-cols-[1fr_260px]">
            <div className="space-y-5">
              <Field label="Title">
                <TextInput value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} maxLength={200} />
              </Field>
              <Field label="Description">
                <TextArea
                  value={draft.description ?? ""}
                  onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                  placeholder="Briefly describe this activity or update"
                  maxLength={2000}
                />
              </Field>
              <Field label="Category">
                <Select value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })}>
                  {CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </Select>
              </Field>

              <div className="grid gap-3 sm:grid-cols-2">
                <Toggle checked={draft.is_published} onChange={(v) => setDraft({ ...draft, is_published: v })} label="Published" hint="Visible on the public site" />
                <Toggle checked={draft.is_featured} onChange={(v) => setDraft({ ...draft, is_featured: v })} label="Featured" hint="Shown above regular updates" />
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-sm font-medium text-slate-300">Photos ({draftPhotos.length})</span>
                  <label className="cursor-pointer text-xs text-teal-300 hover:text-teal-200">
                    {adding ? "Uploading..." : "+ Add photos"}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                      multiple
                      className="hidden"
                      disabled={adding}
                      onChange={(e) => {
                        addPhotos(e.target.files);
                        e.target.value = "";
                      }}
                    />
                  </label>
                </div>
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                  {draftPhotos.map((url, i) => (
                    <div key={url} className="group/photo relative aspect-square overflow-hidden rounded-lg border border-white/10 bg-ocean-950">
                      <Image src={url} alt="" fill sizes="120px" className="object-cover" />
                      {i === 0 && (
                        <span className="absolute left-1 top-1 rounded bg-teal-400 px-1.5 py-0.5 text-[10px] font-bold text-ocean-950">Cover</span>
                      )}
                      <div className="absolute inset-0 flex items-end justify-between gap-1 bg-black/0 p-1 opacity-100 transition group-hover/photo:bg-black/40 sm:opacity-0 sm:group-hover/photo:opacity-100">
                        {i !== 0 ? (
                          <button onClick={() => makeCover(url)} className="rounded bg-black/70 px-1.5 py-0.5 text-[10px] text-white">
                            Make cover
                          </button>
                        ) : (
                          <span />
                        )}
                        {draftPhotos.length > 1 && (
                          <button onClick={() => removePhoto(url)} aria-label="Remove photo" className="rounded bg-red-600/90 p-1 text-white">
                            <Icon name="x" className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
                <p className="mt-2 text-xs text-slate-500">Removed photos are deleted when you press Save changes.</p>
              </div>
            </div>

            <div>
              <p className="mb-2 text-sm font-medium text-slate-300">Preview</p>
              <div className="overflow-hidden rounded-2xl border border-white/10 bg-ocean-950">
                <div className="relative aspect-[4/3] bg-ocean-900">
                  {draftPhotos[0] && <Image src={draftPhotos[0]} alt="" fill sizes="260px" className="object-cover" />}
                  {draft.is_featured && (
                    <span className="absolute left-2 top-2 rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-bold text-ocean-950">Featured</span>
                  )}
                </div>
                <div className="p-3">
                  <p className="text-[10px] uppercase tracking-wide text-teal-400">{categoryLabel(draft.category)}</p>
                  <p className="mt-1 font-display text-sm font-semibold text-white">{draft.title || "Untitled"}</p>
                  {draft.description && <p className="mt-1 line-clamp-3 text-xs leading-5 text-slate-400">{draft.description}</p>}
                </div>
              </div>
              {!draft.is_published && <p className="mt-2 text-xs text-amber-300">Hidden: visitors won&apos;t see this.</p>}
            </div>
          </div>
        )}
      </Drawer>

      {/* Create drawer */}
      <Drawer
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="New update"
        subtitle="Add one or more photos under a single public update."
        footer={
          <div className="flex justify-end gap-2">
            <Button onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button variant="primary" icon="upload" loading={creating} onClick={createItem}>
              Publish update
            </Button>
          </div>
        }
      >
        <div className="space-y-5">
          <Field label="Title">
            <TextInput value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="OMSP field work at Lagos coastline" maxLength={200} />
          </Field>
          <Field label="Description">
            <TextArea value={newDescription} onChange={(e) => setNewDescription(e.target.value)} placeholder="Briefly describe this activity or update" maxLength={2000} />
          </Field>
          <Field label="Category">
            <Select value={newCategory} onChange={(e) => setNewCategory(e.target.value)}>
              {CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </Select>
          </Field>
          <Toggle checked={newFeatured} onChange={setNewFeatured} label="Featured" hint="Stays above regular updates on the public site" />
          <Field label="Photos" hint="JPG, PNG, WebP, GIF or AVIF, up to 10 MB each.">
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
              multiple
              onChange={(e) => setNewFiles(Array.from(e.target.files || []))}
              className="w-full rounded-lg border border-white/10 bg-ocean-950/70 px-3 py-2 text-sm text-slate-300 file:mr-3 file:rounded-md file:border-0 file:bg-teal-400 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-ocean-950"
            />
          </Field>
          {newFiles.length > 0 && (
            <p className="text-xs text-teal-300">
              {newFiles.length} photo{newFiles.length > 1 ? "s" : ""} selected. The first one becomes the cover.
            </p>
          )}
        </div>
      </Drawer>
    </div>
  );
}
