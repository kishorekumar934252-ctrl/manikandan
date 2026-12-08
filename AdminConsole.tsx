"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { AiAdmin, GenericCrud, ImagesAdmin, UsersAdmin, type FieldDef } from "./AdminData";

type SectionId = "overview" | "content" | "images" | "songs" | "mantras" | "saranams" | "notifications" | "users" | "ai";

const SECTIONS: { id: SectionId; label: string; icon: string; title: string }[] = [
  { id: "overview", label: "Overview", icon: "📊", title: "Website analytics" },
  { id: "content", label: "Homepage", icon: "🏠", title: "Homepage content" },
  { id: "images", label: "Images", icon: "🖼️", title: "Ayyappan images" },
  { id: "songs", label: "Songs", icon: "🎵", title: "Devotional songs" },
  { id: "mantras", label: "Mantras", icon: "🔱", title: "Daily mantras" },
  { id: "saranams", label: "108 Saranam", icon: "📿", title: "108 Saranam content" },
  { id: "notifications", label: "Notices", icon: "🔔", title: "Notifications" },
  { id: "users", label: "Users", icon: "👥", title: "User management" },
  { id: "ai", label: "AI Settings", icon: "🤖", title: "AI assistant settings" },
];

const SONG_FIELDS: FieldDef[] = [
  { key: "title", label: "Song title", required: true },
  { key: "artist", label: "Artist or source" },
  { key: "language", label: "Language", help: "For example Malayalam, Tamil or Sanskrit." },
  { key: "url", label: "Listen link", type: "url", help: "A YouTube watch link plays inside the site. Other links open in a new tab." },
  { key: "description", label: "Description", type: "textarea" },
  { key: "sortOrder", label: "Display order", type: "number" },
  { key: "active", label: "Visible on the website", type: "checkbox" },
];

const MANTRA_FIELDS: FieldDef[] = [
  { key: "title", label: "Mantra title", required: true },
  { key: "sanskrit", label: "Sanskrit / Tamil script", type: "textarea" },
  { key: "transliteration", label: "Transliteration", type: "textarea" },
  { key: "meaning", label: "Meaning", type: "textarea" },
  { key: "sortOrder", label: "Display order", type: "number" },
  { key: "active", label: "Visible on the website", type: "checkbox" },
];

const SARANAM_FIELDS: FieldDef[] = [
  { key: "number", label: "Number (1–108)", type: "number", required: true },
  { key: "text", label: "Saranam text", required: true, help: "For example: Swamiye Saranam Ayyappa" },
  { key: "tamil", label: "Tamil script (optional)" },
  { key: "meaning", label: "Meaning (optional)", type: "textarea" },
  { key: "active", label: "Visible on the website", type: "checkbox" },
];

const NOTICE_FIELDS: FieldDef[] = [
  { key: "title", label: "Title", required: true },
  { key: "body", label: "Message", type: "textarea", help: "Shown in the bell menu on every device." },
  { key: "active", label: "Show to visitors", type: "checkbox" },
];

type Analytics = {
  users: { total: number; admins: number; newWeek: number; banned: number; prayers: number };
  chats: { total: number; today: number };
  pageViews: { total: number; week: number };
  daily: { day: string; views: number }[];
  topPaths: { path: string; views: number }[];
  savedByKind: { kind: string; count: number }[];
};

type Status = { aiKeyConfigured: boolean; aiBaseUrlFromEnv: boolean; serverVoiceConfigured: boolean };

