"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";

export type FieldDef = {
  key: string;
  label: string;
  type?: "text" | "textarea" | "number" | "checkbox" | "url";
  required?: boolean;
  help?: string;
};

type Item = Record<string, unknown> & { id: number };
type FormValues = Record<string, string | number | boolean>;

function Notice({ kind, text, onClose }: { kind: "ok" | "err"; text: string; onClose: () => void }) {
  return (
    <div
      role={kind === "err" ? "alert" : "status"}
      className={`flex items-start justify-between gap-3 rounded-xl border p-3 text-sm ${
        kind === "err" ? "border-rose-400/40 bg-rose-500/10 text-rose-200" : "border-emerald-400/40 bg-emerald-500/10 text-emerald-200"
      }`}
    >
      <span>{text}</span>
      <button type="button" onClick={onClose} aria-label="Dismiss" className="opacity-80 hover:opacity-100">
        ✕
      </button>
    </div>
  );
}

/** Generic create / edit / publish / delete manager used for songs, mantras, saranams and notifications. */
export function GenericCrud({
  endpoint,
  label,
  fields,
  titleKey,
  subtitleKeys = [],
  emptyText,
}: {
  endpoint: string;
  label: string;
  fields: FieldDef[];
  titleKey: string;
  subtitleKeys?: string[];
  emptyText: string;
}) {
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Item | "new" | null>(null);
  const [form, setForm] = useState<FormValues>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/${endpoint}`);
      const data = (await res.json()) as { items?: Item[]; error?: string };
      if (!res.ok) throw new Error(data.error || "Could not load items.");
      setItems(data.items ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load items.");
    } finally {
      setLoading(false);
    }
  }, [endpoint]);

  useEffect(() => {
    void load();
  }, [load]);

  function setField(key: string, value: string | number | boolean) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function startNew() {
    const init: FormValues = {};
    for (const f of fields) init[f.key] = f.type === "checkbox" ? true : f.type === "number" ? 0 : "";
    setForm(init);
    setEditing("new");
    setError("");
    setMessage("");
  }

  function startEdit(item: Item) {
    const init: FormValues = {};
    for (const f of fields) {
      const v = item[f.key];
      init[f.key] = f.type === "checkbox" ? Boolean(v) : f.type === "number" ? Number(v ?? 0) : String(v ?? "");
    }
    setForm(init);
    setEditing(item);
    setError("");
    setMessage("");
  }

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const payload: Record<string, unknown> = {};
    for (const f of fields) {
      const v = form[f.key];
      if (f.type === "number") payload[f.key] = Number(v) || 0;
      else if (f.type === "checkbox") payload[f.key] = Boolean(v);
      else payload[f.key] = String(v ?? "").trim();
    }
    const isNew = editing === "new";
    try {
      const res = await fetch(isNew ? `/api/admin/${endpoint}` : `/api/admin/${endpoint}?id=${(editing as Item).id}`, {
        method: isNew ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Save failed.");
      setEditing(null);
      setMessage(isNew ? `${label} added and published.` : `${label} updated.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed.");
    } finally {
      setBusy(false);
    }
  }

  async function toggleActive(item: Item) {
    const res = await fetch(`/api/admin/${endpoint}?id=${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active: !item.active }),
    });
    if (res.ok) await load();
    else setError("Could not change visibility.");
  }

  async function remove(item: Item) {
    if (!window.confirm(`Delete "${String(item[titleKey] ?? label)}"? This cannot be undone.`)) return;
    const res = await fetch(`/api/admin/${endpoint}?id=${item.id}`, { method: "DELETE" });
    if (res.ok) {
      setMessage(`${label} deleted.`);
      await load();
    } else setError("Could not delete this item.");
  }

  const sorted = useMemo(() => items, [items]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-amber-100/65">
          {items.length} {label.toLowerCase()}
          {items.length === 1 ? "" : "s"} · changes appear on the website immediately.
        </p>
        <button type="button" onClick={startNew} className="btn-gold btn-sm">
          + Add {label.toLowerCase()}
        </button>
      </div>

      {message ? <Notice kind="ok" text={message} onClose={() => setMessage("")} /> : null}
      {error && editing === null ? <Notice kind="err" text={error} onClose={() => setError("")} /> : null}

      {editing !== null ? (
        <form onSubmit={save} className="panel space-y-4 p-5 sm:p-6" aria-label={`${editing === "new" ? "Add" : "Edit"} ${label}`}>
          <h3 className="text-lg font-bold text-amber-200">{editing === "new" ? `New ${label.toLowerCase()}` : `Edit ${label.toLowerCase()}`}</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            {fields.map((f) => {
              const id = `${endpoint}-${f.key}`;
              if (f.type === "checkbox") {
                return (
                  <label key={f.key} className="flex items-center gap-3 rounded-xl border border-amber-500/25 p-3 sm:col-span-2">
                    <input type="checkbox" checked={Boolean(form[f.key])} onChange={(e) => setField(f.key, e.target.checked)} className="h-5 w-5 accent-amber-400" />
                    <span className="text-amber-100">{f.label}</span>
                  </label>
                );
              }
              const wide = f.type === "textarea" || f.type === "url";
              return (
                <div key={f.key} className={wide ? "sm:col-span-2" : ""}>
                  <label htmlFor={id} className="label-gold">
                    {f.label}
                    {f.required ? " *" : ""}
                  </label>
                  {f.type === "textarea" ? (
                    <textarea id={id} rows={3} className="input-gold" value={String(form[f.key] ?? "")} onChange={(e) => setField(f.key, e.target.value)} />
                  ) : (
                    <input
                      id={id}
                      type={f.type === "number" ? "number" : f.type === "url" ? "url" : "text"}
                      inputMode={f.type === "number" ? "numeric" : undefined}
                      className="input-gold"
                      value={String(form[f.key] ?? "")}
                      onChange={(e) => setField(f.key, e.target.value)}
                      required={f.required}
                      min={f.type === "number" ? (f.key === "number" ? 1 : undefined) : undefined}
                      max={f.type === "number" && f.key === "number" ? 108 : undefined}
                    />
                  )}
                  {f.help ? <p className="mt-1 text-xs text-amber-100/50">{f.help}</p> : null}
                </div>
              );
            })}
          </div>
          {error ? <Notice kind="err" text={error} onClose={() => setError("")} /> : null}
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={busy} className="btn-gold btn-sm">
              {busy ? "Saving…" : "Save"}
            </button>
            <button type="button" onClick={() => setEditing(null)} className="btn-ghost btn-sm">
              Cancel
            </button>
          </div>
        </form>
      ) : null}

      {loading ? <p className="text-amber-100/60">Loading…</p> : null}
      {!loading && sorted.length === 0 ? <p className="panel-soft p-6 text-center text-amber-100/60">{emptyText}</p> : null}

      <ul className="grid gap-4 md:grid-cols-2">
        {sorted.map((item) => (
          <li key={item.id} className="panel-soft flex flex-col gap-3 p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="break-words font-semibold text-amber-100">{String(item[titleKey] ?? "")}</p>
                {subtitleKeys.map((k) =>
                  item[k] ? (
                    <p key={k} className="mt-1 line-clamp-2 text-xs text-amber-100/60">
                      {String(item[k])}
                    </p>
                  ) : null,
                )}
              </div>
              {"active" in item ? (
                <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] ${item.active ? "bg-emerald-500/15 text-emerald-300" : "bg-zinc-600/30 text-zinc-300"}`}>
                  {item.active ? "Live" : "Hidden"}
                </span>
              ) : null}
            </div>
            <div className="mt-auto flex flex-wrap gap-2">
              <button type="button" onClick={() => startEdit(item)} className="btn-ghost btn-sm">
                Edit
              </button>
              {"active" in item ? (
                <button type="button" onClick={() => toggleActive(item)} className="btn-ghost btn-sm">
                  {item.active ? "Hide" : "Publish"}
                </button>
              ) : null}
              <button type="button" onClick={() => remove(item)} className="btn-ghost btn-sm btn-danger">
                Delete
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ---------------------------------------------------------------------------
 * Images: upload, preview, and assign to the homepage hero / Sabarimala slots
 * ------------------------------------------------------------------------- */

