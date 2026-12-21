/*
 * From Uiverse.io by nazar-gavrylyk - https://uiverse.io/nazar-gavrylyk/evil-dragon-24
 * MIT License, Copyright (c) nazar-gavrylyk (Nazar)
 */
"use client";

import React, { useState, useEffect } from "react";
import styles from "./AnimatedDownloadButton.module.css";

export interface AnimatedDownloadButtonProps {
  label?: string;
  doneLabel?: string;
  size?: "sm" | "md";
  disabled?: boolean;
  title?: string;
  className?: string;
  onClick?: () => unknown;
  /** Optional auto-reset delay in ms after animation finishes (default 6500ms) */
  autoResetMs?: number;
}

export const AnimatedDownloadButton: React.FC<AnimatedDownloadButtonProps> = ({
  label = "Download",
  doneLabel = "Open",
  size = "sm",
  disabled = false,
  title,
  className = "",
  onClick,
  autoResetMs = 6500,
}) => {
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    if (!checked || !autoResetMs) return;
    const timer = setTimeout(() => setChecked(false), autoResetMs);
    return () => clearTimeout(timer);
  }, [checked, autoResetMs]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (disabled) return;
    const next = e.target.checked;
    setChecked(next);
    if (onClick) {
      void onClick();
    }
  };

  return (
    <div
      className={`${styles.container} ${size === "md" ? styles.md : ""} ${
        disabled ? styles.disabled : ""
      } ${className}`}
      title={title}
    >
      <label className={styles.label}>
        <input
          type="checkbox"
          className={styles.input}
          checked={checked}
          disabled={disabled}
          onChange={handleChange}
        />
        <span className={styles.circle}>
          <svg
            className={styles.icon}
            aria-hidden="true"
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
          >
            <path
              stroke="currentColor"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="1.75"
              d="M12 19V5m0 14-4-4m4 4 4-4"
            />
          </svg>
          <div className={styles.square} />
        </span>
        <p className={styles.title}>{label}</p>
        <p className={`${styles.title} ${styles.titleLast}`}>{doneLabel}</p>
      </label>
    </div>
  );
};
