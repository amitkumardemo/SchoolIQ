/*
 * From Uiverse.io by Sourcesketch - https://uiverse.io/Sourcesketch/strange-catfish-68
 * MIT License, Copyright (c) Sourcesketch
 */
"use client";

import React, { useId } from "react";
import styles from "./GooeyLoader.module.css";

export interface GooeyLoaderProps {
  size?: "sm" | "md" | "lg";
  label?: string;
  className?: string;
}

export const GooeyLoader: React.FC<GooeyLoaderProps> = ({
  size = "md",
  label,
  className = "",
}) => {
  const rawId = useId();
  const filterId = `goo-${rawId.replace(/:/g, "")}`;
  const scaleClass = size === "sm" ? styles.sm : size === "md" ? styles.md : "";

  return (
    <div className={`${styles.wrapper} ${className}`}>
      <div className={scaleClass || styles.stage}>
        <div
          className={styles.container}
          style={{ filter: `url(#${filterId})` }}
        >
          <div className={`${styles.dot} ${styles.dot1}`} />
          <div className={`${styles.dot} ${styles.dot2}`} />
          <div className={`${styles.dot} ${styles.dot3}`} />
        </div>
      </div>

      {label ? <span className={styles.label}>{label}</span> : null}

      <svg
        className={styles.hiddenSvg}
        version="1.1"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <defs>
          <filter id={filterId}>
            <feGaussianBlur
              result="blur"
              stdDeviation="10"
              in="SourceGraphic"
            />
            <feColorMatrix
              values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 21 -7"
              mode="matrix"
              in="blur"
            />
          </filter>
        </defs>
      </svg>
    </div>
  );
};