type ImageItem = { id: number; name: string; category: string; mime: string; url: string; createdAt: string };

export function ImagesAdmin() {
  const [items, setItems] = useState<ImageItem[]>([]);
  const [home, setHome] = useState<{ heroImageUrl?: string; sabarimalaImageUrl?: string }>({});
  const [name, setName] = useState("");
  const [category, setCategory] = useState("hero");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    try {
      const [a, b] = await Promise.all([fetch("/api/admin/images").then((r) => r.json()), fetch("/api/admin/settings").then((r) => r.json())]);
      setItems((a as { items?: ImageItem[] }).items ?? []);
      setHome((b as { home?: { heroImageUrl?: string; sabarimalaImageUrl?: string } }).home ?? {});
    } catch {
      setError("Could not load images.");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function upload(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setMessage("");
    const file = fileRef.current?.files?.[0];
    if (!file) {
      setError("Choose an image from your phone or PC first.");
      return;
    }
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Only JPEG, PNG or WEBP images can be uploaded.");
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setError("This image is larger than 4 MB. Please choose a smaller photo.");
      return;
    }
    const fd = new FormData();
    fd.append("file", file);
    fd.append("name", name.trim() || file.name);
    fd.append("category", category);
    setBusy(true);
    try {
      const res = await fetch("/api/admin/images", { method: "POST", body: fd });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Upload failed.");
      setMessage("Image uploaded. Tap “Use on homepage” to show it on the website.");
      setName("");
      if (fileRef.current) fileRef.current.value = "";
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setBusy(false);
    }
  }

  async function useAs(id: number, slot: "heroImageUrl" | "sabarimalaImageUrl") {
    const res = await fetch(`/api/admin/images?id=${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ useAs: slot }),
    });
    if (res.ok) {
      setMessage(slot === "heroImageUrl" ? "Homepage hero image updated." : "Sabarimala image updated.");
      await load();
    } else setError("Could not update the homepage.");
  }

  async function remove(item: ImageItem) {
    if (!window.confirm(`Delete image "${item.name}"?`)) return;
    const res = await fetch(`/api/admin/images?id=${item.id}`, { method: "DELETE" });
    if (res.ok) await load();
    else setError("Could not delete the image.");
  }

  return (
    <div className="space-y-6">
      <form onSubmit={upload} className="panel grid gap-4 p-5 sm:grid-cols-[1fr_1fr_auto] sm:items-end sm:p-6">
        <div className="sm:col-span-1">
          <label htmlFor="img-file" className="label-gold">
            Image file (JPEG, PNG or WEBP, max 4 MB)
          </label>
          <input id="img-file" ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="input-gold file:mr-3 file:rounded-full file:border-0 file:bg-amber-400/20 file:px-3 file:py-1 file:text-amber-200" />
        </div>
        <div>
          <label htmlFor="img-name" className="label-gold">
            Name
          </label>
          <input id="img-name" value={name} onChange={(e) => setName(e.target.value)} className="input-gold" maxLength={120} placeholder="e.g. Ayyappan golden crown" />
        </div>
        <div className="flex gap-2">
          <select aria-label="Category" value={category} onChange={(e) => setCategory(e.target.value)} className="input-gold">
            <option value="hero">Hero</option>
            <option value="sabarimala">Sabarimala</option>
            <option value="gallery">Gallery</option>
          </select>
          <button type="submit" disabled={busy} className="btn-gold btn-sm whitespace-nowrap">
            {busy ? "Uploading…" : "Upload"}
          </button>
        </div>
        <p className="text-xs text-amber-100/50 sm:col-span-3">
          Hero images work best in landscape (1600 × 900 or larger). Upload from your phone camera roll or PC. Images are stored
          securely in the database, so every device sees them.
        </p>
      </form>

      {message ? <Notice kind="ok" text={message} onClose={() => setMessage("")} /> : null}
      {error ? <Notice kind="err" text={error} onClose={() => setError("")} /> : null}

      <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {items.map((img) => (
          <li key={img.id} className="panel-soft overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={img.url} alt={img.name} loading="lazy" className="aspect-video w-full object-cover" />
            <div className="space-y-3 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="truncate font-semibold text-amber-100">{img.name}</p>
                <div className="flex gap-1">
                  {home.heroImageUrl === img.url ? <span className="rounded-full bg-amber-400/20 px-2 py-0.5 text-[11px] text-amber-200">Hero</span> : null}
                  {home.sabarimalaImageUrl === img.url ? <span className="rounded-full bg-amber-400/20 px-2 py-0.5 text-[11px] text-amber-200">Sabarimala</span> : null}
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => useAs(img.id, "heroImageUrl")} className="btn-ghost btn-sm">
                  Use as hero
                </button>
                <button type="button" onClick={() => useAs(img.id, "sabarimalaImageUrl")} className="btn-ghost btn-sm">
                  Use for Sabarimala
                </button>
                <button type="button" onClick={() => remove(img)} className="btn-ghost btn-sm btn-danger">
                  Delete
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>
      {items.length === 0 ? <p className="text-amber-100/60">No uploaded images yet. The built-in artwork is used until you upload one.</p> : null}
    </div>
  );
}

/* ---------------------------------------------------------------------------
 * Users: role management, suspension, removal
 * ------------------------------------------------------------------------- */

type UserItem = {
  id: number;
  name: string;
  email: string;
  role: string;
  banned: boolean;
  language: string;
  prayerCount: number;
  createdAt: string;
  lastLoginAt: string | null;
};

export function UsersAdmin() {
  const [items, setItems] = useState<UserItem[]>([]);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/users");
      const data = (await res.json()) as { items?: UserItem[]; error?: string };
      if (!res.ok) throw new Error(data.error || "Could not load users.");
      setItems(data.items ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load users.");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function patch(id: number, body: Record<string, unknown>, ok: string) {
    setError("");
    const res = await fetch(`/api/admin/users?id=${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) setError(data.error || "Could not update the user.");
    else {
      setMessage(ok);
      await load();
    }
  }

  async function remove(u: UserItem) {
    if (!window.confirm(`Permanently delete ${u.email} and all of their saved data?`)) return;
    const res = await fetch(`/api/admin/users?id=${u.id}`, { method: "DELETE" });
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) setError(data.error || "Could not delete the user.");
    else {
      setMessage("User deleted.");
      await load();
    }
  }

  const filtered = items.filter((u) => {
    const q = query.trim().toLowerCase();
    return !q || u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q);
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name or email…" aria-label="Search users" className="input-gold sm:max-w-sm" />
        <p className="text-sm text-amber-100/60">
          {filtered.length} of {items.length} accounts
        </p>
      </div>
      {message ? <Notice kind="ok" text={message} onClose={() => setMessage("")} /> : null}
      {error ? <Notice kind="err" text={error} onClose={() => setError("")} /> : null}

      <ul className="grid gap-4 md:grid-cols-2">
        {filtered.map((u) => (
          <li key={u.id} className="panel-soft space-y-3 p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-semibold text-amber-100">{u.name}</p>
                <p className="break-all text-xs text-amber-100/60">{u.email}</p>
              </div>
              <div className="flex gap-1">
                {u.role === "admin" ? <span className="rounded-full bg-amber-400/20 px-2 py-0.5 text-[11px] text-amber-200">Admin</span> : null}
                {u.banned ? <span className="rounded-full bg-rose-500/20 px-2 py-0.5 text-[11px] text-rose-200">Suspended</span> : null}
              </div>
            </div>
            <p className="text-xs text-amber-100/55">
              Joined {new Date(u.createdAt).toLocaleDateString("en-IN")} · Last login{" "}
              {u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleDateString("en-IN") : "never"} · Japa {u.prayerCount.toLocaleString("en-IN")} · {u.language}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <label className="sr-only" htmlFor={`role-${u.id}`}>
                Role for {u.name}
              </label>
              <select id={`role-${u.id}`} value={u.role} onChange={(e) => patch(u.id, { role: e.target.value }, "Role updated.")} className="input-gold !w-auto min-h-9 py-1 text-sm">
                <option value="user">Devotee (user)</option>
                <option value="admin">Administrator</option>
              </select>
              <button type="button" onClick={() => patch(u.id, { banned: !u.banned }, u.banned ? "Access restored." : "Account suspended.")} className="btn-ghost btn-sm">
                {u.banned ? "Restore access" : "Suspend"}
              </button>
              {u.role !== "admin" ? (
                <button type="button" onClick={() => remove(u)} className="btn-ghost btn-sm btn-danger">
                  Delete
                </button>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ---------------------------------------------------------------------------
 * AI settings: model, prompt and behaviour (API keys stay in server env vars)
 * ------------------------------------------------------------------------- */

type AiForm = {
  enabled: boolean;
  baseUrl: string;
  model: string;
  temperature: number;
  maxTokens: number;
  systemPrompt: string;
  welcomeMessage: string;
  allowGuests: boolean;
  voiceEnabled: boolean;
};

type Status = { aiKeyConfigured: boolean; aiBaseUrlFromEnv: boolean; serverVoiceConfigured: boolean };

export function AiAdmin() {
  const [form, setForm] = useState<AiForm | null>(null);
  const [status, setStatus] = useState<Status | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    fetch("/api/admin/settings")
      .then((r) => r.json())
      .then((d: { ai: AiForm; status: Status }) => {
        setForm(d.ai);
        setStatus(d.status);
      })
      .catch(() => setError("Could not load AI settings."));
  }, []);

  function set<K extends keyof AiForm>(key: K, value: AiForm[K]) {
    setForm((prev) => (prev ? { ...prev, [key]: value } : prev));
  }

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!form) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const res = await fetch("/api/admin/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: "ai", value: form }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Could not save AI settings.");
      setMessage("AI settings saved. New conversations use them immediately.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save AI settings.");
    } finally {
      setBusy(false);
    }
  }

  if (!form) return <p className="text-amber-100/60">{error || "Loading AI settings…"}</p>;

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_0.8fr]">
      <form onSubmit={save} className="panel space-y-5 p-5 sm:p-6">
        <label className="flex items-center justify-between gap-3 rounded-xl border border-amber-500/25 p-3">
          <span className="font-semibold text-amber-100">AI assistant enabled</span>
          <input type="checkbox" checked={form.enabled} onChange={(e) => set("enabled", e.target.checked)} className="h-5 w-5 accent-amber-400" />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="ai-base" className="label-gold">API base URL (OpenAI-compatible)</label>
            <input id="ai-base" type="url" value={form.baseUrl} onChange={(e) => set("baseUrl", e.target.value)} className="input-gold" maxLength={300} />
          </div>
          <div>
            <label htmlFor="ai-model" className="label-gold">Model</label>
            <input id="ai-model" value={form.model} onChange={(e) => set("model", e.target.value)} className="input-gold" maxLength={120} required />
          </div>
          <div>
            <label htmlFor="ai-temp" className="label-gold">Creativity (0 – 1.5)</label>
            <input id="ai-temp" type="number" step="0.1" min={0} max={1.5} value={form.temperature} onChange={(e) => set("temperature", Number(e.target.value))} className="input-gold" />
          </div>
          <div>
            <label htmlFor="ai-max" className="label-gold">Max reply length (tokens)</label>
            <input id="ai-max" type="number" step="50" min={64} max={4000} value={form.maxTokens} onChange={(e) => set("maxTokens", Number(e.target.value))} className="input-gold" />
          </div>
        </div>
        <div>
          <label htmlFor="ai-prompt" className="label-gold">System prompt (persona and rules)</label>
          <textarea id="ai-prompt" rows={10} value={form.systemPrompt} onChange={(e) => set("systemPrompt", e.target.value)} className="input-gold" maxLength={6000} />
        </div>
        <div>
          <label htmlFor="ai-welcome" className="label-gold">Welcome message</label>
          <textarea id="ai-welcome" rows={3} value={form.welcomeMessage} onChange={(e) => set("welcomeMessage", e.target.value)} className="input-gold" maxLength={500} />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex items-center justify-between gap-3 rounded-xl border border-amber-500/25 p-3">
            <span className="text-sm text-amber-100">Allow guests (no sign-in)</span>
            <input type="checkbox" checked={form.allowGuests} onChange={(e) => set("allowGuests", e.target.checked)} className="h-5 w-5 accent-amber-400" />
          </label>
          <label className="flex items-center justify-between gap-3 rounded-xl border border-amber-500/25 p-3">
            <span className="text-sm text-amber-100">Voice replies enabled</span>
            <input type="checkbox" checked={form.voiceEnabled} onChange={(e) => set("voiceEnabled", e.target.checked)} className="h-5 w-5 accent-amber-400" />
          </label>
        </div>
        {message ? <Notice kind="ok" text={message} onClose={() => setMessage("")} /> : null}
        {error ? <Notice kind="err" text={error} onClose={() => setError("")} /> : null}
        <button type="submit" disabled={busy} className="btn-gold">
          {busy ? "Saving…" : "Save AI settings"}
        </button>
      </form>

      <div className="space-y-5">
        <div className="panel-soft space-y-3 p-5">
          <h3 className="text-lg font-semibold text-amber-200">Connection status</h3>
          <StatusRow label="AI API key (server env)" ok={Boolean(status?.aiKeyConfigured)} />
          <StatusRow label="Custom AI base URL (server env)" ok={Boolean(status?.aiBaseUrlFromEnv)} optional />
          <StatusRow label="Server voice (OpenAI TTS)" ok={Boolean(status?.serverVoiceConfigured)} optional />
          <p className="text-xs text-amber-100/55">
            Keys are never shown in the dashboard or sent to the browser. They are read only from server environment variables.
          </p>
        </div>
        <div className="panel-soft space-y-3 p-5 text-sm leading-relaxed text-amber-100/80">
          <h3 className="text-lg font-semibold text-amber-200">Setup guide</h3>
          <p>
            <strong className="text-amber-100">Free option:</strong> create a key at Groq (console.groq.com) and set{" "}
            <code className="text-amber-300">AI_API_KEY</code>, <code className="text-amber-300">AI_BASE_URL=https://api.groq.com/openai/v1</code> and{" "}
            <code className="text-amber-300">AI_MODEL=llama-3.3-70b-versatile</code>.
          </p>
          <p>
            <strong className="text-amber-100">OpenAI:</strong> set <code className="text-amber-300">OPENAI_API_KEY</code>. The default base URL and model
            above are used. Optional server voice also uses this key.
          </p>
          <p>
            <strong className="text-amber-100">Local / offline:</strong> run Ollama and set{" "}
            <code className="text-amber-300">AI_BASE_URL=http://localhost:11434/v1</code>.
          </p>
          <p>Without any key the assistant still answers from built-in notes, and voice uses the free browser voices.</p>
        </div>
      </div>
    </div>
  );
}

function StatusRow({ label, ok, optional = false }: { label: string; ok: boolean; optional?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3 text-sm">
      <span className="text-amber-100/80">{label}</span>
      <span
        className={`rounded-full px-2.5 py-0.5 text-xs ${
          ok ? "bg-emerald-500/15 text-emerald-300" : optional ? "bg-zinc-600/30 text-zinc-300" : "bg-rose-500/15 text-rose-300"
        }`}
      >
        {ok ? "Configured" : optional ? "Not set" : "Missing"}
      </span>
    </div>
  );
}
