"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export type NavUser = { name: string; role: string } | null;

const PRIMARY = [
  { href: "/assistant", label: "AI Assistant" },
  { href: "/saranam", label: "108 Saranam" },
  { href: "/mantras", label: "Mantras" },
  { href: "/songs", label: "Songs" },
  { href: "/sabarimala", label: "Sabarimala" },
  { href: "/counter", label: "Counter" },
];

const MORE = [
  { href: "/favourites", label: "Favourite Prayers" },
  { href: "/stories", label: "Ayyappan Stories" },
  { href: "/mandala-calendar", label: "Mandala Calendar" },
  { href: "/makara-vilakku", label: "Makara Vilakku" },
];

const TABS = [
  { href: "/", label: "Home", icon: "🛕" },
  { href: "/assistant", label: "Assistant", icon: "🕉️" },
  { href: "/saranam", label: "Saranam", icon: "📿" },
  { href: "/counter", label: "Count", icon: "🔢" },
];

type Notice = { id: number; title: string; body: string; createdAt: string };
const SEEN_KEY = "ayyappan_seen_notice";

export default function Navbar({ user }: { user: NavUser }) {
  const pathname = usePathname();
  const router = useRouter();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [notices, setNotices] = useState<Notice[]>([]);
  const [seen, setSeen] = useState(0);

  useEffect(() => {
    setSeen(Number(localStorage.getItem(SEEN_KEY) || 0));
    fetch("/api/notifications")
      .then((r) => (r.ok ? r.json() : { items: [] }))
      .then((d: { items: Notice[] }) => setNotices(d.items ?? []))
      .catch(() => setNotices([]));
  }, []);

  useEffect(() => {
    setDrawerOpen(false);
    setBellOpen(false);
  }, [pathname]);

  const unread = notices.filter((n) => n.id > seen).length;

  function toggleBell() {
    const next = !bellOpen;
    setBellOpen(next);
    if (next && notices.length) {
      const max = Math.max(...notices.map((n) => n.id));
      localStorage.setItem(SEEN_KEY, String(max));
      setSeen(max);
    }
  }

  async function signOut() {
    await fetch("/api/auth/logout", { method: "POST" });
    setDrawerOpen(false);
    router.push("/");
    router.refresh();
  }

  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-amber-500/25 bg-black/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link href="/" className="flex shrink-0 items-center gap-3" aria-label="AI Ayyappan home">
            <span className="grid h-10 w-10 place-items-center rounded-full border border-amber-400/70 bg-gradient-to-b from-amber-300/20 to-black text-xl text-amber-300 shadow-[0_0_20px_rgba(212,175,55,0.35)]">
              ॐ
            </span>
            <span className="leading-tight">
              <span className="gold-text block text-lg font-bold tracking-wide">AI Ayyappan</span>
              <span className="hidden text-[10px] uppercase tracking-[0.25em] text-amber-200/60 sm:block">
                Digital Devotional Companion
              </span>
            </span>
          </Link>

          <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">
            {PRIMARY.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                aria-current={isActive(l.href) ? "page" : undefined}
                className={`rounded-full px-3 py-2 text-sm transition ${
                  isActive(l.href) ? "bg-amber-400/15 text-amber-300" : "text-amber-100/75 hover:text-amber-300"
                }`}
              >
                {l.label}
              </Link>
            ))}
            <details className="group relative">
              <summary className="cursor-pointer list-none rounded-full px-3 py-2 text-sm text-amber-100/75 transition hover:text-amber-300">
                More ▾
              </summary>
              <div className="absolute right-0 mt-2 w-60 rounded-2xl border border-amber-500/30 bg-black/95 p-2 shadow-2xl">
                {MORE.map((l) => (
                  <Link key={l.href} href={l.href} className="block rounded-xl px-3 py-2 text-sm text-amber-100/80 hover:bg-amber-400/10 hover:text-amber-300">
                    {l.label}
                  </Link>
                ))}
              </div>
            </details>
          </nav>

          <div className="flex items-center gap-2">
            <div className="relative">
              <button
                type="button"
                onClick={toggleBell}
                aria-label={`Notifications${unread ? `, ${unread} new` : ""}`}
                className="relative grid h-11 w-11 place-items-center rounded-full border border-amber-500/40 text-lg text-amber-200 transition hover:border-amber-300"
              >
                🔔
                {unread > 0 ? (
                  <span className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                    {unread}
                  </span>
                ) : null}
              </button>
              {bellOpen ? (
                <div className="absolute right-0 top-14 z-50 w-80 max-w-[90vw] rounded-2xl border border-amber-500/40 bg-black/95 p-4 shadow-2xl">
                  <p className="gold-text mb-3 text-sm font-bold uppercase tracking-widest">Announcements</p>
                  {notices.length === 0 ? (
                    <p className="text-sm text-amber-100/60">No announcements right now. Swamiye Saranam.</p>
                  ) : (
                    <ul className="scroll-slim max-h-72 space-y-3 overflow-y-auto pr-1">
                      {notices.map((n) => (
                        <li key={n.id} className="rounded-xl border border-amber-500/20 bg-amber-400/5 p-3">
                          <p className="font-semibold text-amber-200">{n.title}</p>
                          {n.body ? <p className="mt-1 text-sm text-amber-100/70">{n.body}</p> : null}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ) : null}
            </div>

            {user ? (
              <div className="hidden items-center gap-2 md:flex">
                {user.role === "admin" ? (
                  <Link href="/admin" className="btn-ghost btn-sm">
                    Admin
                  </Link>
                ) : null}
                <Link href="/profile" className="btn-ghost btn-sm">
                  👤 {user.name.split(" ")[0]}
                </Link>
              </div>
            ) : (
              <Link href="/login" className="btn-ghost btn-sm hidden md:inline-flex">
                Sign in
              </Link>
            )}

            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open menu"
              aria-expanded={drawerOpen}
              className="grid h-11 w-11 place-items-center rounded-full border border-amber-500/40 text-xl text-amber-200 lg:hidden"
            >
              ☰
            </button>
          </div>
        </div>
      </header>

      {/* Mobile / tablet slide-in menu */}
      {drawerOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Site menu">
          <button type="button" className="absolute inset-0 bg-black/70" aria-label="Close menu" onClick={() => setDrawerOpen(false)} />
          <aside className="absolute right-0 top-0 flex h-full w-[min(88vw,360px)] flex-col overflow-y-auto border-l border-amber-500/30 bg-[#070705] p-5 safe-bottom">
            <div className="mb-6 flex items-center justify-between">
              <span className="gold-text text-xl font-bold">AI Ayyappan</span>
              <button type="button" onClick={() => setDrawerOpen(false)} className="grid h-11 w-11 place-items-center rounded-full border border-amber-500/40 text-lg text-amber-200" aria-label="Close">
                ✕
              </button>
            </div>
            <nav className="flex flex-col gap-1">
              <Link href="/" className="rounded-xl px-4 py-3 text-amber-100 hover:bg-amber-400/10">
                🛕 Home
              </Link>
              {[...PRIMARY, ...MORE].map((l) => (
                <Link
                  key={l.href}
                  href={l.href}
                  className={`rounded-xl px-4 py-3 ${isActive(l.href) ? "bg-amber-400/15 text-amber-300" : "text-amber-100/85 hover:bg-amber-400/10"}`}
                >
                  {l.label}
                </Link>
              ))}
            </nav>
            <div className="mt-auto space-y-3 pt-8">
              {user ? (
                <>
                  <p className="text-sm text-amber-100/70">Signed in as {user.name}</p>
                  <Link href="/profile" className="btn-ghost w-full">
                    My profile
                  </Link>
                  {user.role === "admin" ? (
                    <Link href="/admin" className="btn-gold w-full">
                      Admin dashboard
                    </Link>
                  ) : null}
                  <button type="button" onClick={signOut} className="btn-ghost btn-danger w-full">
                    Sign out
                  </button>
                </>
              ) : (
                <>
                  <Link href="/login" className="btn-gold w-full">
                    Sign in
                  </Link>
                  <Link href="/register" className="btn-ghost w-full">
                    Create account
                  </Link>
                </>
              )}
            </div>
          </aside>
        </div>
      ) : null}

      {/* Mobile bottom tab bar (thumb-friendly) */}
      <nav aria-label="Quick navigation" className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-amber-500/30 bg-black/95 backdrop-blur-md safe-bottom md:hidden">
        {TABS.map((t) => (
          <Link
            key={t.href}
            href={t.href}
            className={`flex min-h-16 flex-col items-center justify-center gap-0.5 text-[11px] ${isActive(t.href) ? "text-amber-300" : "text-amber-100/60"}`}
          >
            <span className="text-lg leading-none">{t.icon}</span>
            {t.label}
          </Link>
        ))}
        <button type="button" onClick={() => setDrawerOpen(true)} className="flex min-h-16 flex-col items-center justify-center gap-0.5 text-[11px] text-amber-100/60">
          <span className="text-lg leading-none">☰</span>
          Menu
        </button>
      </nav>
    </>
  );
}
