"use client";

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === "suspended") {
    void sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

/**
 * Plays a gentle 2-note reception chime before voice greeting.
 */
export function playAttendanceChime(): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes = [
      { freq: 880, start: 0, duration: 0.14 },
      { freq: 1318.5, start: 0.12, duration: 0.24 },
    ];

    for (const n of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(n.freq, now + n.start);
      gain.gain.setValueAtTime(0.0001, now + n.start);
      gain.gain.exponentialRampToValueAtTime(0.14, now + n.start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + n.start + n.duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + n.start);
      osc.stop(now + n.start + n.duration + 0.02);
    }
  } catch {
    // Ignore audio context errors
  }
}

export function playErrorTone(): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.setValueAtTime(240, now + 0.12);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.3);
  } catch {
    // Ignore
  }
}

const PREFERRED_FEMALE_VOICE_PATTERNS = [
  /neerja.*natural/i,
  /neerja/i,
  /heera/i,
  /aditi/i,
  /raveena/i,
  /veena/i,
  /google uk english female/i,
  /samantha/i,
  /aria.*natural/i,
  /jenny.*natural/i,
  /zira/i,
  /karen/i,
  /victoria/i,
  /female/i,
];

function pickNaturalFemaleVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  if (!voices.length) return null;
  for (const pattern of PREFERRED_FEMALE_VOICE_PATTERNS) {
    const match = voices.find((v) => pattern.test(v.name));
    if (match) return match;
  }
  const enIn = voices.find((v) => v.lang.toLowerCase().startsWith("en-in"));
  if (enIn) return enIn;
  return voices.find((v) => v.lang.toLowerCase().startsWith("en")) || voices[0];
}

export function buildGreetingText(params: {
  name: string;
  direction?: "IN" | "OUT";
  alreadyMarked?: boolean;
}): string {
  const cleanName = (params.name || "Teacher").trim();
  if (params.alreadyMarked) {
    return `${cleanName}, your attendance for today is already marked.`;
  }
  if (params.direction === "OUT") {
    return `Thank you, ${cleanName}. Your check-out is marked. Have a great day!`;
  }
  const hour = new Date().getHours();
  const timeGreeting =
    hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  return `${timeGreeting}, ${cleanName}. Thank you, your today's attendance is marked.`;
}

export function speakStaffAttendanceGreeting(params: {
  name: string;
  direction?: "IN" | "OUT";
  alreadyMarked?: boolean;
  enabled?: boolean;
}): string {
  const message = buildGreetingText(params);
  if (params.enabled === false || typeof window === "undefined") {
    return message;
  }

  playAttendanceChime();

  try {
    if (!("speechSynthesis" in window)) return message;
    const synth = window.speechSynthesis;
    synth.cancel();

    const speakNow = () => {
      const utterance = new SpeechSynthesisUtterance(message);
      const voices = synth.getVoices();
      const chosen = pickNaturalFemaleVoice(voices);
      if (chosen) {
        utterance.voice = chosen;
        utterance.lang = chosen.lang;
      } else {
        utterance.lang = "en-IN";
      }
      utterance.rate = 0.96;
      utterance.pitch = 1.06;
      utterance.volume = 1;
      synth.speak(utterance);
    };

    if (synth.getVoices().length === 0) {
      synth.addEventListener("voiceschanged", speakNow, { once: true });
      setTimeout(speakNow, 150);
    } else {
      setTimeout(speakNow, 220);
    }
  } catch {
    // Ignore speech synthesis errors
  }

  return message;
}
