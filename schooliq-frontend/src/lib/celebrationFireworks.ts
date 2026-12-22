"use client";

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  alpha: number;
  decay: number;
  color: string;
  size: number;
  gravity: number;
}

const COLORS = [
  "#FF3B30",
  "#FF9500",
  "#FFCC00",
  "#34C759",
  "#00C7BE",
  "#007AFF",
  "#AF52DE",
  "#FF2D55",
];

export function launchFireworks(durationMs = 3200): void {
  if (typeof window === "undefined" || typeof document === "undefined") return;

  const canvas = document.createElement("canvas");
  canvas.style.position = "fixed";
  canvas.style.inset = "0";
  canvas.style.width = "100vw";
  canvas.style.height = "100vh";
  canvas.style.pointerEvents = "none";
  canvas.style.zIndex = "99999";
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  document.body.appendChild(canvas);

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    canvas.remove();
    return;
  }

  const particles: Particle[] = [];

  const spawnBurst = (cx: number, cy: number, count = 64) => {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.25;
      const speed = 2.4 + Math.random() * 6.5;
      particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 1.2,
        alpha: 1,
        decay: 0.012 + Math.random() * 0.014,
        color: COLORS[Math.floor(Math.random() * COLORS.length)],
        size: 2.2 + Math.random() * 2.8,
        gravity: 0.09,
      });
    }
  };

  // Immediate multi-bursts
  spawnBurst(canvas.width * 0.25, canvas.height * 0.35, 70);
  spawnBurst(canvas.width * 0.75, canvas.height * 0.35, 70);
  spawnBurst(canvas.width * 0.5, canvas.height * 0.26, 85);

  const burstTimers = [
    window.setTimeout(
      () => spawnBurst(canvas.width * 0.38, canvas.height * 0.32, 65),
      450
    ),
    window.setTimeout(
      () => spawnBurst(canvas.width * 0.62, canvas.height * 0.3, 65),
      900
    ),
    window.setTimeout(
      () => spawnBurst(canvas.width * 0.5, canvas.height * 0.24, 80),
      1400
    ),
  ];

  const start = performance.now();
  let rafId = 0;

  const tick = (now: number) => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += p.gravity;
      p.vx *= 0.985;
      p.alpha -= p.decay;

      if (p.alpha <= 0) {
        particles.splice(i, 1);
        continue;
      }

      ctx.save();
      ctx.globalAlpha = Math.max(0, p.alpha);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (now - start < durationMs || particles.length > 0) {
      rafId = requestAnimationFrame(tick);
    } else {
      cancelAnimationFrame(rafId);
      burstTimers.forEach((t) => clearTimeout(t));
      canvas.remove();
    }
  };

  rafId = requestAnimationFrame(tick);
}
