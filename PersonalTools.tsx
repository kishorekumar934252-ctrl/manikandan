"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { SpeakButton } from "./ClientBits";

const TARGETS = [27, 54, 108, 1008];

/** Japa counter. Taps are batched and synced to the account (when signed in). */
export function CounterTool({
  loggedIn,
  initialTotal,
  names,
}: {
  loggedIn: boolean;
  initialTotal: number;
  names: string[];
}) {
  const [target, setTarget] = useState(108);
  const [session, setSession] = useState(0);
  const [total, setTotal] = useState(initialTotal);
  const [message, setMessage] = useState("");
  const [syncState, setSyncState] = useState<"idle" | "syncing" | "synced" | "error">("idle");
  const sessionRef = useRef(0);
  const pendingRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const saved = Number(localStorage.getItem("ayyappan_counter_session") || 0);
    const savedTarget = Number(localStorage.getItem("ayyappan_counter_target") || 108);
    const safe = Number.isFinite(saved) && saved >= 0 ? saved : 0;
    sessionRef.current = safe;
    setSession(safe);
    setTarget(TARGETS.includes(savedTarget) ? savedTarget : 108);
  }, []);

  const flush = useCallback(async () => {
    if (!loggedIn) return;
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    const n = Math.min(108, pendingRef.current);
    if (n <= 0) return;
    pendingRef.current -= n;
    setSyncState("syncing");
    let ok = false;
    try {
      const res = await fetch("/api/counter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ increment: n }),
        keepalive: true,
      });
      if (!res.ok) throw new Error("sync failed");
      const data = (await res.json()) as { prayerCount: number };
      setTotal(data.prayerCount);
      ok = true;
      setSyncState("synced");
    } catch {
      pendingRef.current += n;
      setSyncState("error");
    }
    if (ok && pendingRef.current > 0) void flush();
  }, [loggedIn]);

  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === "hidden") void flush();
    };
    document.addEventListener("visibilitychange", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      void flush();
    };
  }, [flush]);

  useEffect(() => {
    localStorage.setItem("ayyappan_counter_session", String(session));
  }, [session]);

  useEffect(() => {
    localStorage.setItem("ayyappan_counter_target", String(target));
  }, [target]);

  function tap() {
    const next = sessionRef.current + 1;
    sessionRef.current = next;
    setSession(next);
    if (next % target === 0) {
      if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate?.([120, 80, 120]);
      setMessage(`🙏 ${next} completed. Swamiye Saranam Ayyappa!`);
    } else {
      setMessage("");
    }
    if (loggedIn) {
      setTotal((t) => t + 1);
      pendingRef.current += 1;
      if (pendingRef.current >= 10) {
        void flush();
      } else {
        if (timerRef.current) clearTimeout(timerRef.current);
        timerRef.current = setTimeout(() => void flush(), 2000);
      }
    }
  }

  function reset() {
    if (!window.confirm("Reset the current session count? Your lifetime total is kept.")) return;
    sessionRef.current = 0;
    setSession(0);
    setMessage("");
  }

  const progress = target > 0 ? (session % target) / target : 0;
  const circumference = 2 * Math.PI * 92;
  const currentName = names.length ? names[session % names.length] : "Swamiye Saranam Ayyappa";
  const nextName = names.length ? names[(session + 1) % names.length] : "";

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_0.9fr]">
      <div className="panel flex flex-col items-center gap-6 p-6 sm:p-10">
        <div className="flex flex-wrap justify-center gap-2" role="group" aria-label="Mala target">
          {TARGETS.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTarget(t)}
              aria-pressed={target === t}
              className={`btn-ghost btn-sm ${target === t ? "border-amber-300 bg-amber-400/20 text-amber-100" : ""}`}
            >
              {t}
            </button>
          ))}
        </div>

        <div className="relative grid h-72 w-72 place-items-center sm:h-80 sm:w-80">
          <svg viewBox="0 0 200 200" className="absolute inset-0 h-full w-full -rotate-90" aria-hidden="true">
            <circle cx="100" cy="100" r="92" fill="none" stroke="rgba(212,175,55,0.15)" strokeWidth="6" />
            <circle
              cx="100"
              cy="100"
              r="92"
              fill="none"
              stroke="url(#ring)"
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={circumference * (1 - progress)}
              style={{ transition: "stroke-dashoffset 0.35s ease" }}
            />
            <defs>
              <linearGradient id="ring" x1="0" x2="1" y1="0" y2="1">
                <stop offset="0" stopColor="#fff1b8" />
                <stop offset="1" stopColor="#9a7412" />
              </linearGradient>
            </defs>
          </svg>
          <button
            type="button"
            onClick={tap}
            aria-label={`Count one japa. Current count ${session}`}
            className="grid h-56 w-56 place-items-center rounded-full border border-amber-200/60 bg-[radial-gradient(circle_at_30%_25%,#fff3c4,#d4af37_45%,#7a5a0c)] text-[#1a1203] shadow-[0_0_60px_-5px_rgba(212,175,55,0.7)] transition active:scale-95 sm:h-64 sm:w-64"
          >
            <span className="flex flex-col items-center">
              <span className="text-6xl font-extrabold tabular-nums sm:text-7xl">{session}</span>
              <span className="mt-1 text-xs font-bold uppercase tracking-[0.3em]">Tap · Japa</span>
            </span>
          </button>
        </div>

        <p aria-live="polite" className="min-h-[1.5rem] text-center text-amber-200">
          {message}
        </p>

        <div className="flex w-full max-w-md flex-wrap justify-center gap-3">
          <button type="button" onClick={reset} className="btn-ghost btn-sm btn-danger">
            Reset session
          </button>
          {names.length ? <SpeakButton text={currentName} lang="english" rate={0.85} label="Speak saranam" /> : null}
        </div>
      </div>

      <div className="space-y-5">
        <div className="panel-soft p-5">
          <p className="text-xs uppercase tracking-widest text-amber-300/80">Current calling</p>
          <p className="mt-2 text-xl font-semibold text-amber-100">{currentName}</p>
          {nextName ? <p className="mt-3 text-sm text-amber-100/60">Next: {nextName}</p> : null}
          <p className="mt-3 text-xs text-amber-100/55">Mala progress: {session % target} / {target}</p>
        </div>

        <div className="panel-soft p-5">
          <p className="text-xs uppercase tracking-widest text-amber-300/80">Lifetime total</p>
          {loggedIn ? (
            <>
              <p className="gold-text mt-2 text-4xl font-bold tabular-nums">{total.toLocaleString("en-IN")}</p>
              <p className="mt-2 text-xs text-amber-100/60" aria-live="polite">
                {syncState === "syncing"
                  ? "Syncing to your account…"
                  : syncState === "error"
                    ? "Offline. Your taps will sync when you reconnect."
                    : "Synced to your account across devices."}
              </p>
            </>
          ) : (
            <>
              <p className="mt-2 text-sm text-amber-100/75">
                Sign in to keep your lifetime total and sync it across your phone and PC.
              </p>
              <Link href="/login?next=/counter" className="btn-gold btn-sm mt-4">
                Sign in to sync
              </Link>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

type Fav = { id: number; kind: string; refId: string; title: string; body: string; createdAt: string };

const FILTERS = [
  { key: "all", label: "All" },
  { key: "prayer", label: "My prayers" },
  { key: "mantra", label: "Mantras" },
  { key: "song", label: "Songs" },
  { key: "saranam", label: "Saranams" },
];

/** Favourites and personal prayers stored per account in PostgreSQL. */
export function FavouritesTool({ loggedIn }: { loggedIn: boolean }) {
  const [items, setItems] = useState<Fav[]>([]);
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(loggedIn);
  const [error, setError] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!loggedIn) return;
    fetch("/api/favorites")
      .then((r) => r.json())
      .then((d: { items: Fav[] }) => setItems(d.items ?? []))
      .catch(() => setError("Could not load your favourites. Check your connection and refresh."))
      .finally(() => setLoading(false));
  }, [loggedIn]);

  async function addPrayer(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError("Give your prayer a title.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/favorites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "prayer", title: cleanTitle, body: body.trim() }),
      });
      const data = (await res.json()) as { item?: Fav; error?: string };
      if (!res.ok || !data.item) throw new Error(data.error || "Could not save the prayer.");
      setItems((prev) => [data.item as Fav, ...prev]);
      setTitle("");
      setBody("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the prayer.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: number) {
    if (!window.confirm("Remove this from your favourites?")) return;
    const res = await fetch(`/api/favorites?id=${id}`, { method: "DELETE" });
    if (res.ok) setItems((prev) => prev.filter((i) => i.id !== id));
    else setError("Could not remove this item.");
  }

  if (!loggedIn) {
    return (
      <div className="panel mx-auto max-w-2xl p-8 text-center">
        <p className="text-xl text-amber-200">Sign in to keep your favourite prayers</p>
        <p className="mt-3 text-amber-100/70">Your saved prayers stay private to your account and sync to every device.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link href="/login?next=/favourites" className="btn-gold">
            Sign in
          </Link>
          <Link href="/register" className="btn-ghost">
            Create account
          </Link>
        </div>
      </div>
    );
  }

  const visible = filter === "all" ? items : items.filter((i) => i.kind === filter);

  return (
    <div className="grid gap-8 lg:grid-cols-[0.9fr_1.1fr]">
      <form onSubmit={addPrayer} className="panel h-fit space-y-4 p-6">
        <h2 className="text-xl font-bold text-amber-200">Write a personal prayer</h2>
        <div>
          <label htmlFor="prayer-title" className="label-gold">
            Title
          </label>
          <input
            id="prayer-title"
            value={title}
            maxLength={200}
            onChange={(e) => setTitle(e.target.value)}
            className="input-gold"
            placeholder="e.g. Prayer before the Mandala season"
            required
          />
        </div>
        <div>
          <label htmlFor="prayer-body" className="label-gold">
            Prayer
          </label>
          <textarea
            id="prayer-body"
            value={body}
            maxLength={3000}
            onChange={(e) => setBody(e.target.value)}
            rows={6}
            className="input-gold"
            placeholder="Write your prayer in Tamil, English or Tanglish"
          />
        </div>
        {error ? (
          <p role="alert" className="rounded-xl border border-rose-400/40 bg-rose-500/10 px-4 py-2 text-sm text-rose-200">
            {error}
          </p>
        ) : null}
        <button type="submit" disabled={busy} className="btn-gold w-full">
          {busy ? "Saving…" : "Save prayer"}
        </button>
      </form>

      <div className="space-y-4">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter favourites">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              role="tab"
              aria-selected={filter === f.key}
              onClick={() => setFilter(f.key)}
              className={`btn-ghost btn-sm ${filter === f.key ? "border-amber-300 bg-amber-400/20" : ""}`}
            >
              {f.label}
            </button>
          ))}
        </div>
        {loading ? <p className="text-amber-100/60">Loading your favourites…</p> : null}
        {!loading && visible.length === 0 ? (
          <p className="panel-soft p-6 text-center text-amber-100/65">
            Nothing saved here yet. Use the “Save” buttons on mantras, songs and saranams, or write your own prayer.
          </p>
        ) : null}
        <ul className="space-y-3">
          {visible.map((i) => (
            <li key={i.id} className="panel-soft p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <span className="rounded-full border border-amber-400/40 px-2 py-0.5 text-[11px] uppercase tracking-widest text-amber-300">
                    {i.kind}
                  </span>
                  <p className="mt-2 font-semibold text-amber-100">{i.title}</p>
                  {i.body ? <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-amber-100/75">{i.body}</p> : null}
                  <p className="mt-2 text-xs text-amber-100/45">{new Date(i.createdAt).toLocaleDateString("en-IN")}</p>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <SpeakButton text={`${i.title}. ${i.body}`} lang="english" rate={0.9} />
                <button type="button" onClick={() => remove(i.id)} className="btn-ghost btn-sm btn-danger">
                  Remove
                </button>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
