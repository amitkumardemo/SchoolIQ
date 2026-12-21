/*
 * From Uiverse.io by anand_4957 - https://uiverse.io/anand_4957/spotty-newt-52
 * MIT License, Copyright (c) anand_4957 (Anand Kotadiya), anand_4957 (Anand Kotadiya)
 */
"use client";

import React from "react";
import styles from "./SpeederAuthLoader.module.css";

export interface SpeederAuthLoaderProps {
  message?: string;
}

export const SpeederAuthLoader: React.FC<SpeederAuthLoaderProps> = ({
  message = "Signing in...",
}) => {
  return (
    <div className={styles.overlay} role="status" aria-live="polite">
      <div className={styles.clouds}>
        <div className={`${styles.cloud} ${styles.cloud1}`} />
        <div className={`${styles.cloud} ${styles.cloud2}`} />
        <div className={`${styles.cloud} ${styles.cloud3}`} />
        <div className={`${styles.cloud} ${styles.cloud4}`} />
        <div className={`${styles.cloud} ${styles.cloud5}`} />
      </div>

      <div className={styles.loader}>
        <span>
          <span />
          <span />
          <span />
          <span />
        </span>
        <div className={styles.base}>
          <span />
          <div className={styles.face} />
        </div>
      </div>

      <div className={styles.longfazers}>
        <span />
        <span />
        <span />
        <span />
      </div>

      {message ? <div className={styles.caption}>{message}</div> : null}
    </div>
  );
};
