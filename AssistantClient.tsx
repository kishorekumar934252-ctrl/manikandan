"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import Avatar3D, { initialAvatarState, type AvatarState } from "./Avatar3D";
import {
  createRecognizer,
  hasTamilVoice,
  loadVoices,
  pauseSpeaking,
  resumeSpeaking,
  speak,
  speechOutputSupported,
  stopSpeaking,
  type Lang,
} from "./speech";

type Msg = {
  id: string;
  role: "user" | "assistant";
  content: string;
  language?: Lang;
  source?: "ai" | "offline";
  visible?: number;
};

const GUEST_KEY = "ayyappan_guest_chat";
const SUGGESTIONS = [
  "Sabarimala-ku eppadi pogalam?",
  "What is Makaravilakku?",
  "Explain the 41-day Mandala vratham",
  "Who is Lord Ayyappan?",
  "சரணம் என்றால் என்ன?",
];
const LANG_LABEL: Record<Lang, string> = { tamil: "தமிழ்", english: "English", tanglish: "Tanglish" };

const uid = () => Math.random().toString(36).slice(2, 10);

type Props = {
  loggedIn: boolean;
  welcomeMessage: string;
  voiceEnabled: boolean;
  allowGuests: boolean;
  defaultLanguage: Lang;
  voiceRate: number;
  autoSpeak: boolean;
};

