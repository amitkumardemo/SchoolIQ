"use client";

import React, { useState, useEffect } from "react";
import { Calendar, Volume2, VolumeX, Sparkles } from "lucide-react";
import { getActiveAuthSession } from "@/services/masterAdminStore";
import { AuthSession } from "@/types/masterAdmin";

export const DashboardHeader: React.FC = () => {
  const [activeSession, setActiveSession] = useState<AuthSession | null>(null);
  const [currentDateFormatted, setCurrentDateFormatted] = useState<string>("");
  const [welcomeFxEnabled, setWelcomeFxEnabled] = useState(true);
  const [showWelcomePill, setShowWelcomePill] = useState(false);

  useEffect(() => {
    const syncHeader = () => {
      setActiveSession(getActiveAuthSession());
      const now = new Date();
      setCurrentDateFormatted(
        now.toLocaleDateString("en-IN", {
          weekday: "short",
          day: "numeric",
          month: "short",
          year: "numeric",
        })
      );
    };

    const timer = setTimeout(syncHeader, 0);
    const handleSessionUpdate = () => {
      setActiveSession(getActiveAuthSession());
    };
    window.addEventListener("schooliq_session_updated", handleSessionUpdate);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("schooliq_session_updated", handleSessionUpdate);
    };
  }, []);

  const principalName =
    activeSession?.user?.name ||
    activeSession?.tenant?.principalName ||
    "Member";

  useEffect(() => {
    const saved = localStorage.getItem("schooliq_welcome_fx");
    const enabled = saved !== "false";
    setWelcomeFxEnabled(enabled);

    if (!enabled || !activeSession?.isAuthenticated) return;
    if (sessionStorage.getItem("schooliq_welcomed") === "1") return;
    sessionStorage.setItem("schooliq_welcomed", "1");

    setShowWelcomePill(true);
    const hideTimer = setTimeout(() => setShowWelcomePill(false), 3500);

    try {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(`Welcome back, ${principalName}`);
        const voices = window.speechSynthesis.getVoices();
        const femaleVoice = voices.find((v) =>
          /female|samantha|zira|victoria|neerja|karen|moira|tessa|google uk english female/i.test(
            v.name
          )
        );
        if (femaleVoice) utter.voice = femaleVoice;
        utter.rate = 0.96;
        utter.pitch = 1.15;
        utter.volume = 0.9;
        window.speechSynthesis.speak(utter);
      }
    } catch {
      // ignore TTS errors
    }

    // Lightweight zero-dependency confetti burst
    try {
      const canvas = document.createElement("canvas");
      canvas.style.cssText =
        "position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:9999";
      document.body.appendChild(canvas);
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        const colors = ["#4F46E5", "#00BFA6", "#F59E0B", "#EC4899", "#3B82F6"];
        const pieces = Array.from({ length: 65 }, () => ({
          x: canvas.width * 0.5,
          y: canvas.height * 0.45,
          vx: (Math.random() - 0.5) * 14,
          vy: (Math.random() - 0.85) * 14,
          size: 5 + Math.random() * 5,
          color: colors[Math.floor(Math.random() * colors.length)],
          life: 1,
        }));
        const tick = () => {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          let alive = false;
          for (const p of pieces) {
            p.x += p.vx;
            p.y += p.vy;
            p.vy += 0.35;
            p.life -= 0.018;
            if (p.life > 0) {
              alive = true;
              ctx.globalAlpha = p.life;
              ctx.fillStyle = p.color;
              ctx.fillRect(p.x, p.y, p.size, p.size * 0.6);
            }
          }
          if (alive) requestAnimationFrame(tick);
          else canvas.remove();
        };
        requestAnimationFrame(tick);
      } else {
        canvas.remove();
      }
    } catch {
      // ignore canvas errors
    }

    return () => clearTimeout(hideTimer);
  }, [activeSession?.isAuthenticated, principalName]);

  const toggleWelcomeFx = () => {
    const next = !welcomeFxEnabled;
    setWelcomeFxEnabled(next);
    localStorage.setItem("schooliq_welcome_fx", String(next));
  };

  if (!showWelcomePill) {
    return null;
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-2.5 mb-4">
      <div className="flex items-center gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 border border-indigo-200 px-3 py-1 text-xs font-semibold text-indigo-700 animate-in fade-in zoom-in-95 duration-200">
          <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
          Welcome back, {principalName}!
        </span>
      </div>
    </div>
  );
};
