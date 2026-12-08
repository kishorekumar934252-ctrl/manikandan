"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { speak, stopSpeaking, type Lang } from "./speech";

/** Tracks anonymous page views and registers the service worker (installable PWA). */
export function SiteClient() {
  const pathname = usePathname();

  useEffect(() => {
    fetch("/api/track", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path: pathname }),
      keepalive: true,
    }).catch(() => {});
  }, [pathname]);

  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);

  return null;
}

/** Reads any text aloud with the device's Tamil or English voice. */
export function SpeakButton({
  text,
  lang = "english",
  rate = 0.95,
  label = "Listen",
}: {
  text: string;
  lang?: Lang;
  rate?: number;
  label?: string;
}) {
  const [playing, setPlaying] = useState(false);
  return (
    <button
      type="button"
      className="btn-ghost btn-sm"
      onClick={() => {
        if (playing) {
          stopSpeaking();
          setPlaying(false);
          return;
        }
        setPlaying(true);
        void speak(text, lang, rate, {
          onEnd: () => setPlaying(false),
          onError: () => setPlaying(false),
        });
      }}
    >
      {playing ? "■ Stop" : `🔊 ${label}`}
    </button>
  );
}

export function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="btn-ghost btn-sm"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        } catch {
          setCopied(false);
        }
      }}
    >
      {copied ? "✓ Copied" : "⧉ Copy"}
    </button>
  );
}

/** Saves a prayer, mantra, song or saranam to the signed-in user's favourites. */
export function SaveButton({
  kind,
  refId = "",
  title,
  body = "",
  loggedIn,
}: {
  kind: "prayer" | "mantra" | "song" | "saranam";
  refId?: string;
  title: string;
  body?: string;
  loggedIn: boolean;
}) {
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");

  if (!loggedIn) {
    return (
      <Link href="/login" className="btn-ghost btn-sm">
        ♡ Sign in to save
      </Link>
    );
  }

  async function save() {
    setStatus("saving");
    try {
      const res = await fetch("/api/favorites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, refId, title: title.slice(0, 200), body: body.slice(0, 3000) }),
      });
      if (!res.ok) throw new Error("Could not save.");
      setStatus("saved");
    } catch {
      setStatus("error");
    }
  }

  return (
    <button type="button" onClick={save} disabled={status === "saving" || status === "saved"} className="btn-ghost btn-sm">
      {status === "saved" ? "♥ Saved" : status === "saving" ? "Saving…" : status === "error" ? "Retry save" : "♡ Save"}
    </button>
  );
}