export default function AssistantClient({ loggedIn, welcomeMessage, voiceEnabled, defaultLanguage, voiceRate, autoSpeak }: Props) {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [lang, setLang] = useState<Lang>(defaultLanguage);
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceOn, setVoiceOn] = useState(voiceEnabled && (loggedIn ? autoSpeak : true));
  const [speaking, setSpeaking] = useState(false);
  const [paused, setPaused] = useState(false);
  const [notice, setNotice] = useState("");
  const [tamilVoiceMissing, setTamilVoiceMissing] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);

  const avatarRef = useRef<AvatarState>(initialAvatarState());
  const messagesRef = useRef<Msg[]>([]);
  const recognizerRef = useRef<ReturnType<typeof createRecognizer>>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const levelRafRef = useRef<number | null>(null);
  const serverVoiceRef = useRef<"unknown" | "yes" | "no">("unknown");
  const stageRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  /* ---------- Load conversation history ---------- */
  useEffect(() => {
    let cancelled = false;
    if (loggedIn) {
      fetch("/api/chat")
        .then((r) => r.json())
        .then((d: { messages: { id: number; role: "user" | "assistant"; content: string; language: string }[] }) => {
          if (!cancelled) {
            setMessages(d.messages.map((m) => ({ id: String(m.id), role: m.role, content: m.content, language: m.language as Lang })));
          }
        })
        .catch(() => {
          if (!cancelled) setNotice("Could not load your saved conversation.");
        });
    } else {
      try {
        const saved = localStorage.getItem(GUEST_KEY);
        if (saved) {
          const parsed = JSON.parse(saved) as Msg[];
          if (Array.isArray(parsed)) setMessages(parsed.slice(-40));
        }
      } catch {
        localStorage.removeItem(GUEST_KEY);
      }
    }
    return () => {
      cancelled = true;
    };
  }, [loggedIn]);

  /* ---------- Guest history stays on this device only ---------- */
  useEffect(() => {
    if (!loggedIn && messages.length) {
      localStorage.setItem(
        GUEST_KEY,
        JSON.stringify(messages.slice(-40).map(({ id, role, content, language, source }) => ({ id, role, content, language, source }))),
      );
    }
  }, [messages, loggedIn]);

  /* ---------- Typing animation for new replies ---------- */
  useEffect(() => {
    const pending = messages.some((m) => m.role === "assistant" && m.visible !== undefined && m.visible < m.content.length);
    if (!pending) return;
    const id = window.setInterval(() => {
      setMessages((prev) =>
        prev.map((m) =>
          m.role === "assistant" && m.visible !== undefined && m.visible < m.content.length
            ? { ...m, visible: Math.min(m.content.length, m.visible + 3) }
            : m,
        ),
      );
    }, 18);
    return () => window.clearInterval(id);
  }, [messages]);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, busy]);

  useEffect(() => {
    const onChange = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  useEffect(() => {
    if (!speechOutputSupported()) return;
    loadVoices().then((voices) => setTamilVoiceMissing(!hasTamilVoice(voices)));
  }, []);

  useEffect(() => {
    return () => {
      stopSpeaking();
      recognizerRef.current?.abort();
      audioElRef.current?.pause();
      if (levelRafRef.current) cancelAnimationFrame(levelRafRef.current);
    };
  }, []);

  /* ---------- Voice output ---------- */
  const ensureAudio = useCallback((): AudioContext | null => {
    if (audioCtxRef.current) return audioCtxRef.current;
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    audioCtxRef.current = new Ctor();
    return audioCtxRef.current;
  }, []);

  const finishSpeaking = useCallback(() => {
    const av = avatarRef.current;
    av.speaking = false;
    av.paused = false;
    av.level = 0;
    av.source = "browser";
    setSpeaking(false);
    setPaused(false);
  }, []);

  const stopAll = useCallback(() => {
    stopSpeaking();
    const el = audioElRef.current;
    if (el) {
      el.pause();
      el.removeAttribute("src");
      el.load();
      audioElRef.current = null;
    }
    finishSpeaking();
  }, [finishSpeaking]);

  /** Real amplitude analysis of the server voice drives the avatar's lips. */
  const startLevelLoop = useCallback(() => {
    const analyser = analyserRef.current;
    if (!analyser) return;
    const buf = new Uint8Array(analyser.fftSize);
    const frame = () => {
      if (!audioElRef.current) {
        avatarRef.current.level = 0;
        levelRafRef.current = null;
        return;
      }
      analyser.getByteTimeDomainData(buf);
      let sum = 0;
      for (let i = 0; i < buf.length; i++) {
        const v = (buf[i] - 128) / 128;
        sum += v * v;
      }
      avatarRef.current.level = Math.min(1, Math.sqrt(sum / buf.length) * 5);
      levelRafRef.current = requestAnimationFrame(frame);
    };
    if (levelRafRef.current) cancelAnimationFrame(levelRafRef.current);
    levelRafRef.current = requestAnimationFrame(frame);
  }, []);

  /** Server TTS (OpenAI) when OPENAI_API_KEY is configured. Returns false to fall back to the device voice. */
  const playServer = useCallback(
    async (text: string): Promise<boolean> => {
      if (serverVoiceRef.current === "no") return false;
      try {
        const res = await fetch("/api/voice/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text, language: lang }),
        });
        if (!res.ok) {
          serverVoiceRef.current = "no";
          return false;
        }
        serverVoiceRef.current = "yes";
        const url = URL.createObjectURL(await res.blob());
        const audio = new Audio(url);
        audioElRef.current = audio;
        const av = avatarRef.current;
        av.speaking = true;
        av.paused = false;
        av.source = "audio";
        setSpeaking(true);
        setPaused(false);
        try {
          const ctx = ensureAudio();
          if (ctx) {
            if (ctx.state === "suspended") await ctx.resume();
            const source = ctx.createMediaElementSource(audio);
            const analyser = ctx.createAnalyser();
            analyser.fftSize = 512;
            source.connect(analyser);
            analyser.connect(ctx.destination);
            analyserRef.current = analyser;
            startLevelLoop();
          }
        } catch {
          av.source = "browser";
        }
        audio.onended = () => {
          if (audioElRef.current === audio) audioElRef.current = null;
          URL.revokeObjectURL(url);
          finishSpeaking();
        };
        audio.onerror = () => {
          if (audioElRef.current === audio) audioElRef.current = null;
          URL.revokeObjectURL(url);
          finishSpeaking();
          setNotice("Could not play the voice reply.");
        };
        await audio.play();
        return true;
      } catch {
        return false;
      }
    },
    [ensureAudio, finishSpeaking, lang, startLevelLoop],
  );

  const speakReply = useCallback(
    async (text: string) => {
      if (!voiceEnabled) return;
      stopAll();
      const av = avatarRef.current;
      av.paused = false;
      av.speaking = true;
      setSpeaking(true);
      setPaused(false);
      const served = await playServer(text);
      if (served) return;
      const el = audioElRef.current;
      if (el) {
        el.pause();
        audioElRef.current = null;
      }
      av.source = "browser";
      if (!speechOutputSupported()) {
        setNotice("Voice replies are not supported in this browser. Try Chrome, Edge, Safari or Android Chrome.");
        finishSpeaking();
        return;
      }
      await speak(text, lang, voiceRate, {
        onStart: () => {
          av.speaking = true;
        },
        onBoundary: () => {
          av.lastBoundary = performance.now();
        },
        onEnd: finishSpeaking,
        onError: (m) => setNotice(m),
      });
    },
    [finishSpeaking, lang, playServer, stopAll, voiceEnabled, voiceRate],
  );

  function togglePlayPause() {
    if (!speaking) {
      const last = [...messagesRef.current].reverse().find((m) => m.role === "assistant");
      if (last) void speakReply(last.content);
      return;
    }
    const el = audioElRef.current;
    if (paused) {
      if (el) void el.play();
      else resumeSpeaking();
      avatarRef.current.paused = false;
      setPaused(false);
    } else {
      if (el) el.pause();
      else pauseSpeaking();
      avatarRef.current.paused = true;
      setPaused(true);
    }
  }

  /* ---------- Sending messages ---------- */
  async function send(raw: string) {
    const text = raw.replace(/\s+/g, " ").trim();
    if (!text || busy) return;
    if (text.length > 1000) {
      setNotice("Your message is too long. Please keep it under 1000 characters.");
      return;
    }
    setNotice("");
    setInput("");
    ensureAudio();
    const history = messagesRef.current.slice(-10).map((m) => ({ role: m.role, content: m.content }));
    const userMsg: Msg = { id: uid(), role: "user", content: text, language: lang };
    setMessages((prev) => [...prev, userMsg]);
    setBusy(true);
    avatarRef.current.thinking = true;
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text, language: lang, ...(loggedIn ? {} : { history }) }),
      });
      const data = (await res.json()) as { reply?: string; source?: "ai" | "offline"; error?: string };
      if (!res.ok || !data.reply) {
        throw new Error(data.error || "The AI companion is unavailable right now. Please try again.");
      }
      const reply: Msg = { id: uid(), role: "assistant", content: data.reply, language: lang, source: data.source, visible: 0 };
      setMessages((prev) => [...prev, reply]);
      if (voiceOn) void speakReply(data.reply);
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.id !== userMsg.id));
      setInput(text);
      setNotice(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
      avatarRef.current.thinking = false;
    }
  }

  /* ---------- Voice input (speech-to-text) ---------- */
  function toggleMic() {
    if (listening) {
      recognizerRef.current?.stop();
      return;
    }
    const rec = createRecognizer();
    if (!rec) {
      setNotice(
        "Voice input is not supported in this browser. Use Chrome, Edge, Safari on iPhone (iOS 14.5+) or Android Chrome, or type your question.",
      );
      return;
    }
    ensureAudio();
    stopAll();
    let finalText = "";
    rec.lang = lang === "tamil" ? "ta-IN" : "en-IN";
    rec.continuous = false;
    rec.interimResults = true;
    rec.onresult = (event) => {
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const r = event.results[i];
        if (r.isFinal) finalText += r[0].transcript;
        else interim += r[0].transcript;
      }
      setInput(`${finalText}${interim}`.trim());
    };
    rec.onerror = (event) => {
      setNotice(
        event.error === "not-allowed" || event.error === "service-not-allowed"
          ? "Microphone access is blocked. Allow the microphone for this site in your browser settings."
          : event.error === "no-speech"
            ? "I could not hear anything. Please try speaking again."
            : `Voice input stopped (${event.error}).`,
      );
    };
    rec.onend = () => {
      setListening(false);
      recognizerRef.current = null;
      const text = finalText.trim();
      if (text) void send(text);
    };
    recognizerRef.current = rec;
    setListening(true);
    try {
      rec.start();
    } catch {
      setListening(false);
      setNotice("Could not start the microphone. Please try again.");
    }
  }

  async function clearChat() {
    if (!window.confirm("Clear this conversation? This cannot be undone.")) return;
    if (loggedIn) await fetch("/api/chat", { method: "DELETE" }).catch(() => {});
    localStorage.removeItem(GUEST_KEY);
    stopAll();
    setMessages([]);
    setNotice("");
  }

  async function toggleFullscreen() {
    const el = stageRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      await document.exitFullscreen().catch(() => {});
      return;
    }
    if (typeof el.requestFullscreen === "function") {
      try {
        await el.requestFullscreen();
        return;
      } catch {
        /* fall back to CSS full-screen below (e.g. iPhone Safari) */
      }
    }
    setFullscreen((v) => !v);
  }

  const status = speaking ? (paused ? "Paused" : "Speaking…") : busy ? "Thinking…" : listening ? "Listening…" : "Ready";

  return (
    <div className="mx-auto grid max-w-7xl gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[minmax(340px,0.95fr)_1.05fr] lg:py-10">
      {/* ---------- Avatar stage ---------- */}
      <section aria-label="3D AI Ayyappan avatar" className="lg:sticky lg:top-24 lg:self-start">
        <div
          ref={stageRef}
          className={
            fullscreen
              ? "fixed inset-0 z-[60] flex flex-col bg-black"
              : "relative h-[340px] min-h-[300px] overflow-hidden rounded-3xl border border-amber-500/35 bg-[radial-gradient(ellipse_at_50%_20%,rgba(212,175,55,0.22),transparent_60%),#050505] shadow-[0_30px_80px_-30px_rgba(212,175,55,0.45)] sm:h-[460px] lg:h-[calc(100svh-9rem)]"
          }
        >
          <div className="absolute inset-0">
            <Avatar3D stateRef={avatarRef} />
          </div>

          <div className="pointer-events-none absolute left-4 top-4 right-4 flex items-start justify-between gap-3">
            <div className="rounded-full border border-amber-400/40 bg-black/60 px-3 py-1.5 text-[11px] uppercase tracking-widest text-amber-200 backdrop-blur">
              AI Ayyappan · AI companion, not the deity
            </div>
            <span
              role="status"
              aria-live="polite"
              className={`rounded-full border px-3 py-1.5 text-xs backdrop-blur ${speaking && !paused ? "border-emerald-400/50 bg-emerald-500/15 text-emerald-200" : "border-amber-400/30 bg-black/60 text-amber-100/80"}`}
            >
              ● {status}
            </span>
          </div>

          <div className="absolute inset-x-3 bottom-3 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={togglePlayPause}
              aria-label={speaking && !paused ? "Pause voice" : "Play voice"}
              disabled={!voiceEnabled}
              className="btn-gold btn-sm min-w-[7rem]"
            >
              {speaking && !paused ? "❚❚ Pause" : "▶ Play"}
            </button>
            <button type="button" onClick={stopAll} disabled={!speaking} className="btn-ghost btn-sm bg-black/70" aria-label="Stop voice">
              ■ Stop
            </button>
            {voiceEnabled ? (
              <button
                type="button"
                onClick={() => {
                  if (voiceOn) stopAll();
                  setVoiceOn((v) => !v);
                }}
                aria-pressed={voiceOn}
                className="btn-ghost btn-sm bg-black/70"
              >
                {voiceOn ? "🔈 Voice on" : "🔇 Voice off"}
              </button>
            ) : null}
            <button type="button" onClick={toggleFullscreen} className="btn-ghost btn-sm bg-black/70" aria-label="Toggle full screen">
              ⛶ Full screen
            </button>
            {fullscreen ? (
              <button type="button" onClick={() => setFullscreen(false)} className="btn-ghost btn-sm bg-black/70" aria-label="Exit full screen">
                ✕ Exit
              </button>
            ) : null}
          </div>
        </div>
        <p className="mt-3 text-xs leading-relaxed text-amber-100/55">
          The lips move with the voice reply: real audio analysis when the server voice is configured, otherwise speech timing
          from your device voice.
        </p>
      </section>

      {/* ---------- Chat panel ---------- */}
      <section aria-label="Chat with AI Ayyappan" className="panel flex h-[70svh] min-h-[480px] flex-col overflow-hidden lg:h-[calc(100svh-9rem)]">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-500/20 p-4">
          <div>
            <h1 className="gold-text text-xl font-bold">AI Ayyappan Assistant</h1>
            <p className="text-xs text-amber-100/60">Ask in Tamil, English or Tanglish</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div role="radiogroup" aria-label="Conversation language" className="flex rounded-full border border-amber-500/40 p-0.5">
              {(Object.keys(LANG_LABEL) as Lang[]).map((l) => (
                <button
                  key={l}
                  type="button"
                  role="radio"
                  aria-checked={lang === l}
                  onClick={() => setLang(l)}
                  className={`rounded-full px-3 py-1.5 text-xs transition ${lang === l ? "bg-amber-300 font-bold text-black" : "text-amber-100/75 hover:text-amber-200"}`}
                >
                  {LANG_LABEL[l]}
                </button>
              ))}
            </div>
            <button type="button" onClick={clearChat} className="btn-ghost btn-sm btn-danger">
              Clear chat
            </button>
          </div>
        </header>

        {!loggedIn ? (
          <div className="border-b border-amber-500/15 bg-amber-400/5 px-4 py-2 text-xs text-amber-100/75">
            This chat is kept on this device only.{" "}
            <Link href="/login?next=/assistant" className="text-amber-300 underline underline-offset-4">
              Sign in
            </Link>{" "}
            to save your history across phone and PC.
          </div>
        ) : null}

        {notice ? (
          <div role="status" className="m-3 flex items-start justify-between gap-3 rounded-xl border border-amber-400/40 bg-amber-400/10 p-3 text-sm text-amber-100">
            <span>{notice}</span>
            <button type="button" onClick={() => setNotice("")} aria-label="Dismiss" className="text-amber-200">
              ✕
            </button>
          </div>
        ) : null}

        {lang === "tamil" && tamilVoiceMissing && voiceEnabled ? (
          <div className="mx-3 mt-3 rounded-xl border border-sky-400/30 bg-sky-400/5 p-3 text-xs leading-relaxed text-sky-100/85">
            No Tamil voice was found on this device. Install Tamil speech: Android → Settings → Text-to-speech → Google TTS → Tamil;
            Windows → Settings → Time &amp; language → Speech → Tamil; iPhone → Settings → Accessibility → Spoken Content → Voices.
          </div>
        ) : null}

        <div ref={listRef} role="log" aria-live="polite" className="scroll-slim flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
          {messages.length === 0 ? (
            <div className="panel-soft p-4 text-[15px] leading-relaxed text-amber-100/90">
              <p className="mb-1 text-[10px] uppercase tracking-widest text-amber-300/70">AI Ayyappan</p>
              {welcomeMessage}
            </div>
          ) : null}

          {messages.map((m) => {
            const shown = m.visible !== undefined ? m.content.slice(0, m.visible) : m.content;
            const done = m.visible === undefined || m.visible >= m.content.length;
            return (
              <div key={m.id} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                <div
                  className={`max-w-[88%] whitespace-pre-wrap rounded-2xl px-4 py-3 text-[15px] leading-relaxed sm:max-w-[80%] ${
                    m.role === "user"
                      ? "rounded-br-md border border-amber-400/40 bg-gradient-to-br from-amber-300/25 to-amber-700/10 text-amber-50"
                      : "panel-soft rounded-bl-md text-amber-50/95"
                  } ${m.language === "tamil" ? "font-tamil" : ""}`}
                >
                  {m.role === "assistant" ? (
                    <p className="mb-1 text-[10px] uppercase tracking-widest text-amber-300/70">
                      AI Ayyappan{m.source === "offline" ? " · built-in notes" : ""}
                    </p>
                  ) : null}
                  <div>{shown}</div>
                  {m.role === "assistant" && done ? (
                    <button
                      type="button"
                      onClick={() => void speakReply(m.content)}
                      className="mt-2 text-xs text-amber-300 underline-offset-4 hover:underline"
                      disabled={!voiceEnabled}
                    >
                      🔊 Listen
                    </button>
                  ) : null}
                </div>
              </div>
            );
          })}

          {busy ? (
            <div className="flex justify-start">
              <div className="panel-soft flex items-center gap-1.5 rounded-2xl rounded-bl-md px-4 py-3" aria-label="AI Ayyappan is typing">
                <span className="typing-dot h-2 w-2 rounded-full bg-amber-300" />
                <span className="typing-dot h-2 w-2 rounded-full bg-amber-300" />
                <span className="typing-dot h-2 w-2 rounded-full bg-amber-300" />
              </div>
            </div>
          ) : null}
        </div>

        <div className="scroll-slim flex gap-2 overflow-x-auto px-4 pb-2">
          {SUGGESTIONS.map((s) => (
            <button
              key={s}
              type="button"
              disabled={busy}
              onClick={() => void send(s)}
              className="shrink-0 rounded-full border border-amber-500/30 px-3 py-1.5 text-xs text-amber-100/85 transition hover:border-amber-300 hover:text-amber-200 disabled:opacity-50"
            >
              {s}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void send(input);
          }}
          className="border-t border-amber-500/20 p-3 sm:p-4"
        >
          <div className="flex items-end gap-2">
            <button
              type="button"
              onClick={toggleMic}
              aria-pressed={listening}
              aria-label={listening ? "Stop listening" : "Speak your question"}
              className={`grid h-12 w-12 shrink-0 place-items-center rounded-full border text-xl transition ${
                listening ? "animate-pulse border-rose-400 bg-rose-500/20 text-rose-200" : "border-amber-400/60 text-amber-200 hover:border-amber-300"
              }`}
            >
              🎙️
            </button>
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  void send(input);
                }
              }}
              rows={1}
              maxLength={1000}
              placeholder={lang === "tamil" ? "உங்கள் கேள்வியை எழுதுங்கள்…" : "Ask about Ayyappan, Sabarimala, mantras…"}
              aria-label="Message"
              className="input-gold max-h-32 min-h-12 resize-none py-3"
            />
            <button
              type="submit"
              disabled={busy || !input.trim()}
              aria-label="Send message"
              className="btn-gold h-12 shrink-0 px-5"
            >
              ➤
            </button>
          </div>
          <p className="mt-2 text-[11px] text-amber-100/50">
            {listening
              ? "Listening… speak now. Your question is sent when you stop."
              : "Tap 🎙️ to speak. Press Enter to send. AI Ayyappan is an AI companion and not the deity."}
          </p>
        </form>
      </section>
    </div>
  );
}
