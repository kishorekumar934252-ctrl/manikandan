"use client";

import { useMemo, useState } from "react";
import { CopyButton, SaveButton, SpeakButton } from "./ClientBits";

export type SaranamItem = { id: number; number: number; text: string; tamil: string; meaning: string };
export type MantraItem = { id: number; title: string; sanskrit: string; transliteration: string; meaning: string };
export type SongItem = { id: number; title: string; artist: string; language: string; url: string; description: string };

export function SaranamList({ items, loggedIn }: { items: SaranamItem[]; loggedIn: boolean }) {
  const [query, setQuery] = useState("");
  const [large, setLarge] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (i) => i.text.toLowerCase().includes(q) || String(i.number) === q || i.meaning.toLowerCase().includes(q),
    );
  }, [items, query]);

  return (
    <div className="space-y-6">
      <div className="panel-soft flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by name or number…"
          aria-label="Search saranams"
          className="input-gold sm:max-w-sm"
        />
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <span className="text-amber-100/60">
            Showing {filtered.length} of {items.length}
          </span>
          <button
            type="button"
            onClick={() => setLarge((v) => !v)}
            aria-pressed={large}
            className={`btn-ghost btn-sm ${large ? "border-amber-300 bg-amber-400/15" : ""}`}
          >
            {large ? "Standard text" : "Large text"}
          </button>
        </div>
      </div>

      <ol className="grid gap-3 md:grid-cols-2">
        {filtered.map((i) => (
          <li key={i.id} className="panel-soft flex flex-col gap-3 p-4">
            <div className="flex items-start gap-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-amber-400/60 text-sm font-bold text-amber-300">
                {i.number}
              </span>
              <div className="min-w-0">
                <p className={`${large ? "text-2xl" : "text-lg"} font-semibold leading-snug text-amber-100`}>{i.text}</p>
                {i.tamil ? <p className="font-tamil mt-1 text-amber-200/85">{i.tamil}</p> : null}
                {i.meaning ? <p className="mt-1 text-sm text-amber-100/65">{i.meaning}</p> : null}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <SpeakButton text={i.text} lang="english" rate={0.85} />
              <CopyButton text={i.text} />
              <SaveButton kind="saranam" refId={String(i.id)} title={i.text} loggedIn={loggedIn} />
            </div>
          </li>
        ))}
      </ol>
      {filtered.length === 0 ? <p className="text-center text-amber-100/60">No saranam matches your search.</p> : null}
    </div>
  );
}

export function MantraList({ items, loggedIn }: { items: MantraItem[]; loggedIn: boolean }) {
  if (items.length === 0) return <p className="text-amber-100/60">No mantras have been published yet.</p>;
  return (
    <div className="grid gap-5 md:grid-cols-2">
      {items.map((m) => (
        <article key={m.id} className="panel flex flex-col gap-4 p-6">
          <h2 className="text-xl font-bold text-amber-200">{m.title}</h2>
          {m.sanskrit ? <p className="text-2xl leading-relaxed text-amber-100">{m.sanskrit}</p> : null}
          {m.transliteration ? <p className="italic text-amber-100/90">{m.transliteration}</p> : null}
          {m.meaning ? (
            <p className="text-sm leading-relaxed text-amber-100/70">
              <span className="font-semibold text-amber-300">Meaning: </span>
              {m.meaning}
            </p>
          ) : null}
          <div className="mt-auto flex flex-wrap gap-2 pt-2">
            <SpeakButton text={m.transliteration || m.title} lang="english" rate={0.8} />
            <CopyButton text={[m.sanskrit, m.transliteration, m.meaning].filter(Boolean).join("\n")} />
            <SaveButton kind="mantra" refId={String(m.id)} title={m.title} body={m.transliteration} loggedIn={loggedIn} />
          </div>
        </article>
      ))}
    </div>
  );
}

/** Extracts a YouTube video id from watch, youtu.be, shorts or embed URLs. Search links return null. */
function youtubeId(url: string): string | null {
  try {
    const u = new URL(url);
    let id: string | null = null;
    if (u.hostname.endsWith("youtu.be")) id = u.pathname.slice(1);
    else if (u.hostname.endsWith("youtube.com")) {
      if (u.pathname === "/watch") id = u.searchParams.get("v");
      else {
        const m = u.pathname.match(/^\/(?:embed|shorts)\/([\w-]+)/);
        id = m ? m[1] : null;
      }
    }
    return id && /^[\w-]{6,20}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

function SongCard({ song, loggedIn }: { song: SongItem; loggedIn: boolean }) {
  const [playing, setPlaying] = useState(false);
  const id = youtubeId(song.url);
  return (
    <article className="panel flex flex-col gap-4 p-5 sm:p-6">
      {playing && id ? (
        <div className="video-frame">
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${id}?rel=0`}
            title={song.title}
            loading="lazy"
            allow="accelerometer; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>
      ) : null}
      <div>
        <h2 className="text-lg font-bold text-amber-200">{song.title}</h2>
        <p className="mt-1 text-sm text-amber-100/65">
          {song.artist}
          {song.language ? ` · ${song.language}` : ""}
        </p>
        {song.description ? <p className="mt-3 text-sm leading-relaxed text-amber-100/75">{song.description}</p> : null}
      </div>
      <div className="mt-auto flex flex-wrap gap-2">
        {id ? (
          <button type="button" className="btn-gold btn-sm" onClick={() => setPlaying((v) => !v)} aria-expanded={playing}>
            {playing ? "❚❚ Hide player" : "▶ Play here"}
          </button>
        ) : null}
        {song.url ? (
          <a href={song.url} target="_blank" rel="noopener noreferrer" className="btn-ghost btn-sm">
            Open ↗
          </a>
        ) : null}
        <SaveButton kind="song" refId={String(song.id)} title={song.title} loggedIn={loggedIn} />
      </div>
    </article>
  );
}

export function SongList({ items, loggedIn }: { items: SongItem[]; loggedIn: boolean }) {
  if (items.length === 0) return <p className="text-amber-100/60">No songs have been published yet.</p>;
  return (
    <div className="grid gap-5 md:grid-cols-2">
      {items.map((s) => (
        <SongCard key={s.id} song={s} loggedIn={loggedIn} />
      ))}
    </div>
  );
}
