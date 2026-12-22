"use client";

const SOUND_STORAGE_KEY = "schooliq_sound_enabled";

let sharedAudioCtx: AudioContext | null = null;
let lastSpokenAt = 0;

export function isSoundEnabled(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const raw = window.localStorage.getItem(SOUND_STORAGE_KEY);
    return raw === null ? true : raw === "true";
  } catch {
    return true;
  }
}

export function setSoundEnabled(enabled: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SOUND_STORAGE_KEY, String(enabled));
    window.dispatchEvent(new CustomEvent("schooliq_sound_toggled", { detail: enabled }));
  } catch {
    // ignore storage errors
  }
}

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    if (!sharedAudioCtx) {
      sharedAudioCtx = new Ctx();
    }
    if (sharedAudioCtx.state === "suspended") {
      void sharedAudioCtx.resume().catch(() => {});
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

export function playActionTone(
  variant: "default" | "success" | "warning" | "danger" | "info" = "default"
): void {
  if (!isSoundEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const notes: Array<{ freq: number; start: number; dur: number; type: OscillatorType }> =
      variant === "success"
        ? [
            { freq: 523.25, start: 0, dur: 0.11, type: "sine" },
            { freq: 659.25, start: 0.08, dur: 0.12, type: "sine" },
            { freq: 783.99, start: 0.16, dur: 0.22, type: "sine" },
          ]
        : variant === "danger"
          ? [
              { freq: 330, start: 0, dur: 0.12, type: "triangle" },
              { freq: 261.63, start: 0.12, dur: 0.2, type: "triangle" },
            ]
          : variant === "warning"
            ? [
                { freq: 440, start: 0, dur: 0.11, type: "sine" },
                { freq: 392, start: 0.11, dur: 0.16, type: "sine" },
              ]
            : [{ freq: 587.33, start: 0, dur: 0.14, type: "sine" }];

    for (const n of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = n.type;
      osc.frequency.setValueAtTime(n.freq, now + n.start);

      gain.gain.setValueAtTime(0.001, now + n.start);
      gain.gain.exponentialRampToValueAtTime(0.08, now + n.start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + n.start + n.dur);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + n.start);
      osc.stop(now + n.start + n.dur + 0.02);
    }
  } catch {
    // ignore audio playback restrictions
  }
}

const FEMALE_VOICE_HINTS = [
  "neerja",
  "heera",
  "veena",
  "zira",
  "samantha",
  "victoria",
  "karen",
  "tessa",
  "moira",
  "fiona",
  "google uk english female",
  "google us english",
  "female",
  "aria",
  "jenny",
  "sonia",
];

function pickFemaleVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  if (!voices || voices.length === 0) return null;
  for (const hint of FEMALE_VOICE_HINTS) {
    const match = voices.find((v) => v.name.toLowerCase().includes(hint));
    if (match) return match;
  }
  const enVoice = voices.find((v) => v.lang.toLowerCase().startsWith("en"));
  return enVoice || voices[0];
}

export function speakFemale(text: string): void {
  if (!isSoundEnabled()) return;
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  const clean = text
    .replace(/[₹$]/g, "rupees ")
    .replace(/[#*_`]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!clean) return;

  const now = Date.now();
  if (now - lastSpokenAt < 350) return;
  lastSpokenAt = now;

  try {
    const synth = window.speechSynthesis;
    synth.cancel();

    const utter = new SpeechSynthesisUtterance(clean);
    const voices = synth.getVoices();
    const chosen = pickFemaleVoice(voices);
    if (chosen) {
      utter.voice = chosen;
      utter.lang = chosen.lang || "en-IN";
    } else {
      utter.lang = "en-IN";
    }
    utter.pitch = 1.1;
    utter.rate = 0.98;
    utter.volume = 0.95;

    synth.speak(utter);
  } catch {
    // ignore speech errors
  }
}

export function announceAction(
  variant: "default" | "success" | "warning" | "danger" | "info",
  title: string,
  speak?: boolean
): void {
  playActionTone(variant);
  const shouldSpeak = speak !== undefined ? speak : variant === "success" || variant === "danger";
  if (!shouldSpeak) return;

  const trimmed = title.trim();
  if (!trimmed) return;
  if (variant === "success" && !/^thank\s*you/i.test(trimmed)) {
    speakFemale(`Thank you! ${trimmed}`);
  } else {
    speakFemale(trimmed);
  }
}