export function AdminConsole() {
  const [section, setSection] = useState<SectionId>("overview");

  useEffect(() => {
    const h = window.location.hash.replace("#", "") as SectionId;
    if (SECTIONS.some((s) => s.id === h)) setSection(h);
  }, []);

  function go(id: SectionId) {
    setSection(id);
    window.history.replaceState(null, "", `#${id}`);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const current = SECTIONS.find((s) => s.id === section) ?? SECTIONS[0];

  return (
    <div className="mx-auto grid max-w-7xl gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[230px_1fr] lg:py-10">
      <aside className="lg:sticky lg:top-24 lg:self-start">
        <div className="panel p-3">
          <div className="flex items-center justify-between gap-2 px-2 pb-3">
            <div>
              <p className="gold-text text-lg font-bold">Owner Dashboard</p>
              <p className="text-[11px] uppercase tracking-widest text-amber-100/50">Secure admin area</p>
            </div>
          </div>
          <nav aria-label="Admin sections" className="scroll-slim -mx-1 flex gap-2 overflow-x-auto px-1 pb-1 lg:flex-col lg:overflow-visible">
            {SECTIONS.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => go(s.id)}
                aria-current={section === s.id ? "page" : undefined}
                className={`flex shrink-0 items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-sm transition ${
                  section === s.id
                    ? "border-amber-400/60 bg-amber-400/15 text-amber-200"
                    : "border-transparent text-amber-100/75 hover:border-amber-500/30 hover:bg-amber-400/5"
                }`}
              >
                <span aria-hidden="true">{s.icon}</span>
                {s.label}
              </button>
            ))}
          </nav>
          <div className="mt-3 flex gap-2 px-1">
            <Link href="/" className="btn-ghost btn-sm flex-1">
              View site
            </Link>
          </div>
        </div>
      </aside>

      <main className="min-w-0 space-y-6">
        <header>
          <p className="text-xs uppercase tracking-[0.3em] text-amber-300/80">Owner dashboard</p>
          <h1 className="gold-text mt-1 text-3xl font-bold sm:text-4xl">{current.title}</h1>
          <p className="mt-2 text-sm text-amber-100/60">Changes you save here are stored in the live database and appear on every device.</p>
        </header>

        <div className="panel p-5 sm:p-6">
          {section === "overview" ? <Overview /> : null}
          {section === "content" ? <HomeEditor /> : null}
          {section === "images" ? <ImagesAdmin /> : null}
          {section === "songs" ? (
            <GenericCrud endpoint="songs" label="Song" fields={SONG_FIELDS} titleKey="title" subtitleKeys={["artist", "language", "description"]} emptyText="No songs yet. Add your first devotional song." />
          ) : null}
          {section === "mantras" ? (
            <GenericCrud endpoint="mantras" label="Mantra" fields={MANTRA_FIELDS} titleKey="title" subtitleKeys={["transliteration", "meaning"]} emptyText="No mantras yet. Add your first mantra." />
          ) : null}
          {section === "saranams" ? (
            <GenericCrud endpoint="saranams" label="Saranam" fields={SARANAM_FIELDS} titleKey="text" subtitleKeys={["meaning"]} emptyText="No saranams found." />
          ) : null}
          {section === "notifications" ? (
            <GenericCrud endpoint="notifications" label="Notice" fields={NOTICE_FIELDS} titleKey="title" subtitleKeys={["body"]} emptyText="No notices yet. Publish a notice to show it in the bell menu." />
          ) : null}
          {section === "users" ? <UsersAdmin /> : null}
          {section === "ai" ? <AiAdmin /> : null}
        </div>
      </main>
    </div>
  );
}

