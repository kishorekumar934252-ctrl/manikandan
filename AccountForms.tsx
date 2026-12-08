"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

export function AuthForm({ mode, next }: { mode: "login" | "register"; next?: string }) {
  const router = useRouter();
  const isLogin = mode === "login";
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const res = await fetch(isLogin ? "/api/auth/login" : "/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(isLogin ? { email, password } : { name, email, password }),
      });
      const data = (await res.json().catch(() => ({}))) as { user?: { role: string }; error?: string };
      if (!res.ok || !data.user) throw new Error(data.error || "Something went wrong. Please try again.");
      const destination = next ?? (data.user.role === "admin" ? "/admin" : "/profile");
      router.replace(destination);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="temple-glow flex min-h-[calc(100svh-4rem)] items-center justify-center px-5 py-12">
      <div className="panel fade-up w-full max-w-md p-6 sm:p-8">
        <p className="text-center text-xs uppercase tracking-[0.3em] text-amber-300/80">Swamiye Saranam Ayyappa</p>
        <h1 className="gold-text mt-3 text-center text-3xl font-bold">{isLogin ? "Sign in" : "Create your account"}</h1>
        <p className="mt-2 text-center text-sm text-amber-100/65">
          {isLogin
            ? "Sync your prayers, favourites, chat history and preferences."
            : "Save prayers, favourites and chat history across all your devices."}
        </p>

        <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
          {!isLogin ? (
            <div>
              <label htmlFor="name" className="label-gold">
                Full name
              </label>
              <input
                id="name"
                name="name"
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="input-gold"
                minLength={2}
                maxLength={60}
                required
              />
            </div>
          ) : null}
          <div>
            <label htmlFor="email" className="label-gold">
              Email
            </label>
            <input
              id="email"
              name="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              autoCapitalize="none"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="input-gold"
              maxLength={160}
              required
            />
          </div>
          <div>
            <div className="flex items-center justify-between">
              <label htmlFor="password" className="label-gold">
                Password
              </label>
              <button type="button" onClick={() => setShowPassword((v) => !v)} className="text-xs text-amber-300 underline-offset-4 hover:underline">
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>
            <input
              id="password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete={isLogin ? "current-password" : "new-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="input-gold"
              minLength={isLogin ? 1 : 8}
              maxLength={128}
              required
            />
            {!isLogin ? <p className="mt-1 text-xs text-amber-100/50">At least 8 characters.</p> : null}
          </div>

          {error ? (
            <p role="alert" className="rounded-xl border border-rose-400/40 bg-rose-500/10 px-4 py-2 text-sm text-rose-200">
              {error}
            </p>
          ) : null}

          <button type="submit" disabled={busy} className="btn-gold w-full">
            {busy ? "Please wait…" : isLogin ? "Sign in" : "Create account"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-amber-100/70">
          {isLogin ? "New devotee? " : "Already registered? "}
          <Link href={isLogin ? `/register${next ? `?next=${encodeURIComponent(next)}` : ""}` : `/login${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="text-amber-300 underline-offset-4 hover:underline">
            {isLogin ? "Create an account" : "Sign in"}
          </Link>
        </p>
        {isLogin ? (
          <p className="mt-3 text-center text-xs text-amber-100/50">Forgot your password? Ask the site administrator to reset it.</p>
        ) : null}
      </div>
    </div>
  );
}

export type ProfileUser = {
  id: number;
  name: string;
  email: string;
  role: string;
  language: string;
  voiceRate: number;
  autoSpeak: boolean;
  prayerCount: number;
  createdAt: string;
};

export function ProfileForm({ user }: { user: ProfileUser }) {
  const router = useRouter();
  const [name, setName] = useState(user.name);
  const [language, setLanguage] = useState(user.language);
  const [voiceRate, setVoiceRate] = useState(user.voiceRate);
  const [autoSpeak, setAutoSpeak] = useState(user.autoSpeak);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage("");
    setError("");
    setBusy(true);
    try {
      const body: Record<string, unknown> = { name, language, voiceRate, autoSpeak };
      if (newPassword) {
        body.currentPassword = currentPassword;
        body.newPassword = newPassword;
      }
      const res = await fetch("/api/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Could not save your profile.");
      setCurrentPassword("");
      setNewPassword("");
      setMessage("Your profile and preferences are saved.");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save your profile.");
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/");
    router.refresh();
  }

  async function clearChat() {
    if (!window.confirm("Delete your saved chat history? This cannot be undone.")) return;
    const res = await fetch("/api/chat", { method: "DELETE" });
    setMessage(res.ok ? "Chat history cleared." : "Could not clear chat history.");
  }

  async function deleteAccount(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const res = await fetch("/api/me", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: deletePassword }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Could not delete the account.");
      router.replace("/");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the account.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1fr]">
      <div className="panel p-6 sm:p-7">
        <h2 className="text-xl font-bold text-amber-200">Account details</h2>
        <dl className="mt-4 grid grid-cols-2 gap-4 text-sm">
          <div>
            <dt className="text-amber-100/55">Email</dt>
            <dd className="break-all text-amber-50">{user.email}</dd>
          </div>
          <div>
            <dt className="text-amber-100/55">Role</dt>
            <dd className="capitalize text-amber-50">{user.role}</dd>
          </div>
          <div>
            <dt className="text-amber-100/55">Lifetime japa count</dt>
            <dd className="text-amber-50">{user.prayerCount.toLocaleString("en-IN")}</dd>
          </div>
          <div>
            <dt className="text-amber-100/55">Member since</dt>
            <dd className="text-amber-50">{new Date(user.createdAt).toLocaleDateString("en-IN")}</dd>
          </div>
        </dl>
        <div className="mt-6 flex flex-wrap gap-2">
          <Link href="/favourites" className="btn-ghost btn-sm">♡ Favourite prayers</Link>
          <Link href="/assistant" className="btn-ghost btn-sm">🕉️ AI Assistant</Link>
          <Link href="/counter" className="btn-ghost btn-sm">🔢 Counter</Link>
          {user.role === "admin" ? <Link href="/admin" className="btn-gold btn-sm">Admin dashboard</Link> : null}
        </div>
        <div className="mt-8 flex flex-wrap gap-2 border-t border-amber-500/15 pt-6">
          <button type="button" onClick={clearChat} className="btn-ghost btn-sm">Clear chat history</button>
          <button type="button" onClick={signOut} className="btn-ghost btn-sm">Sign out</button>
        </div>
      </div>

      <div className="space-y-6">
        <form onSubmit={save} className="panel space-y-5 p-6 sm:p-7">
          <h2 className="text-xl font-bold text-amber-200">Preferences</h2>
          <div>
            <label htmlFor="pname" className="label-gold">Display name</label>
            <input id="pname" value={name} onChange={(e) => setName(e.target.value)} className="input-gold" minLength={2} maxLength={60} required />
          </div>
          <div>
            <span className="label-gold">Preferred conversation language</span>
            <div role="radiogroup" aria-label="Preferred language" className="grid grid-cols-3 gap-2">
              {[
                { v: "tamil", l: "தமிழ்" },
                { v: "english", l: "English" },
                { v: "tanglish", l: "Tanglish" },
              ].map((o) => (
                <button
                  key={o.v}
                  type="button"
                  role="radio"
                  aria-checked={language === o.v}
                  onClick={() => setLanguage(o.v)}
                  className={`btn-ghost btn-sm ${language === o.v ? "border-amber-300 bg-amber-400/20" : ""}`}
                >
                  {o.l}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label htmlFor="rate" className="label-gold">Voice speed: {voiceRate.toFixed(2)}×</label>
            <input id="rate" type="range" min={0.6} max={1.4} step={0.05} value={voiceRate} onChange={(e) => setVoiceRate(Number(e.target.value))} className="w-full accent-amber-400" />
          </div>
          <label className="flex items-center justify-between gap-3 rounded-xl border border-amber-500/25 p-3">
            <span>
              <span className="block font-semibold text-amber-100">Speak assistant replies automatically</span>
              <span className="text-xs text-amber-100/55">You can still press Play or Stop on the avatar.</span>
            </span>
            <input type="checkbox" checked={autoSpeak} onChange={(e) => setAutoSpeak(e.target.checked)} className="h-5 w-5 accent-amber-400" />
          </label>

          <fieldset className="space-y-3 rounded-xl border border-amber-500/20 p-4">
            <legend className="px-1 text-sm text-amber-200">Change password (optional)</legend>
            <input type="password" placeholder="Current password" aria-label="Current password" autoComplete="current-password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} className="input-gold" />
            <input type="password" placeholder="New password (min 8 characters)" aria-label="New password" autoComplete="new-password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="input-gold" minLength={8} maxLength={128} />
          </fieldset>

          {message ? <p role="status" className="rounded-xl border border-emerald-400/40 bg-emerald-500/10 px-4 py-2 text-sm text-emerald-200">{message}</p> : null}
          {error ? <p role="alert" className="rounded-xl border border-rose-400/40 bg-rose-500/10 px-4 py-2 text-sm text-rose-200">{error}</p> : null}
          <button type="submit" disabled={busy} className="btn-gold w-full">{busy ? "Saving…" : "Save changes"}</button>
        </form>

        <div className="panel-soft p-6">
          <h2 className="text-lg font-semibold text-rose-200">Delete account</h2>
          <p className="mt-2 text-sm text-amber-100/65">Permanently removes your profile, saved prayers, favourites and chat history.</p>
          {!deleteOpen ? (
            <button type="button" onClick={() => setDeleteOpen(true)} className="btn-ghost btn-sm btn-danger mt-4">Delete my account</button>
          ) : (
            <form onSubmit={deleteAccount} className="mt-4 space-y-3">
              <input type="password" required value={deletePassword} onChange={(e) => setDeletePassword(e.target.value)} placeholder="Enter your password to confirm" aria-label="Password to confirm deletion" autoComplete="current-password" className="input-gold" />
              <div className="flex gap-2">
                <button type="submit" disabled={busy} className="btn-ghost btn-sm btn-danger">Confirm delete</button>
                <button type="button" onClick={() => setDeleteOpen(false)} className="btn-ghost btn-sm">Cancel</button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
