"use client";

import React, { useEffect, useState } from "react";
import { Bot, Cpu, QrCode, ShieldCheck, Sparkles, Zap } from "lucide-react";
import styles from "./SpeederAuthLoader.module.css";

export interface SpeederAuthLoaderProps {
  message?: string;
  schoolName?: string;
}

const USP_CHIPS = [
  { label: "AI • ROBOTICS • STEM", icon: Bot, cls: styles.usp1 },
  { label: "SMART GATE PASS QR", icon: QrCode, cls: styles.usp2 },
  { label: "AUTO BIOMETRIC & QR", icon: ShieldCheck, cls: styles.usp3 },
  { label: "OMR AI SCANNER", icon: Sparkles, cls: styles.usp4 },
  { label: "CLOUD SCHOOL ERP", icon: Cpu, cls: styles.usp5 },
  { label: "ZERO-LATENCY SYNC", icon: Zap, cls: styles.usp6 },
];

const STATUS_STEPS = [
  "CONNECTING TO SCHOOLIQCRM...",
  "VERIFYING SCHOOL WORKSPACE...",
  "OPENING SCHOOLIQCRM...",
];

export const SpeederAuthLoader: React.FC<SpeederAuthLoaderProps> = ({
  message,
  schoolName,
}) => {
  const [stepIdx, setStepIdx] = useState(0);

  useEffect(() => {
    const t = setInterval(() => {
      setStepIdx((prev) => (prev + 1) % STATUS_STEPS.length);
    }, 1100);
    return () => clearInterval(t);
  }, []);

  const activeMessage = message || STATUS_STEPS[stepIdx];

  return (
    <div className={styles.overlay} role="status" aria-live="polite">
      {/* Subtle Robotics Circuit Grid */}
      <div className={styles.techGrid} />

      {/* Drifting Clouds */}
      <div className={styles.clouds}>
        <div className={`${styles.cloud} ${styles.cloud1}`} />
        <div className={`${styles.cloud} ${styles.cloud2}`} />
        <div className={`${styles.cloud} ${styles.cloud3}`} />
        <div className={`${styles.cloud} ${styles.cloud4}`} />
      </div>

      {/* Floating Background Robots & SchoolIQ USP Badges */}
      <div className={styles.bgRobotsLayer} aria-hidden="true">
        {USP_CHIPS.map((chip) => {
          const Icon = chip.icon;
          return (
            <div key={chip.label} className={`${styles.uspChip} ${chip.cls}`}>
              <Icon className="h-3.5 w-3.5 text-cyan-300 shrink-0" />
              <span>{chip.label}</span>
            </div>
          );
        })}

        <div className={`${styles.miniBot} ${styles.miniBot1}`}>
          <Bot className="h-10 w-10 text-cyan-400/25" />
        </div>
        <div className={`${styles.miniBot} ${styles.miniBot2}`}>
          <Bot className="h-14 w-14 text-teal-400/20" />
        </div>
        <div className={`${styles.miniBot} ${styles.miniBot3}`}>
          <Cpu className="h-12 w-12 text-sky-400/20" />
        </div>
      </div>

      {/* Speed Streaks */}
      <div className={styles.longfazers}>
        <span />
        <span />
        <span />
        <span />
      </div>

      {/* Glowing Digital Portal Ring */}
      <div className={styles.portalRing} aria-hidden="true" />

      {/* Central Flying AI Robot Holding Glowing SchoolIQCRM Tablet */}
      <div className={styles.robotFlight}>
        <div className={styles.thrusterFlame}>
          <span />
          <span />
          <span />
        </div>

        <svg
          viewBox="0 0 260 120"
          className={styles.robotSvg}
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <linearGradient id="tabletGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#0878D1" />
              <stop offset="100%" stopColor="#0D9488" />
            </linearGradient>
          </defs>

          {/* Jetpack */}
          <rect x="24" y="45" width="22" height="28" rx="6" fill="#0EA5E9" />
          <rect x="18" y="51" width="8" height="16" rx="3" fill="#F59E0B" />

          {/* Aero Wing / Cape */}
          <path d="M44 45 L8 33 L32 55 Z" fill="#14B8A6" opacity="0.9" />

          {/* Robot Torso */}
          <rect
            x="42"
            y="41"
            width="64"
            height="34"
            rx="12"
            fill="#E2E8F0"
            stroke="#38BDF8"
            strokeWidth="2.5"
          />
          <circle cx="74" cy="58" r="7" fill="#06B6D4" />
          <circle cx="74" cy="58" r="3.5" fill="#E0F2FE" />

          {/* Trailing Legs */}
          <rect x="12" y="61" width="32" height="9" rx="4.5" fill="#CBD5E1" />
          <rect x="16" y="49" width="28" height="8" rx="4" fill="#94A3B8" />

          {/* Extended Forward Arm holding SchoolIQCRM Pad */}
          <rect x="96" y="51" width="34" height="9" rx="4.5" fill="#CBD5E1" />
          <circle cx="132" cy="55.5" r="5" fill="#38BDF8" />

          {/* Glowing Hologram SchoolIQCRM Pad in Hand */}
          <rect
            x="136"
            y="34"
            width="112"
            height="42"
            rx="9"
            fill="url(#tabletGrad)"
            stroke="#67E8F9"
            strokeWidth="2.5"
          />
          <rect
            x="141"
            y="39"
            width="102"
            height="32"
            rx="6"
            fill="#062849"
            opacity="0.92"
          />
          <text
            x="192"
            y="54"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="11.5"
            fontWeight="800"
            fontFamily="system-ui, sans-serif"
            letterSpacing="0.5"
          >
            SchoolIQCRM
          </text>
          <text
            x="192"
            y="65"
            textAnchor="middle"
            fill="#5EEAD4"
            fontSize="6.5"
            fontWeight="700"
            fontFamily="system-ui, sans-serif"
            letterSpacing="1"
          >
            LAUNCHING ERP
          </text>

          {/* Robot Head */}
          <rect
            x="102"
            y="23"
            width="40"
            height="32"
            rx="10"
            fill="#F8FAFC"
            stroke="#38BDF8"
            strokeWidth="2.5"
          />
          <line x1="118" y1="23" x2="112" y2="11" stroke="#38BDF8" strokeWidth="2.5" />
          <circle cx="112" cy="10" r="4" fill="#2DD4BF" />

          {/* Glowing Visor */}
          <rect x="114" y="31" width="24" height="14" rx="5" fill="#06345C" />
          <circle cx="122" cy="38" r="2.8" fill="#22D3EE" />
          <circle cx="132" cy="38" r="2.8" fill="#22D3EE" />
        </svg>
      </div>

      {/* Caption + Dynamic School Name + Progress Bar */}
      <div className={styles.caption}>
        <span>{activeMessage}</span>
        {schoolName ? (
          <span className={styles.schoolBadge}>
            Opening SchoolIQCRM · {schoolName}
          </span>
        ) : (
          <span className={styles.subCaption}>
            AnvayRobo • AI • Robotics • Smart School ERP
          </span>
        )}
        <div className={styles.progressTrack}>
          <div className={styles.progressFill} />
        </div>
      </div>
    </div>
  );
};