function Overview() {
  const [stats, setStats] = useState<Analytics | null>(null);
  const [status, setStatus] = useState<Status | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const [a, s] = await Promise.all([
        fetch("/api/admin/analytics").then((r) => r.json()),
        fetch("/api/admin/settings").then((r) => r.json()),
      ]);
      setStats(a as Analytics);
      setStatus((s as { status: Status }).status);
    } catch {
      setError("Could not load analytics. Refresh the page to try again.");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (error) return <p role="alert" className="text-rose-300">{error}</p>;
  if (!stats) return <p className="text-amber-100/60">Loading analytics…</p>;

  const favourites = stats.savedByKind.reduce((n, k) => n + k.count, 0);
  const kpis = [
    { label: "Registered devotees", value: stats.users.total, note: `${stats.users.newWeek} joined this week` },
    { label: "Page views", value: stats.pageViews.total, note: `${stats.pageViews.week} in the last 7 days` },
    { label: "Assistant messages", value: stats.chats.total, note: `${stats.chats.today} in the last 24 hours` },
    { label: "Japa counted", value: stats.users.prayers, note: "Lifetime across accounts" },
    { label: "Saved favourites", value: favourites, note: "Prayers, mantras, songs, saranams" },
    { label: "Admins / suspended", value: `${stats.users.admins} / ${stats.users.banned}`, note: "Role and access overview" },
  ];
  const max = Math.max(1, ...stats.daily.map((d) => d.views));

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        {kpis.map((k) => (
          <div key={k.label} className="panel-soft p-4">
            <p className="text-xs uppercase tracking-widest text-amber-300/75">{k.label}</p>
            <p className="gold-text mt-2 text-3xl font-bold tabular-nums">{typeof k.value === "number" ? k.value.toLocaleString("en-IN") : k.value}</p>
            <p className="mt-1 text-xs text-amber-100/55">{k.note}</p>
          </div>
        ))}
      </div>

      <section aria-labelledby="traffic-h">
        <h2 id="traffic-h" className="mb-4 text-lg font-semibold text-amber-200">Traffic, last 14 days</h2>
        {stats.daily.length === 0 ? (
          <p className="text-sm text-amber-100/60">No page views recorded yet. Visits will appear here automatically.</p>
        ) : (
          <div className="flex h-44 items-end gap-2" role="img" aria-label="Daily page views chart">
            {stats.daily.map((d) => (
              <div key={d.day} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                <span className="text-[10px] text-amber-100/60">{d.views}</span>
                <div
                  className="w-full rounded-t-md bg-gradient-to-t from-amber-800 to-amber-300"
                  style={{ height: `${Math.max(4, (d.views / max) * 100)}%` }}
                  title={`${d.day}: ${d.views} views`}
                />
                <span className="text-[10px] text-amber-100/50">{d.day.slice(5)}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="grid gap-6 md:grid-cols-2">
        <section aria-labelledby="pages-h" className="panel-soft p-5">
          <h2 id="pages-h" className="mb-3 font-semibold text-amber-200">Top pages (30 days)</h2>
          {stats.topPaths.length === 0 ? (
            <p className="text-sm text-amber-100/60">No data yet.</p>
          ) : (
            <ol className="space-y-2 text-sm">
              {stats.topPaths.map((p) => (
                <li key={p.path} className="flex items-center justify-between gap-3">
                  <span className="truncate text-amber-100/85">{p.path}</span>
                  <span className="tabular-nums text-amber-300">{p.views}</span>
                </li>
              ))}
            </ol>
          )}
        </section>
        <section aria-labelledby="status-h" className="panel-soft space-y-3 p-5">
          <h2 id="status-h" className="font-semibold text-amber-200">Service status</h2>
          <p className="text-sm text-amber-100/80">
            AI model key: <strong className={status?.aiKeyConfigured ? "text-emerald-300" : "text-rose-300"}>{status?.aiKeyConfigured ? "Configured" : "Not configured (built-in notes active)"}</strong>
          </p>
          <p className="text-sm text-amber-100/80">
            Server voice: <strong className={status?.serverVoiceConfigured ? "text-emerald-300" : "text-amber-200"}>{status?.serverVoiceConfigured ? "Configured" : "Using device voices"}</strong>
          </p>
          <button type="button" onClick={load} className="btn-ghost btn-sm">
            Refresh analytics
          </button>
        </section>
      </div>
    </div>
  );
}

type HomeForm = Record<string, string>;

const HOME_FIELDS: { key: string; label: string; multiline?: boolean; type?: "text" | "date" | "email"; help?: string }[] = [
  { key: "heroTitle", label: "Hero title" },
  { key: "heroSubtitle", label: "Hero subtitle (Tamil or English)" },
  { key: "welcomeMessage", label: "Welcome message", multiline: true },
  { key: "ctaText", label: "Start AI button text" },
  { key: "announcement", label: "Announcement banner", multiline: true, help: "Leave empty to hide the banner." },
  { key: "mantraSectionTitle", label: "Mantra section heading" },
  { key: "musicSectionTitle", label: "Music section heading" },
  { key: "sabarimalaSummary", label: "Sabarimala summary", multiline: true },
  { key: "footerText", label: "Footer disclaimer", multiline: true },
  { key: "contactEmail", label: "Contact email", type: "email", help: "Shown in the footer. Leave empty to hide." },
  { key: "mandalaStartDate", label: "Mandala vratham start date (approx.)", type: "date", help: "Vrischikam 1 for the season. The calendar is generated from this date." },
  { key: "makaraVilakkuDate", label: "Makara Sankranti / Makaravilakku date (approx.)", type: "date" },
];

function HomeEditor() {
  const [form, setForm] = useState<HomeForm | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    fetch("/api/admin/settings")
      .then((r) => r.json())
      .then((d: { home: HomeForm }) => setForm(d.home))
      .catch(() => setError("Could not load homepage content."));
  }, []);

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
        body: JSON.stringify({ key: "home", value: form }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Could not save.");
      setMessage("Homepage content published. Reload the homepage on any device to see it.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save.");
    } finally {
      setBusy(false);
    }
  }

  if (!form) return <p className="text-amber-100/60">{error || "Loading homepage content…"}</p>;

  return (
    <form onSubmit={save} className="grid gap-5 sm:grid-cols-2">
      {HOME_FIELDS.map((f) => (
        <div key={f.key} className={f.multiline ? "sm:col-span-2" : ""}>
          <label htmlFor={`home-${f.key}`} className="label-gold">
            {f.label}
          </label>
          {f.multiline ? (
            <textarea id={`home-${f.key}`} rows={3} className="input-gold" value={form[f.key] ?? ""} onChange={(e) => setForm({ ...form, [f.key]: e.target.value })} maxLength={1200} />
          ) : (
            <input id={`home-${f.key}`} type={f.type ?? "text"} className="input-gold" value={form[f.key] ?? ""} onChange={(e) => setForm({ ...form, [f.key]: e.target.value })} maxLength={f.type === "date" ? 10 : 200} />
          )}
          {f.help ? <p className="mt-1 text-xs text-amber-100/50">{f.help}</p> : null}
        </div>
      ))}
      <p className="text-xs text-amber-100/55 sm:col-span-2">Hero and Sabarimala images are set from the Images tab.</p>
      {message ? <p role="status" className="rounded-xl border border-emerald-400/40 bg-emerald-500/10 p-3 text-sm text-emerald-200 sm:col-span-2">{message}</p> : null}
      {error ? <p role="alert" className="rounded-xl border border-rose-400/40 bg-rose-500/10 p-3 text-sm text-rose-200 sm:col-span-2">{error}</p> : null}
      <div className="sm:col-span-2">
        <button type="submit" disabled={busy} className="btn-gold">
          {busy ? "Publishing…" : "Publish homepage content"}
        </button>
      </div>
    </form>
  );
}
