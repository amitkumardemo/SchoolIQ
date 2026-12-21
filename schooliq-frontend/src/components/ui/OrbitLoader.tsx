/*
 * From Uiverse.io by dimasptrautmaa - https://uiverse.io/dimasptrautmaa/kind-eel-48
 * MIT License, Copyright (c) dimasptrautmaa (dimas putra)
 */
"use client";

import React from "react";
import styles from "./OrbitLoader.module.css";

export interface OrbitLoaderProps {
  label?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}

export const OrbitLoader: React.FC<OrbitLoaderProps> = ({
  label = "loading",
  size = "sm",
  className = "",
}) => {
  const sizeClass =
    size === "sm" ? styles.sm : size === "md" ? styles.md : "";

  return (
    <div className={`${styles.page} ${className}`}>
      <div className={`${styles.container} ${sizeClass}`}>
        <div className={styles.ring} />
        <div className={styles.ring} />
        <div className={styles.ring} />
        <div className={styles.ring} />
        <div className={styles.label}>{label}</div>
      </div>
    </div>
  );
};
