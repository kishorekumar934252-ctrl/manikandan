/**
 * Browser speech layer (free, built into Chrome, Edge, Safari, Android and iOS).
 * - Speech-to-text: Web Speech API (SpeechRecognition / webkitSpeechRecognition)
 * - Text-to-speech: Web Speech Synthesis API with Tamil (ta-IN) and English (en-IN) voices
 * Server-side OpenAI TTS is used automatically by the assistant when OPENAI_API_KEY is set.
 */

export type Lang = "tamil" | "english" | "tanglish";

export type SpeakHandlers = {
  onStart?: () => void;
  onBoundary?: () => void;
  onEnd?: () => void;
  onError?: (message: string) => void;
};

export interface RecognitionResultLike {
  isFinal: boolean;
  length: number;
  0: { transcript: string };
}

export interface RecognitionEventLike {
  resultIndex: number;
  results: { length: number; [index: number]: RecognitionResultLike };
}

export interface RecognizerLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: RecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

let generation = 0;
let activeHandlers: SpeakHandlers | null = null;

export function speechOutputSupported(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined";
}

export function createRecognizer(): RecognizerLike | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => RecognizerLike;
    webkitSpeechRecognition?: new () => RecognizerLike;
  };
  const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  return Ctor ? new Ctor() : null;
}

export function recognitionLocale(lang: Lang): string {
  return lang === "tamil" ? "ta-IN" : "en-IN";
}

/** Resolves with the device voices. Chrome loads them lazily, so we wait briefly. */
export function loadVoices(): Promise<SpeechSynthesisVoice[]> {
  if (!speechOutputSupported()) return Promise.resolve([]);
  const synth = window.speechSynthesis;
  return new Promise((resolve) => {
    const existing = synth.getVoices();
    if (existing.length) {
      resolve(existing);
      return;
    }
    const done = () => resolve(synth.getVoices());
    synth.addEventListener("voiceschanged", done, { once: true });
    setTimeout(done, 1500);
  });
}

export function pickVoice(voices: SpeechSynthesisVoice[], lang: Lang): SpeechSynthesisVoice | null {
  const prefixes = lang === "tamil" ? ["ta-in", "ta"] : ["en-in", "en-gb", "en-us", "en"];
  for (const p of prefixes) {
    const match = voices.find((v) => v.lang.toLowerCase().replace("_", "-").startsWith(p));
    if (match) return match;
  }
  return null;
}

export function hasTamilVoice(voices: SpeechSynthesisVoice[]): boolean {
  return voices.some((v) => v.lang.toLowerCase().startsWith("ta"));
}

function cleanForSpeech(text: string): string {
  return text
    .replace(/[*_#`>|]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 4000);
}

/** Splits text into sentence-sized chunks. Long single utterances are cut off by some browsers. */
function chunkText(text: string, max = 220): string[] {
  const sentences = text.split(/(?<=[.!?।])\s+/);
  const chunks: string[] = [];
  let current = "";
  for (const s of sentences) {
    if ((current + " " + s).trim().length > max && current) {
      chunks.push(current.trim());
      current = s;
    } else {
      current = `${current} ${s}`;
    }
  }
  if (current.trim()) chunks.push(current.trim());
  return chunks;
}

/** Stops speaking and notifies the active speaker. */
export function stopSpeaking(): void {
  generation++;
  const handlers = activeHandlers;
  activeHandlers = null;
  if (speechOutputSupported()) window.speechSynthesis.cancel();
  handlers?.onEnd?.();
}

export function pauseSpeaking(): void {
  if (speechOutputSupported()) window.speechSynthesis.pause();
}

export function resumeSpeaking(): void {
  if (speechOutputSupported()) window.speechSynthesis.resume();
}

export async function speak(text: string, lang: Lang, rate: number, handlers: SpeakHandlers = {}): Promise<void> {
  if (!speechOutputSupported()) {
    handlers.onError?.("Voice output is not supported in this browser. Try Chrome, Edge, Safari or Android Chrome.");
    return;
  }
  const chunks = chunkText(cleanForSpeech(text));
  stopSpeaking();
  if (chunks.length === 0) {
    handlers.onEnd?.();
    return;
  }
  const gen = generation;
  activeHandlers = handlers;
  const voices = await loadVoices();
  if (gen !== generation) return;
  const voice = pickVoice(voices, lang);
  const synth = window.speechSynthesis;
  let index = 0;

  const speakNext = () => {
    if (gen !== generation) return;
    if (index >= chunks.length) {
      activeHandlers = null;
      handlers.onEnd?.();
      return;
    }
    const utterance = new SpeechSynthesisUtterance(chunks[index]);
    utterance.lang = recognitionLocale(lang);
    if (voice) utterance.voice = voice;
    utterance.rate = Math.min(1.5, Math.max(0.6, rate));
    utterance.pitch = 0.92;
    utterance.volume = 1;
    utterance.onstart = () => {
      if (index === 0) handlers.onStart?.();
    };
    utterance.onboundary = () => handlers.onBoundary?.();
    utterance.onend = () => {
      index++;
      speakNext();
    };
    utterance.onerror = (event) => {
      if (gen !== generation) return;
      activeHandlers = null;
      if (event.error !== "interrupted" && event.error !== "canceled") {
        handlers.onError?.(`Voice error: ${event.error}`);
      }
      handlers.onEnd?.();
    };
    synth.speak(utterance);
  };
  speakNext();
}
